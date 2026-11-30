import time
from collections import defaultdict, deque

from fastapi import Request

from app.core.config import settings
from app.core.errors import AppError

_hits: dict[str, deque] = defaultdict(deque)


def rate_limit(scope: str, limit: int, window_seconds: int):
    """Simple in-memory limiter (per process). Use Redis when running several instances."""

    def dep(request: Request) -> None:
        if not settings.rate_limit_enabled:
            return
        key = f"{scope}:{request.client.host if request.client else 'unknown'}"
        now = time.monotonic()
        q = _hits[key]
        while q and now - q[0] > window_seconds:
            q.popleft()
        if len(q) >= limit:
            raise AppError(429, "RATE_LIMITED", "Too many requests. Please wait a moment and try again.")
        q.append(now)

    return dep
