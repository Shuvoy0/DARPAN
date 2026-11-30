from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.routes import analysis, auth, cases, observations, progression, reports
from app.core.config import settings
from app.core.errors import register_error_handlers
from app.database.session import Base, SessionLocal, engine
from app import models  # noqa: F401  (registers tables)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.auto_create_tables:  # development convenience; use Alembic migrations in production
        Base.metadata.create_all(engine)
    yield


app = FastAPI(title=f"{settings.app_name} API", version="1.0.0", lifespan=lifespan, docs_url=None if settings.is_production else "/docs")
register_error_handlers(app)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "X-CSRF-Token"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    resp = await call_next(request)
    resp.headers.setdefault("X-Content-Type-Options", "nosniff")
    resp.headers.setdefault("X-Frame-Options", "DENY")
    resp.headers.setdefault("Referrer-Policy", "same-origin")
    resp.headers.setdefault("Cache-Control", "no-store") if request.url.path.startswith(settings.api_v1_prefix) and "image" not in request.url.path else None
    return resp


api = APIRouter(prefix=settings.api_v1_prefix)


@api.get("/health", tags=["health"])
def health():
    db_ok = True
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False
    return {
        "status": "ok" if db_ok else "degraded",
        "database": db_ok,
        "analysis_provider": settings.analysis_provider,
        "gemini_configured": bool(settings.gemini_api_key),
        "storage": settings.storage_backend,
    }


for r in (auth.router, cases.router, observations.router, analysis.router, progression.router, reports.router):
    api.include_router(r)
app.include_router(api)
