import json
from datetime import timedelta

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import clear_cookies, create_session, get_current_user, get_session
from app.core.config import settings
from app.core.errors import AppError
from app.core.ratelimit import rate_limit
from app.core.security import hash_password, hash_token, new_token, verify_password
from app.database.session import get_db
from app.models import Analysis, AuthSession, Case, EmailToken, Observation, User, aware, utcnow
from app.schemas import (
    ChangePasswordIn,
    DeleteAccountIn,
    ForgotIn,
    LoginIn,
    ProfileIn,
    RegisterIn,
    ResetIn,
    TokenIn,
    UserOut,
)
from app.services.auth.emailer import send_email
from app.services.storage import get_storage

router = APIRouter(prefix="/auth", tags=["auth"])


def _issue_token(db: Session, user: User, purpose: str, hours: int) -> str:
    raw = new_token()
    db.add(EmailToken(user_id=user.id, token_hash=hash_token(raw), purpose=purpose, expires_at=utcnow() + timedelta(hours=hours)))
    db.commit()
    return raw


def _send_verification(db: Session, user: User) -> None:
    t = _issue_token(db, user, "verify", 48)
    send_email(user.email, "Verify your DARPAN email", f"Hello {user.full_name},\n\nVerify your email:\n{settings.frontend_url}/verify-email?token={t}\n")


@router.post("/register", response_model=UserOut, status_code=201, dependencies=[Depends(rate_limit("register", 10, 600))])
def register(body: RegisterIn, response: Response, db: Session = Depends(get_db)):
    if not body.consent:
        raise AppError(422, "CONSENT_REQUIRED", "You must accept the privacy and consent statement to create an account.")
    email = body.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise AppError(409, "EMAIL_EXISTS", "An account with this email already exists. Try signing in instead.")
    user = User(
        full_name=body.full_name.strip(),
        email=email,
        password_hash=hash_password(body.password),
        consent_version=settings.consent_version,
        consent_accepted_at=utcnow(),
    )
    db.add(user)
    db.commit()
    _send_verification(db, user)
    create_session(db, user, response, remember=False)
    return user


@router.post("/login", response_model=UserOut, dependencies=[Depends(rate_limit("login", 10, 300))])
def login(body: LoginIn, response: Response, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    ok = verify_password(user.password_hash if user else None, body.password)
    if not user or not ok:
        raise AppError(401, "INVALID_CREDENTIALS", "Incorrect email or password.")
    if settings.require_email_verification and not user.email_verified:
        raise AppError(403, "EMAIL_NOT_VERIFIED", "Please verify your email first. Check the link we sent you.")
    create_session(db, user, response, remember=body.remember)
    return user


@router.post("/logout", status_code=204)
def logout(response: Response, s: AuthSession = Depends(get_session), db: Session = Depends(get_db)):
    db.delete(s)
    db.commit()
    clear_cookies(response)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.patch("/me", response_model=UserOut)
def update_profile(body: ProfileIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.full_name = body.full_name.strip()
    db.commit()
    return user


def _consume(db: Session, raw: str, purpose: str) -> User:
    t = db.scalar(select(EmailToken).where(EmailToken.token_hash == hash_token(raw), EmailToken.purpose == purpose))
    if not t or t.used_at or aware(t.expires_at) <= utcnow():
        raise AppError(400, "INVALID_TOKEN", "This link is invalid or has expired.")
    t.used_at = utcnow()
    user = db.get(User, t.user_id)
    if not user:
        raise AppError(400, "INVALID_TOKEN", "This link is invalid or has expired.")
    return user


@router.post("/verify-email", status_code=204)
def verify_email(body: TokenIn, db: Session = Depends(get_db)):
    user = _consume(db, body.token, "verify")
    user.email_verified = True
    db.commit()


@router.post("/resend-verification", status_code=204, dependencies=[Depends(rate_limit("resend", 3, 600))])
def resend(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not user.email_verified:
        _send_verification(db, user)


@router.post("/forgot-password", status_code=204, dependencies=[Depends(rate_limit("forgot", 5, 600))])
def forgot(body: ForgotIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    if user:  # always respond 204 so account existence is not revealed
        t = _issue_token(db, user, "reset", 1)
        send_email(user.email, "Reset your DARPAN password", f"Reset your password (valid 1 hour):\n{settings.frontend_url}/reset-password?token={t}\n")


@router.post("/reset-password", status_code=204, dependencies=[Depends(rate_limit("reset", 10, 600))])
def reset(body: ResetIn, db: Session = Depends(get_db)):
    user = _consume(db, body.token, "reset")
    user.password_hash = hash_password(body.password)
    for s in db.scalars(select(AuthSession).where(AuthSession.user_id == user.id)):
        db.delete(s)  # sign out everywhere
    db.commit()


@router.post("/change-password", status_code=204)
def change_password(body: ChangePasswordIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(user.password_hash, body.current_password):
        raise AppError(400, "WRONG_PASSWORD", "Your current password is incorrect.")
    user.password_hash = hash_password(body.new_password)
    db.commit()


@router.get("/export")
def export_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cases = db.scalars(select(Case).where(Case.user_id == user.id)).all()
    obs = db.scalars(select(Observation).where(Observation.user_id == user.id)).all()
    ans = db.scalars(select(Analysis).where(Analysis.user_id == user.id)).all()
    data = {
        "user": json.loads(UserOut.model_validate(user).model_dump_json()),
        "cases": [{"id": c.id, "title": c.title, "body_location": c.body_location, "description": c.description, "status": c.status, "created_at": c.created_at.isoformat()} for c in cases],
        "observations": [{"id": o.id, "case_id": o.case_id, "observation_date": o.observation_date.isoformat(), "body_location": o.body_location, "symptoms": o.symptoms, "original_filename": o.original_filename, "image_metadata": o.image_metadata} for o in obs],
        "analyses": [{"id": a.id, "observation_id": a.observation_id, "status": a.analysis_status, "model": a.model_name, "result": a.result_json} for a in ans],
        "note": "Image files are not included in this JSON export.",
    }
    return Response(json.dumps(data, indent=2), media_type="application/json", headers={"Content-Disposition": 'attachment; filename="darpan-data-export.json"'})


@router.delete("/me", status_code=204)
def delete_account(body: DeleteAccountIn, response: Response, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(user.password_hash, body.password):
        raise AppError(400, "WRONG_PASSWORD", "Your password is incorrect.")
    get_storage().delete_prefix(f"{user.id}/")
    db.delete(user)  # DB cascades remove cases, observations, analyses, sessions
    db.commit()
    clear_cookies(response)
