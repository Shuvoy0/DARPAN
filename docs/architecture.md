# Architecture
Browser (React, Vite dev proxy `/api` → FastAPI) ⇄ FastAPI ⇄ PostgreSQL/SQLite · private storage (local/MinIO) · Gemini API (backend only).

- **Auth:** server-side sessions. Random token in an HttpOnly cookie (`darpan_session`); only its HMAC hash is stored. Double-submit CSRF: readable cookie `darpan_csrf` echoed in `X-CSRF-Token` on every non-GET request and compared with the value stored on the session. Argon2id passwords. Generic login errors.
- **Ownership:** every route loads records through `owned_case` / `owned_observation` or checks `user_id`; foreign IDs return 404.
- **Images:** validated (size, magic bytes, real decode, minimum 224 px, brightness/sharpness) → stored under `{user}/{case}/{observation}.ext` → served only through `/observations/{id}/image` after an ownership check. Thumbnails are generated on request.
- **Analysis:** `POST /analysis` → row `queued` → background task sets `processing` → provider (`get_provider()`) → validated `AnalysisResult` stored in `result_json` → `completed` or `failed` with a code. The frontend polls `/analysis/{id}`; UI stages reflect real status only.
- **Provider abstraction:** `SkinAnalysisProvider.analyze(...)`. Switch with `ANALYSIS_PROVIDER`. A trained CNN would implement `LocalMLAnalysisProvider` without changing routes or frontend.
- **Animation:** Three.js render loops for the cell and ring (one shared clock each), Framer Motion for UI, GSAP only for the region-zoom on the analysis image. Reduced-motion stops idle rotation everywhere.
