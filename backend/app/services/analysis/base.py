from app.services.gemini.schemas import AnalysisResult


class SkinAnalysisProvider:
    """Stable interface. The API and frontend never know which provider runs."""

    name = "base"
    model_version = ""

    async def analyze(self, image_bytes: bytes, mime_type: str, body_location: str | None = None, symptoms: str | None = None, *, questionnaire: dict | None = None) -> AnalysisResult:
        raise NotImplementedError
