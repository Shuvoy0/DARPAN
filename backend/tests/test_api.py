from datetime import date

from app.api.routes import analysis as analysis_routes
from app.services.analysis.base import SkinAnalysisProvider
from app.services.gemini.client import ProviderError
from app.services.gemini.response_parser import normalize
from app.services.gemini.schemas import GeminiPayload


def _case(api):
    return api.post("/cases", json={"title": "Forearm observation"}).json()


def _upload(api, case_id, png, name="a.png", mime="image/png"):
    return api.post(f"/cases/{case_id}/observations", files={"image": (name, png, mime)}, data={"observation_date": date.today().isoformat()})


def test_register_login_logout_and_protection(make_user):
    api = make_user()
    assert api.get("/auth/me").json()["email"].endswith("@example.com")
    assert api.post("/auth/logout").status_code == 204
    assert api.get("/auth/me").status_code == 401


def test_login_generic_error_and_unauthenticated_blocked(anonymous_api):
    anon = anonymous_api
    assert anon.get("/cases").status_code == 401
    r = anon.post("/auth/login", json={"email": "nobody@example.com", "password": "whatever12345"})
    assert r.status_code == 401 and r.json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_csrf_required_for_writes(make_user):
    api = make_user()
    r = api.c.post("/api/v1/cases", json={"title": "x"})  # no CSRF header
    assert r.status_code == 403


def test_users_cannot_access_each_others_data(make_user, png_bytes):
    a, b = make_user(), make_user()
    case = _case(a)
    obs = _upload(a, case["id"], png_bytes).json()
    assert b.get(f"/cases/{case['id']}").status_code == 404
    assert b.get(f"/observations/{obs['id']}").status_code == 404
    assert b.get(f"/observations/{obs['id']}/image").status_code == 404
    assert b.delete(f"/cases/{case['id']}").status_code == 404
    assert b.get("/observations").json() == []
    assert a.get(f"/observations/{obs['id']}/image").status_code == 200


def test_upload_validation(make_user, png_bytes):
    api = make_user()
    cid = _case(api)["id"]
    assert _upload(api, cid, png_bytes).status_code == 201
    assert _upload(api, cid, b"not an image at all", "x.png").status_code == 415
    assert _upload(api, cid, png_bytes[:200], "x.png").status_code in (415, 422)


class FakeProvider(SkinAnalysisProvider):
    name, model_version = "fake", "fake-1"

    async def analyze(self, image_bytes, mime_type, body_location=None, symptoms=None):
        payload = GeminiPayload(image_quality="good", image_description="A test image.", visible_features=["uniform noise"])
        return normalize(payload, "fake-1", "fake")


def test_analysis_completes_and_never_fabricates(make_user, png_bytes, monkeypatch):
    monkeypatch.setattr(analysis_routes, "get_provider", lambda: FakeProvider())
    api = make_user()
    obs = _upload(api, _case(api)["id"], png_bytes).json()
    a = api.post("/analysis", json={"observation_id": obs["id"]}).json()
    res = api.get(f"/analysis/{a['id']}").json()
    assert res["status"] == "completed"
    assert res["result"]["affected_region"] is None
    assert res["result"]["severity_assessment"] is None and res["result"]["confidence_information"] is None
    assert "not a medical diagnosis" in res["result"]["disclaimer"]


def test_missing_gemini_key_is_controlled_error(make_user, png_bytes):
    api = make_user()
    obs = _upload(api, _case(api)["id"], png_bytes).json()
    a = api.post("/analysis", json={"observation_id": obs["id"]}).json()
    res = api.get(f"/analysis/{a['id']}").json()
    assert res["status"] == "failed" and res["error_code"] == "GEMINI_NOT_CONFIGURED"


def test_invalid_region_is_dropped():
    p = GeminiPayload(image_quality="good", image_description="x", affected_region={"x": 0.9, "y": 0.9, "width": 0.5, "height": 0.5})
    assert normalize(p, "m").affected_region is None


def test_progression_never_claims_a_trend(make_user, png_bytes):
    api = make_user()
    cid = _case(api)["id"]
    o1, o2 = _upload(api, cid, png_bytes).json(), _upload(api, cid, png_bytes).json()
    r = api.get(f"/progression/{cid}/comparison", params={"from_id": o1["id"], "to_id": o2["id"]}).json()
    assert r["trend_label"] is None and r["label"] == "Preliminary visual comparison"

def test_questionnaire_round_trip_and_analysis(make_user, png_bytes, monkeypatch):
    received = {}

    class RecordingProvider(FakeProvider):
        async def analyze(self, image_bytes, mime_type, body_location=None, symptoms=None, *, questionnaire=None):
            received.update(image=image_bytes, questionnaire=questionnaire)
            return await super().analyze(image_bytes, mime_type, body_location, symptoms)

    monkeypatch.setattr(analysis_routes, "get_provider", lambda: RecordingProvider())
    api = make_user()
    case_id = _case(api)["id"]
    upload = f"/cases/{case_id}/observations"
    form = {"observation_date": date.today().isoformat()}
    image = {"image": ("concern.png", png_bytes, "image/png")}
    invalid = api.post(upload, data={**form, "questionnaire": '{"sensations":["No discomfort","Itchy"]}'}, files=image)
    assert invalid.status_code == 422
    answers = '{"location":"Face or neck","appearance":"Flat patches","sensations":["Itchy"],"change":"Comes and goes","trigger":"Nothing I noticed"}'
    saved = api.post(upload, data={**form, "questionnaire": answers}, files=image)
    assert saved.status_code == 201, saved.text
    obs = saved.json()
    assert obs["body_location"] == "Face or neck" and obs["symptoms"] == "Itchy"
    assert api.get(obs["image_url"].removeprefix("/api/v1")).content == png_bytes
    assert api.get(obs["thumb_url"].removeprefix("/api/v1")).headers["content-type"] == "image/jpeg"
    a = api.post("/analysis", json={"observation_id": obs["id"]}).json()
    result = api.get(f"/analysis/{a['id']}").json()
    assert result["status"] == "completed"
    assert received == {"image": png_bytes, "questionnaire": obs["questionnaire"]}
    assert "model_version" not in result["result"] and "provider" not in result
    gallery = api.get("/observations").json()
    assert gallery[0]["id"] == obs["id"]
    assert gallery[0]["analysis_date"] == result["completed_at"]
    report_path = api.post(f"/cases/{case_id}/reports").json()["download_url"]
    report = api.get(report_path.removeprefix("/api/v1")).text
    assert "Flat patches" in report and "fake-1" not in report
    later = _upload(api, case_id, png_bytes).json()
    comparison = api.get(f"/progression/{case_id}/comparison?from_id={obs['id']}&to_id={later['id']}").json()
    assert comparison["from_features"] == ["uniform noise"]
    assert comparison["to_features"] == []
    assert comparison["trend_label"] is None
