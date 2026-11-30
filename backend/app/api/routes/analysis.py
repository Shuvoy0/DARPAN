import asyncio
import logging

from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, owned_observation
from app.core.errors import AppError
from app.core.ratelimit import rate_limit
from app.database.session import SessionLocal, get_db
from app.models import Analysis, Case, Observation, User, utcnow
from app.schemas import AnalysisStart
from app.services.analysis import get_provider
from app.services.gemini.client import ProviderError
from app.services.storage import get_storage

router = APIRouter(prefix="/analysis", tags=["analysis"])
log = logging.getLogger("darpan.analysis")

PUBLIC_ERRORS = {
    "PROVIDER_TIMEOUT": "DARPAN took too long to respond. Please try again.",
    "PROVIDER_QUOTA": "DARPAN is temporarily busy. Please try again later.",
    "GEMINI_NOT_CONFIGURED": "DARPAN analysis is temporarily unavailable. Contact the application administrator.",
}


def public_error_message(code: str | None) -> str:
    return PUBLIC_ERRORS.get(code, "DARPAN could not complete the assessment. Please try again.")


def public_error(a: Analysis) -> str | None:
    if a.analysis_status == "failed":
        return public_error_message(a.error_code)
    return None


def analysis_out(a: Analysis, db: Session) -> dict:
    obs = db.get(Observation, a.observation_id)
    case = db.get(Case, obs.case_id) if obs else None
    result = {k: v for k, v in (a.result_json or {}).items() if k not in {"provider", "model_version"}}
    if result:
        from app.services.gemini.prompts import DISCLAIMER

        result["disclaimer"] = DISCLAIMER
    return {
        "id": a.id,
        "observation_id": a.observation_id,
        "case_id": obs.case_id if obs else None,
        "case_title": case.title if case else None,
        "observation_date": obs.observation_date if obs else None,
        "status": a.analysis_status,
        "result": result or None,
        "error_code": a.error_code,
        "error_message": public_error(a),
        "created_at": a.created_at,
        "completed_at": a.completed_at,
    }


def _owned(db: Session, user: User, analysis_id: str) -> Analysis:
    a = db.get(Analysis, analysis_id)
    if not a or a.user_id != user.id:
        raise AppError(404, "ANALYSIS_NOT_FOUND", "Analysis not found.")
    return a


def run_analysis(analysis_id: str) -> None:
    """Runs in a worker thread after the response is sent. Uses its own DB session."""
    db = SessionLocal()
    try:
        a = db.get(Analysis, analysis_id)
        if not a:
            return
        a.analysis_status = "processing"
        db.commit()
        obs = db.get(Observation, a.observation_id)
        provider = get_provider()
        try:
            data = get_storage().get(obs.image_storage_key)
            answers = (obs.image_metadata or {}).get("questionnaire")
            context = {"questionnaire": answers} if answers else {}
            result = asyncio.run(provider.analyze(data, obs.mime_type, obs.body_location, obs.symptoms, **context))
            a.result_json = result.model_dump(mode="json")
            a.model_name = result.model_version
            a.limitations = " ".join(result.limitations)
            a.analysis_status = "completed"
        except ProviderError as e:
            log.warning("Assessment service failure (%s): %s", e.code, e.message)
            a.analysis_status, a.error_code, a.error_message = "failed", e.code, public_error_message(e.code)
        except Exception:
            log.exception("Unexpected analysis failure")
            a.analysis_status, a.error_code, a.error_message = "failed", "ANALYSIS_FAILED", "The analysis could not be completed. Please try again."
        a.completed_at = utcnow()
        db.commit()
    finally:
        db.close()


@router.post("", status_code=202, dependencies=[Depends(rate_limit("analysis", 20, 600))])
def start_analysis(body: AnalysisStart, tasks: BackgroundTasks, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.consent_accepted_at:
        raise AppError(403, "CONSENT_REQUIRED", "Please accept the privacy and consent statement before analysing images.")
    obs = owned_observation(db, user, body.observation_id)
    running = db.scalar(
        select(Analysis).where(Analysis.observation_id == obs.id, Analysis.analysis_status.in_(["queued", "processing"]))
    )
    if running:
        return analysis_out(running, db)
    provider = get_provider()
    a = Analysis(user_id=user.id, observation_id=obs.id, provider=provider.name, model_name=provider.model_version or None, analysis_status="queued")
    db.add(a)
    db.commit()
    tasks.add_task(run_analysis, a.id)
    return analysis_out(a, db)


@router.get("/{analysis_id}")
def get_analysis(analysis_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return analysis_out(_owned(db, user, analysis_id), db)


@router.get("/{analysis_id}/status")
def get_status(analysis_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    a = _owned(db, user, analysis_id)
    return {"id": a.id, "status": a.analysis_status, "error_code": a.error_code, "error_message": public_error(a)}
