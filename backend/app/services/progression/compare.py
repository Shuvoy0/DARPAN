"""Preliminary, whole-image comparison. It does NOT measure a lesion: no segmentation exists yet,
so no area/severity trend is computed and trend_label stays None."""
METHOD_VERSION = "whole-image-v1"


def compare_observations(a_meta: dict, b_meta: dict) -> dict:
    warnings: list[str] = []
    try:
        br = b_meta["brightness"] / max(a_meta["brightness"], 1e-3)
        if not 0.75 <= br <= 1.33:
            warnings.append("Overall brightness differs noticeably between the two photos (lighting may differ).")
        sr = b_meta["sharpness"] / max(a_meta["sharpness"], 1e-3)
        if not 0.4 <= sr <= 2.5:
            warnings.append("Image sharpness differs noticeably between the photos (focus or distance may differ).")
        ar_a, ar_b = a_meta["width"] / a_meta["height"], b_meta["width"] / b_meta["height"]
        if abs(ar_a - ar_b) / ar_a > 0.15:
            warnings.append("The photos have different framing/aspect ratios, which makes comparison less reliable.")
        delta = [round(y - x, 1) for x, y in zip(a_meta["mean_rgb"], b_meta["mean_rgb"])]
    except (KeyError, ZeroDivisionError, TypeError):
        return {
            "comparable": False,
            "warnings": ["Stored image statistics are missing, so no comparison is available."],
            "whole_image_colour_shift_rgb": None,
            "trend_label": None,
            "note": "No lesion measurements are available.",
        }
    return {
        "comparable": not warnings,
        "warnings": warnings,
        "whole_image_colour_shift_rgb": delta,
        "brightness_ratio": round(br, 2),
        "sharpness_ratio": round(sr, 2),
        "trend_label": None,
        "note": (
            "Preliminary visual comparison of the whole photograph only. The colour shift is an average over the "
            "entire image (not the affected area) and is affected by lighting and camera. No area, severity or "
            "improving/stable/increasing trend can be computed until a validated measurement module exists."
        ),
    }
