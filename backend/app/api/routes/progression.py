from collections import Counter

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, owned_case, owned_observation
from app.api.routes.observations import obs_out
from app.core.errors import AppError
from app.database.session import get_db
from app.models import Analysis, Observation, ProgressionRecord, User
from app.services.progression.compare import METHOD_VERSION, compare_observations

router = APIRouter(prefix="/progression", tags=["progression"])


@router.get("/{case_id}")
def progression(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    case = owned_case(db, user, case_id)
    obs = db.scalars(select(Observation).where(Observation.case_id == case.id).order_by(Observation.observation_date, Observation.created_at)).all()
    per_month = Counter(o.observation_date.strftime("%Y-%m") for o in obs)
    return {
        "case": {"id": case.id, "title": case.title, "body_location": case.body_location},
        "observations": [
            {**obs_out(o, case.title), "brightness": (o.image_metadata or {}).get("brightness"), "sharpness": (o.image_metadata or {}).get("sharpness")}
            for o in obs
        ],
        "per_month": [{"month": m, "count": c} for m, c in sorted(per_month.items())],
        "measurements_available": False,
        "measurements_note": "No lesion-area or severity measurements exist yet; only photo-condition statistics are shown.",
    }


def visible_features(db: Session, observation_id: str) -> list[str]:
    analysis = db.scalar(
        select(Analysis).where(
            Analysis.observation_id == observation_id,
            Analysis.analysis_status == "completed",
        ).order_by(Analysis.created_at.desc()).limit(1)
    )
    result = analysis.result_json or {} if analysis else {}
    return [] if result.get("inconclusive") else result.get("visible_features", [])


@router.get("/{case_id}/comparison")
def comparison(case_id: str, from_id: str, to_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    case = owned_case(db, user, case_id)
    a, b = owned_observation(db, user, from_id), owned_observation(db, user, to_id)
    if a.case_id != case.id or b.case_id != case.id:
        raise AppError(422, "DIFFERENT_CASES", "Both observations must belong to this case.")
    if a.id == b.id:
        raise AppError(422, "SAME_OBSERVATION", "Choose two different observations.")
    if (a.observation_date, a.created_at, a.id) > (b.observation_date, b.created_at, b.id):
        a, b = b, a
    data = compare_observations(a.image_metadata or {}, b.image_metadata or {})
    rec = db.scalar(select(ProgressionRecord).where(ProgressionRecord.from_observation_id == a.id, ProgressionRecord.to_observation_id == b.id, ProgressionRecord.method_version == METHOD_VERSION))
    if rec:
        rec.measurement_data = data
    else:
        db.add(ProgressionRecord(user_id=user.id, case_id=case.id, from_observation_id=a.id, to_observation_id=b.id, measurement_data=data, method_version=METHOD_VERSION))
    db.commit()
    return {
        "from": obs_out(a, case.title),
        "to": obs_out(b, case.title),
        "days_between": (b.observation_date - a.observation_date).days,
        "method_version": METHOD_VERSION,
        "from_features": visible_features(db, a.id),
        "to_features": visible_features(db, b.id),
        "label": "Preliminary visual comparison",
        **data,
    }
