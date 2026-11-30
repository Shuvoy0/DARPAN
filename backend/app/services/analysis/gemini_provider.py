from app.core.config import settings
from app.services.analysis.base import SkinAnalysisProvider
from app.services.gemini.image_analysis import analyse_with_gemini


class GeminiAnalysisProvider(SkinAnalysisProvider):
    name = "gemini"

    @property
    def model_version(self) -> str:  # type: ignore[override]
        return settings.gemini_model

    async def analyze(self, image_bytes, mime_type, body_location=None, symptoms=None, *, questionnaire=None):
        return await analyse_with_gemini(image_bytes, mime_type, body_location, symptoms, questionnaire=questionnaire)
