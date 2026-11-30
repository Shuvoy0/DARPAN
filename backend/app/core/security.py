import hashlib
import hmac
import secrets

from argon2 import PasswordHasher

from app.core.config import settings

_ph = PasswordHasher()  # Argon2id by default
_DUMMY_HASH = _ph.hash("darpan-dummy-password")


def hash_password(password: str) -> str:
    return _ph.hash(password)


def verify_password(password_hash: str | None, password: str) -> bool:
    """Verifies against a dummy hash when the user does not exist (keeps timing similar)."""
    try:
        ok = _ph.verify(password_hash or _DUMMY_HASH, password)
        return bool(ok) and password_hash is not None
    except Exception:
        return False


def new_token(nbytes: int = 32) -> str:
    return secrets.token_urlsafe(nbytes)


def hash_token(token: str) -> str:
    return hmac.new(settings.session_secret.encode(), token.encode(), hashlib.sha256).hexdigest()
