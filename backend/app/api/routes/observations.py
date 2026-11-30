import uuid
from datetime import date

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, owned_case, owned_observation
from app.core.config import settings
from app.core.errors import AppError
from app.core.ratelimit import rate_limit
from app.database.session import get_db
from app.models import Analysis, Case, Observation, User
from app.schemas.questionnaire import Questionnaire
from app.services.image_processing.validation import ALLOWED, make_thumbnail, validate_image
from app.services.storage import get_storage

router = APIRouter(tags=["observations"])


def latest_analysis(o: Observation) -> Analysis | None:
    return max(o.analyses, key=lambda a: a.created_at, default=None) if o.analyses else None


def obs_out(o: Observation, case_title: str | None = None) -> dict:
    a = latest_analysis(o)
    meta = o.image_metadata or {}
    return {
        "id": o.id,
        "case_id": o.case_id,
        "case_title": case_title,
        "observation_date": o.observation_date,
        "body_location": o.body_location,
        "symptoms": o.symptoms,
        "original_filename": o.original_filename,
        "quality_status": o.quality_status,
        "quality_warnings": meta.get("quality_warnings", []),
        "width": meta.get("width"),
        "height": meta.get("height"),
        "created_at": o.created_at,
        "image_url": f"/api/v1/observations/{o.id}/image",
        "thumb_url": f"/api/v1/observations/{o.id}/image?size=thumb",
        "analysis_id": a.id if a else None,
        "analysis_status": a.analysis_status if a else None,
        "analysis_date": a.completed_at if a else None,
        "questionnaire": meta.get("questionnaire"),
    }


async def _read_limited(file: UploadFile) -> bytes:
    data = await file.read(settings.max_upload_bytes + 1)
    if len(data) > settings.max_upload_bytes:
        raise AppError(413, "FILE_TOO_LARGE", f"The image is larger than {settings.max_upload_size_mb} MB.")
    return data


@router.post("/cases/{case_id}/observations", status_code=201, dependencies=[Depends(rate_limit("upload", 30, 600))])
async def upload_observation(
    case_id: str,
    image: UploadFile = File(...),
    observation_date: date = Form(...),
    body_location: str | None = Form(None),
    symptoms: str | None = Form(None),
    questionnaire: str | None = Form(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    case = owned_case(db, user, case_id)
    if observation_date > date.today():
        raise AppError(422, "INVALID_DATE", "The observation date cannot be in the future.")
    answers = None
    if questionnaire is not None:
        try:
            answers = Questionnaire.model_validate_json(questionnaire)
        except ValidationError as exc:
            raise AppError(422, "INVALID_QUESTIONNAIRE", "Some questionnaire answers are invalid.") from exc
    data = await _read_limited(image)
    mime, meta = validate_image(data, image.content_type)
    if answers is not None:
        meta["questionnaire"] = answers.model_dump(exclude_none=True)
    obs_id = str(uuid.uuid4())
    key = f"{user.id}/{case.id}/{obs_id}.{ALLOWED[mime]}"
    get_storage().put(key, data, mime)
    obs = Observation(
        id=obs_id,
        user_id=user.id,
        case_id=case.id,
        image_storage_key=key,
        original_filename=(image.filename or "")[:255] or None,
        mime_type=mime,
        image_metadata=meta,
        quality_status=meta["quality_status"],
        observation_date=observation_date,
        body_location=(answers.location if answers else body_location or case.body_location),
        symptoms=(", ".join(answers.sensations) or None) if answers else (symptoms or None) and symptoms[:1000],
    )
    db.add(obs)
    db.commit()
    return obs_out(obs, case.title)


@router.get("/cases/{case_id}/observations")
def list_case_observations(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    case = owned_case(db, user, case_id)
    q = select(Observation).where(Observation.case_id == case.id).order_by(Observation.observation_date, Observation.created_at)
    return [obs_out(o, case.title) for o in db.scalars(q)]


@router.get("/observations")
def list_observations(case_id: str | None = None, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Everything the signed-in user owns — feeds the gallery and dashboard."""
    q = select(Observation, Case.title).join(Case, Case.id == Observation.case_id).where(Observation.user_id == user.id)
    if case_id:
        q = q.where(Observation.case_id == case_id)
    q = q.order_by(Observation.observation_date.desc(), Observation.created_at.desc())
    return [obs_out(o, title) for o, title in db.execute(q)]


@router.get("/observations/{observation_id}")
def get_observation(observation_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    o = owned_observation(db, user, observation_id)
    return obs_out(o, db.get(Case, o.case_id).title)


@router.get("/observations/{observation_id}/image")
def get_image(observation_id: str, size: str = "full", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    o = owned_observation(db, user, observation_id)
    try:
        data = get_storage().get(o.image_storage_key)
    except Exception:
        raise AppError(404, "IMAGE_MISSING", "The image file could not be found.")
    headers = {"Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff"}
    if size == "thumb":
        return Response(make_thumbnail(data, 640), media_type="image/jpeg", headers=headers)
    return Response(data, media_type=o.mime_type, headers=headers)


@router.delete("/observations/{observation_id}", status_code=204)
def delete_observation(observation_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    o = owned_observation(db, user, observation_id)
    get_storage().delete(o.image_storage_key)
    db.delete(o)
    db.commit()
