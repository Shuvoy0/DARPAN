from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, owned_case
from app.core.errors import AppError
from app.database.session import get_db
from app.models import Case, Observation, User
from app.schemas import CaseIn, CasePatch
from app.services.storage import get_storage

router = APIRouter(prefix="/cases", tags=["cases"])


def case_out(c: Case, count: int = 0, last_date=None, cover_id: str | None = None) -> dict:
    return {
        "id": c.id,
        "title": c.title,
        "body_location": c.body_location,
        "description": c.description,
        "status": c.status,
        "created_at": c.created_at,
        "updated_at": c.updated_at,
        "observation_count": count,
        "last_observation_date": last_date,
        "cover_observation_id": cover_id,
    }


def _summary(db: Session, c: Case) -> dict:
    count, last = db.execute(select(func.count(Observation.id), func.max(Observation.observation_date)).where(Observation.case_id == c.id)).one()
    cover = db.scalar(select(Observation.id).where(Observation.case_id == c.id).order_by(Observation.observation_date.desc(), Observation.created_at.desc()).limit(1))
    return case_out(c, count, last, cover)


@router.get("")
def list_cases(status: str | None = None, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = select(Case).where(Case.user_id == user.id).order_by(Case.updated_at.desc())
    if status in {"active", "archived"}:
        q = q.where(Case.status == status)
    return [_summary(db, c) for c in db.scalars(q)]


@router.post("", status_code=201)
def create_case(body: CaseIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = Case(user_id=user.id, title=body.title.strip(), body_location=body.body_location, description=body.description)
    db.add(c)
    db.commit()
    return case_out(c)


@router.get("/{case_id}")
def get_case(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _summary(db, owned_case(db, user, case_id))


@router.patch("/{case_id}")
def patch_case(case_id: str, body: CasePatch, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = owned_case(db, user, case_id)
    for k, v in body.model_dump(exclude_unset=True).items():
        if k == "title" and not (v and v.strip()):
            raise AppError(422, "VALIDATION_ERROR", "Title cannot be empty.")
        setattr(c, k, v.strip() if isinstance(v, str) else v)
    db.commit()
    return _summary(db, c)


@router.delete("/{case_id}", status_code=204)
def delete_case(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = owned_case(db, user, case_id)
    get_storage().delete_prefix(f"{user.id}/{c.id}/")
    db.delete(c)
    db.commit()
