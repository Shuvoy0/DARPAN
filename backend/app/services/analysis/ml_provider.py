from app.services.analysis.base import SkinAnalysisProvider
from app.services.gemini.client import ProviderError


class LocalMLAnalysisProvider(SkinAnalysisProvider):
    """Placeholder for the future trained CNN / U-Net / Grad-CAM pipeline.

    NOT implemented: no model, dataset or evaluation exists yet. Selecting it fails with a clear error
    instead of producing fake results."""

    name = "local_ml"

    async def analyze(self, image_bytes, mime_type, body_location=None, symptoms=None, *, questionnaire=None):
        raise ProviderError("PROVIDER_NOT_IMPLEMENTED", "The local ML provider is not implemented yet. Use ANALYSIS_PROVIDER=gemini.")
