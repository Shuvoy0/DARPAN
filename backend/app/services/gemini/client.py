from functools import lru_cache

from app.core.config import settings


class ProviderError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code, self.message = code, message


@lru_cache
def get_client():
    if not settings.gemini_api_key:
        raise ProviderError(
            "GEMINI_NOT_CONFIGURED",
            "The Gemini API key is not set on the server. Add GEMINI_API_KEY to backend/.env and restart the backend.",
        )
    if not settings.gemini_model:
        raise ProviderError("GEMINI_MODEL_MISSING", "GEMINI_MODEL is empty in backend/.env.")
    from google import genai  # imported lazily so the app starts without the SDK configured

    return genai.Client(api_key=settings.gemini_api_key)
