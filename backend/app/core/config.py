from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    app_env: str = "development"
    app_name: str = "DARPAN"
    api_v1_prefix: str = "/api/v1"
    frontend_url: str = "http://localhost:5173"

    database_url: str = "sqlite:///./darpan.db"
    auto_create_tables: bool = True

    session_secret: str = "dev-only-change-me"
    session_hours_default: int = 12
    session_days_remember: int = 30
    require_email_verification: bool = False
    rate_limit_enabled: bool = True

    storage_backend: str = "local"
    local_storage_dir: str = "../storage"
    storage_endpoint: str = "http://localhost:9000"
    storage_bucket: str = "darpan-private"
    storage_access_key: str = ""
    storage_secret_key: str = ""
    max_upload_size_mb: int = 10

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.7-flash"
    analysis_provider: str = "gemini"
    gemini_timeout_seconds: int = 90

    consent_version: str = "2026-11-v1"

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() == "production"

    @property
    def cookie_secure(self) -> bool:
        return self.is_production

    @property
    def storage_path(self) -> Path:
        p = Path(self.local_storage_dir)
        return p if p.is_absolute() else (BACKEND_DIR / p).resolve()

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
