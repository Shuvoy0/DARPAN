import hmac
from datetime import timedelta

from fastapi import Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.errors import AppError
from app.core.security import hash_token, new_token
from app.database.session import get_db
from app.models import AuthSession, Case, Observation, User, aware, utcnow

COOKIE = "darpan_session"
CSRF_COOKIE = "darpan_csrf"
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def create_session(db: Session, user: User, response: Response, remember: bool) -> None:
    raw, csrf = new_token(), new_token(24)
    lifetime = timedelta(days=settings.session_days_remember) if remember else timedelta(hours=settings.session_hours_default)
    db.add(AuthSession(user_id=user.id, token_hash=hash_token(raw), csrf_token=csrf, expires_at=utcnow() + lifetime))
    db.commit()
    max_age = int(lifetime.total_seconds()) if remember else None  # session cookie when not remembered
    common = dict(secure=settings.cookie_secure, samesite="lax", max_age=max_age, path="/")
    response.set_cookie(COOKIE, raw, httponly=True, **common)
    response.set_cookie(CSRF_COOKIE, csrf, httponly=False, **common)


def clear_cookies(response: Response) -> None:
    response.delete_cookie(COOKIE, path="/")
    response.delete_cookie(CSRF_COOKIE, path="/")


def get_session(request: Request, db: Session = Depends(get_db)) -> AuthSession:
    raw = request.cookies.get(COOKIE)
    if not raw:
        raise AppError(401, "NOT_AUTHENTICATED", "Please sign in to continue.")
    s = db.scalar(select(AuthSession).where(AuthSession.token_hash == hash_token(raw)))
    if not s or aware(s.expires_at) <= utcnow():
        raise AppError(401, "SESSION_EXPIRED", "Your session has expired. Please sign in again.")
    if request.method not in SAFE_METHODS:
        header = request.headers.get("x-csrf-token", "")
        if not header or not hmac.compare_digest(header, s.csrf_token):
            raise AppError(403, "CSRF_FAILED", "Security check failed. Refresh the page and try again.")
    return s


def get_current_user(s: AuthSession = Depends(get_session), db: Session = Depends(get_db)) -> User:
    user = db.get(User, s.user_id)
    if not user:
        raise AppError(401, "NOT_AUTHENTICATED", "Please sign in to continue.")
    return user


def owned_case(db: Session, user: User, case_id: str) -> Case:
    c = db.get(Case, case_id)
    if not c or c.user_id != user.id:  # 404 (not 403) so IDs of other users are not revealed
        raise AppError(404, "CASE_NOT_FOUND", "Case not found.")
    return c


def owned_observation(db: Session, user: User, obs_id: str) -> Observation:
    o = db.get(Observation, obs_id)
    if not o or o.user_id != user.id:
        raise AppError(404, "OBSERVATION_NOT_FOUND", "Observation not found.")
    return o
