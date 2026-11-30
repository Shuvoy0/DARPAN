# API (base `/api/v1`) — errors: `{"error":{"code","message","details"}}`
Auth: `POST /auth/register|login|logout|verify-email|resend-verification|forgot-password|reset-password|change-password`, `GET|PATCH|DELETE /auth/me`, `GET /auth/export`
Cases: `GET|POST /cases`, `GET|PATCH|DELETE /cases/{id}`, `POST /cases/{id}/reports`
Observations: `POST|GET /cases/{id}/observations` (multipart: image, observation_date, body_location, symptoms), `GET /observations`, `GET|DELETE /observations/{id}`, `GET /observations/{id}/image?size=thumb|full`
Analysis: `POST /analysis {observation_id}` → 202, `GET /analysis/{id}`, `GET /analysis/{id}/status`
Progression: `GET /progression/{case_id}`, `GET /progression/{case_id}/comparison?from_id=&to_id=`
Reports: `GET /reports/{id}` (HTML download)
Other: `GET /health`
