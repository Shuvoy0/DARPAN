import io

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.config import settings
from app.core.errors import AppError

Image.MAX_IMAGE_PIXELS = 60_000_000
ALLOWED = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
MIN_SIDE = 224


def sniff_mime(data: bytes) -> str | None:
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def validate_image(data: bytes, declared_mime: str | None) -> tuple[str, dict]:
    """Checks size, file signature, real decoding and basic quality. Returns (mime, metadata)."""
    if not data:
        raise AppError(422, "EMPTY_FILE", "The selected file is empty.")
    if len(data) > settings.max_upload_bytes:
        raise AppError(413, "FILE_TOO_LARGE", f"The image is larger than {settings.max_upload_size_mb} MB.")
    mime = sniff_mime(data)
    if mime is None or (declared_mime and declared_mime not in ALLOWED):
        raise AppError(415, "UNSUPPORTED_TYPE", "Only JPEG, PNG or WEBP photographs are supported.")
    try:
        Image.open(io.BytesIO(data)).verify()
        img = Image.open(io.BytesIO(data))
        img.load()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, SyntaxError):
        raise AppError(422, "CORRUPT_IMAGE", "This file could not be read as an image. Please choose another photo.")
    img = ImageOps.exif_transpose(img)
    w, h = img.size
    if min(w, h) < MIN_SIDE:
        raise AppError(
            422, "IMAGE_TOO_SMALL", f"The photo is too small ({w}×{h}px). Please use one at least {MIN_SIDE}px on its shorter side."
        )
    meta = {"width": w, "height": h, "file_size": len(data), **quality_stats(img)}
    return mime, meta


def quality_stats(img: Image.Image) -> dict:
    small = img.convert("RGB")
    small.thumbnail((512, 512))
    rgb = np.asarray(small, dtype=np.float32)
    gray = rgb @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    brightness = float(gray.mean() / 255.0)
    c = gray[1:-1, 1:-1]
    lap = -4 * c + gray[:-2, 1:-1] + gray[2:, 1:-1] + gray[1:-1, :-2] + gray[1:-1, 2:]
    sharpness = float(lap.var())
    mean_rgb = [round(float(v), 1) for v in rgb.reshape(-1, 3).mean(axis=0)]
    warnings: list[str] = []
    if brightness < 0.2:
        warnings.append("The photo looks quite dark. Retake it in even, bright light if you can.")
    elif brightness > 0.9:
        warnings.append("The photo looks over-exposed. Avoid direct flash or harsh light.")
    if sharpness < 25:
        warnings.append("The photo looks blurry. Hold the camera steady and let it focus before shooting.")
    return {
        "brightness": round(brightness, 3),
        "sharpness": round(sharpness, 1),
        "mean_rgb": mean_rgb,
        "quality_warnings": warnings,
        "quality_status": "warning" if warnings else "good",
    }


def make_thumbnail(data: bytes, size: int) -> bytes:
    img = ImageOps.exif_transpose(Image.open(io.BytesIO(data)))
    img = img.convert("RGB")
    img.thumbnail((size, size))
    out = io.BytesIO()
    img.save(out, "JPEG", quality=85)
    return out.getvalue()
