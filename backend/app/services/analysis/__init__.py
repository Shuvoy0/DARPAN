from app.core.config import settings
from app.services.analysis.base import SkinAnalysisProvider
from app.services.analysis.gemini_provider import GeminiAnalysisProvider
from app.services.analysis.ml_provider import LocalMLAnalysisProvider


def get_provider() -> SkinAnalysisProvider:
    return LocalMLAnalysisProvider() if settings.analysis_provider == "local_ml" else GeminiAnalysisProvider()
