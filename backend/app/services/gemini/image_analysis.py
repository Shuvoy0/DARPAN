import asyncio

from app.core.config import settings
from app.services.gemini.client import ProviderError, get_client
from app.services.gemini.prompts import SYSTEM_PROMPT, build_user_prompt
from app.services.gemini.response_parser import normalize, parse_payload
from app.services.gemini.schemas import AnalysisResult, GeminiPayload


async def analyse_with_gemini(image_bytes: bytes, mime_type: str, body_location: str | None, symptoms: str | None, *, questionnaire: dict | None = None) -> AnalysisResult:
    client = get_client()
    from google.genai import types

    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_PROMPT,
        response_mime_type="application/json",
        response_schema=GeminiPayload,
        temperature=0.2,
    )
    contents = [types.Part.from_bytes(data=image_bytes, mime_type=mime_type), build_user_prompt(body_location, symptoms, questionnaire)]

    last: Exception | None = None
    for attempt in range(2):
        try:
            resp = await asyncio.wait_for(
                client.aio.models.generate_content(model=settings.gemini_model, contents=contents, config=config),
                timeout=settings.gemini_timeout_seconds,
            )
            text = (resp.text or "").strip()
            if not text:
                raise ProviderError("EMPTY_PROVIDER_RESPONSE", "The AI returned no content (the image may have been blocked by a safety filter).")
            return normalize(parse_payload(text), model_version=settings.gemini_model)
        except ProviderError:
            raise
        except asyncio.TimeoutError as exc:
            last = exc
            if attempt == 1:
                raise ProviderError("PROVIDER_TIMEOUT", "The AI took too long to respond. Please try again.") from exc
        except Exception as exc:  # SDK / network / quota errors
            last = exc
            msg = str(exc).lower()
            if "api key" in msg or "permission" in msg or "401" in msg or "403" in msg:
                raise ProviderError("PROVIDER_AUTH", "Gemini rejected the API key. Check GEMINI_API_KEY in backend/.env.") from exc
            if "not found" in msg or "404" in msg:
                raise ProviderError("PROVIDER_MODEL", f"Gemini model '{settings.gemini_model}' was not found. Update GEMINI_MODEL in backend/.env.") from exc
            if "quota" in msg or "429" in msg or "resource" in msg:
                raise ProviderError("PROVIDER_QUOTA", "Gemini rate limit or quota reached. Wait a bit and try again.") from exc
            if attempt == 1:
                raise ProviderError("PROVIDER_ERROR", "The AI service returned an error. Please try again.") from exc
    raise ProviderError("PROVIDER_ERROR", str(last) if last else "Unknown provider error")
