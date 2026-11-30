import json
import re
from datetime import datetime, timezone

from app.services.gemini.client import ProviderError
from app.services.gemini.prompts import DISCLAIMER
from app.services.gemini.schemas import (
    AnalysisResult,
    ConditionOut,
    GeminiPayload,
    ImageQualityOut,
    RegionOut,
)

_QUALITY = {"good", "acceptable", "poor", "unclear"}
_FENCE = re.compile(r"^```(?:json)?\s*|\s*```$", re.I)


def _clean(items: list[str], n: int = 8) -> list[str]:
    return [s.strip()[:400] for s in items if isinstance(s, str) and s.strip()][:n]


def parse_payload(text: str) -> GeminiPayload:
    try:
        return GeminiPayload.model_validate(json.loads(_FENCE.sub("", text.strip())))
    except Exception as exc:
        raise ProviderError("INVALID_PROVIDER_RESPONSE", "The AI returned a response in an unexpected format.") from exc


def normalize(payload: GeminiPayload, model_version: str, provider: str = "gemini") -> AnalysisResult:
    quality = payload.image_quality.strip().lower()
    quality = quality if quality in _QUALITY else "unclear"

    region = None
    r = payload.affected_region
    if r and all(0 <= v <= 1 for v in (r.x, r.y, r.width, r.height)) and r.width > 0.03 and r.height > 0.03 and r.x + r.width <= 1.001 and r.y + r.height <= 1.001:
        region = RegionOut(x=r.x, y=r.y, width=r.width, height=r.height, description=r.description[:200])

    limits = _clean(payload.limitations)
    if not any("photograph" in s.lower() for s in limits):
        limits.append("A photograph alone cannot establish a diagnosis or the underlying cause of a skin change.")

    return AnalysisResult(
        inconclusive=payload.inconclusive or quality in {"poor", "unclear"} and not payload.visible_features,
        image_quality=ImageQualityOut(overall=quality, notes=_clean(payload.image_quality_notes)),
        image_description=payload.image_description.strip()[:1500],
        visible_features=_clean(payload.visible_features),
        possible_conditions=[
            ConditionOut(
                name=c.name.strip()[:120],
                supporting_observations=_clean(c.supporting_observations, 5),
                uncertainty=c.uncertainty.strip()[:400],
            )
            for c in payload.possible_conditions[:4]
            if c.name.strip()
        ],
        alternative_explanations=_clean(payload.alternative_explanations),
        symptoms_information=(payload.symptoms_information or "").strip()[:1200] or None,
        recommendations=_clean(payload.recommendations),
        limitations=limits,
        disclaimer=DISCLAIMER,
        affected_region=region,
        provider=provider,
        model_version=model_version,
        created_at=datetime.now(timezone.utc),
    )
