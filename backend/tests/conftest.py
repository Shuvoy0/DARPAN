import io
import os
import tempfile
from contextlib import ExitStack
from uuid import uuid4

_tmp = tempfile.mkdtemp()
os.environ.update(
    DATABASE_URL=f"sqlite:///{_tmp}/test.db",
    LOCAL_STORAGE_DIR=f"{_tmp}/storage",
    RATE_LIMIT_ENABLED="false",
    GEMINI_API_KEY="",
    SESSION_SECRET="test-secret",
)

import numpy as np  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

from app.main import app  # noqa: E402


class Api:
    def __init__(self, client):
        self.c = client

    def _h(self):
        t = self.c.cookies.get("darpan_csrf")
        return {"X-CSRF-Token": t} if t else {}

    def get(self, url, **kw):
        return self.c.get("/api/v1" + url, **kw)

    def post(self, url, **kw):
        return self.c.post("/api/v1" + url, headers=self._h(), **kw)

    def patch(self, url, **kw):
        return self.c.patch("/api/v1" + url, headers=self._h(), **kw)

    def delete(self, url, **kw):
        return self.c.request("DELETE", "/api/v1" + url, headers=self._h(), **kw)


@pytest.fixture()
def anonymous_api():
    with TestClient(app) as client:
        yield Api(client)


@pytest.fixture()
def make_user():
    with ExitStack() as stack:
        def _make():
            api = Api(stack.enter_context(TestClient(app)))
            r = api.post("/auth/register", json={
                "full_name": "Test User", "email": f"u{uuid4().hex}@example.com",
                "password": "correcthorse123", "consent": True,
            })
            assert r.status_code == 201, r.text
            return api

        yield _make


@pytest.fixture()
def png_bytes():
    rng = np.random.default_rng(1)
    arr = (rng.random((320, 320, 3)) * 255).astype("uint8")
    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, "PNG")
    return buf.getvalue()
