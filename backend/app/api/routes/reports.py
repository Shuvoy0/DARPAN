import re
from html import escape

from fastapi import APIRouter, Depends, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, owned_case
from app.core.errors import AppError
from app.database.session import get_db
from app.models import Analysis, Observation, Report, User, utcnow
from app.services.gemini.prompts import DISCLAIMER
from app.services.storage import get_storage

router = APIRouter(tags=["reports"])


def _li(items) -> str:
    return "".join(f"<li>{escape(str(i))}</li>" for i in items) or "<li>Not available</li>"


def build_report_html(user: User, case, observations, db: Session) -> str:
    blocks = []
    response_labels = {
        "location": "Location", "appearance": "Appearance", "sensations": "Sensations",
        "change": "Reported change", "trigger": "Possible preceding event",
    }
    for o in observations:
        a = db.scalar(select(Analysis).where(Analysis.observation_id == o.id, Analysis.analysis_status == "completed").order_by(Analysis.created_at.desc()))
        r = (a.result_json or {}) if a else {}
        conds = [f"{c['name']} (tentative) — {c.get('uncertainty', '')}" for c in r.get("possible_conditions", [])]
        responses = (o.image_metadata or {}).get("questionnaire") or {}
        answers = [
            f"{label}: {', '.join(value) if isinstance(value, list) else value}"
            for key, label in response_labels.items() if (value := responses.get(key))
        ]
        features = r.get("visible_features", [])
        counts = ""
        if not r.get("inconclusive") and (features or conds):
            maximum = max(len(features), len(conds))
            counts = "<figure><figcaption>Entries in this assessment</figcaption>" + "".join(
                f"<div>{label} ({count}) <meter value='{count}' max='{maximum}'>{count}</meter></div>"
                for label, count in (("Visible features", len(features)), ("Tentative categories", len(conds)))
            ) + "</figure>"
        blocks.append(
            f"<section><h3>{o.observation_date.isoformat()}</h3>"
            f"<p><b>Body site:</b> {escape(o.body_location or 'Not provided')}<br><b>Reported symptoms:</b> {escape(o.symptoms or 'Not provided')}</p>"
            + (f"<h4>Questionnaire responses</h4><ul>{_li(answers)}</ul>" if answers else "")
            + (
                f"<p>{escape(r.get('image_description', ''))}</p><h4>Visible features</h4><ul>{_li(r.get('visible_features', []))}</ul>"
                f"<h4>Tentative visual categories</h4><ul>{_li(conds)}</ul><h4>Limitations</h4><ul>{_li(r.get('limitations', []))}</ul>"
                f"{counts}<h4>Care and follow-up</h4><ul>{_li(r.get('recommendations', []))}</ul>"
                "<p>Keep dated photographs in similar lighting and record changes in symptoms or exposures. "
                "Seek prompt care for rapidly spreading, painful or blistering skin changes, or a rash with fever.</p>"
                "<p><a href='https://www.aad.org/news/signs-your-rash-needs-medical-attention'>When to seek medical care</a></p>"
                if a
                else "<p><i>No completed analysis for this observation.</i></p>"
            )
            + "</section>"
        )
    return (
        "<!doctype html><html><head><meta charset='utf-8'><title>DARPAN report</title>"
        "<style>body{font-family:Georgia,serif;max-width:780px;margin:40px auto;color:#301e21;line-height:1.5}"
        "h1,h2{color:#B01A00}section{border-top:1px solid #e4ccc9;padding-top:12px;margin-top:18px}"
        "meter{accent-color:#9D202F}.note{background:#f8e8e4;padding:12px;border-radius:8px}</style></head><body>"
        f"<h1>DARPAN — Case report</h1><h2>{escape(case.title)}</h2>"
        f"<p>Prepared for {escape(user.full_name)} on {utcnow().date().isoformat()}.<br>Body site: {escape(case.body_location or 'Not provided')}</p>"
        f"<p class='note'>{escape(DISCLAIMER)}</p>{''.join(blocks) or '<p>No observations yet.</p>'}</body></html>"
    )


@router.post("/cases/{case_id}/reports", status_code=201)
def create_report(case_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    case = owned_case(db, user, case_id)
    obs = db.scalars(select(Observation).where(Observation.case_id == case.id).order_by(Observation.observation_date)).all()
    html = build_report_html(user, case, obs, db)
    rep = Report(user_id=user.id, case_id=case.id, report_storage_key="pending")
    db.add(rep)
    db.flush()
    rep.report_storage_key = f"{user.id}/{case.id}/reports/{rep.id}.html"
    get_storage().put(rep.report_storage_key, html.encode(), "text/html")
    db.commit()
    return {"id": rep.id, "case_id": case.id, "created_at": rep.created_at, "download_url": f"/api/v1/reports/{rep.id}"}


@router.get("/reports/{report_id}")
def get_report(report_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rep = db.get(Report, report_id)
    if not rep or rep.user_id != user.id:
        raise AppError(404, "REPORT_NOT_FOUND", "Report not found.")
    html = get_storage().get(rep.report_storage_key).decode()
    # Older exports contain a generated model footer. Preserve the saved report content.
    html = re.sub(r"<p><small>Model: [^<]*</small></p>", "", html)
    html = html.replace("This is preliminary AI-generated information about a photograph.",
                        "DARPAN provides a preliminary, AI-assisted assessment of a photograph.")
    return Response(
        html,
        media_type="text/html",
        headers={"Content-Disposition": f'attachment; filename="darpan-report-{rep.id[:8]}.html"', "X-Content-Type-Options": "nosniff"},
    )
