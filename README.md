# DARPAN — AI-assisted skin-condition monitoring (academic prototype)

Private dated photographs → cautious Gemini image description → case history, gallery and honest comparison.
**Not a medical device. Does not diagnose, prescribe, or replace a dermatologist.**

## Where to put your Gemini API key
Open **`backend/.env`** and paste the key after `GEMINI_API_KEY=` (free key: https://aistudio.google.com/apikey).
Also check `GEMINI_MODEL` against the current list at https://ai.google.dev/gemini-api/docs/models.
The key lives only in the backend and is never sent to the browser. `backend/.env` is git-ignored.
`backend/.env.example` is the placeholder copy that is safe to share.

## Stack
React 18 · TypeScript · Vite · Tailwind 3 · React Router · Framer Motion · GSAP · Three.js / React Three Fiber / Drei ·
Recharts · TanStack Query · Zustand · React Hook Form + Zod · FastAPI · Pydantic v2 · SQLAlchemy 2 · Alembic ·
PostgreSQL (or SQLite for zero-setup) · MinIO/S3 or local-disk storage · Argon2id · Google GenAI SDK · Pillow/NumPy.

## Quick start (Windows PowerShell; no Docker needed)
Prerequisites: Python 3.12, Node 20+ (22 is fine).

```powershell
# 1) backend
cd backend
py -3.12 -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
# open backend\.env and paste GEMINI_API_KEY
uvicorn app.main:app --reload --port 8000

# 2) frontend (second terminal, from the repo root)
cd frontend
npm install
npm run dev
```
Open http://127.0.0.1:5173. API docs: http://localhost:8000/docs. Health: http://localhost:8000/api/v1/health
(shows `gemini_configured: true` once the key is set).
Verification / reset e-mails are **printed in the backend console** in development.

macOS/Linux: `python3.12 -m venv .venv && source .venv/bin/activate`.

## PostgreSQL + MinIO (optional, closer to production)
```bash
docker compose up -d          # Postgres :5432, MinIO :9000 (console :9001)
```
In `backend/.env` set `DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/darpan`
and (optionally) `STORAGE_BACKEND=s3`.
Migrations: tables are auto-created in development (`AUTO_CREATE_TABLES=true`). For Alembic:
`cd backend && alembic revision --autogenerate -m "initial" && alembic upgrade head` (set `AUTO_CREATE_TABLES=false`).
No migration file is pre-generated because it could not be produced without a database.

Questionnaire answers are optional fields in each observation’s existing JSON metadata. Existing databases require no migration.

## Tests
```bash
cd backend && pytest                 # auth, CSRF, ownership isolation, upload validation, analysis (fake provider), no-fabrication checks
cd frontend && npm test              # Vitest unit test
cd frontend && npx playwright install && npm run e2e
cd frontend && npm run build         # type-check + production build
```

## Folder map
```
backend/.env                      <- Gemini key + all secrets (git-ignored)
backend/app/api/routes/           auth, cases, observations, analysis, progression, reports
backend/app/services/gemini/      client, prompts, schemas, image_analysis, response_parser
backend/app/services/analysis/    provider interface: gemini_provider.py (live), ml_provider.py (future, not implemented)
backend/app/services/storage/     local disk or S3/MinIO
backend/app/services/image_processing/  validation + quality checks
frontend/src/services/api.ts      <- every frontend API call in one file
frontend/src/three/               keratinocyte cell, gallery ring
frontend/src/features/            landing, auth, dashboard, analysis, cases, gallery, progression, profile
docs/                             architecture.md, api.md, database.md
```

## Routes
`/` · `/signup` · `/login` · `/forgot-password` · `/reset-password` · `/verify-email` · `/dashboard` · `/analysis/new` ·
`/analysis/:id` · `/cases` · `/cases/:id` · `/journey` (The Path You Covered) · `/progression/:caseId` · `/settings` (`/profile`)

## Honesty rules built in
- Gemini is asked for a description only: no diagnosis, depth, severity, numeric confidence or segmentation. Stored output is validated; `severity_assessment`/`confidence_information` are always `null`; an AI region is kept only if it is valid and is never invented.
- Comparison is a *preliminary whole-image* comparison with comparability warnings; `trend_label` stays `null` because no lesion-measurement module exists.
- `LocalMLAnalysisProvider` is a stub that raises "not implemented". No CNN, U-Net, Grad-CAM or severity model exists in this repo.
- The 3D cell is an illustration.

## Known limitations
- In-memory rate limiter (per process). Dev mailer prints to console. Session cookies are `Secure` only when `APP_ENV=production`.
- Video upload is intentionally absent. Reports are HTML downloads (print to PDF from the browser).
- Production deployment (HTTPS, same-site proxy for the `/api` cookie, Redis rate limiting, real SMTP) is not configured.
