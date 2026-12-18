# MeshMat Backend SRE Runbook

## Probes: `/healthz` vs `/readyz`

- **`GET /healthz` (Liveness):** Returns `200 {"status": "ok"}` without touching any database. Used by container `HEALTHCHECK` and orchestrators to verify the process is alive.
- **`GET /readyz` (Readiness):** Runs `SELECT 1` against the active DB adapter (Turso/libSQL or SQLite) with a 2s timeout (`READYZ_DB_TIMEOUT_SECONDS`). Returns `200 {"status": "ready", "db": "ok", "db_latency_ms": ...}` when healthy, or `503 {"status": "degraded", "db": "error", "error": ...}` on failure/timeout.

### If `/readyz` returns `503`
1. Check `X-Request-ID` in the response header and grep JSON logs for that `request_id` (`{"ts","level","request_id","method","path","status","latency_ms"}`).
2. Verify `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are set and valid in Render env vars (or local SQLite path `ACCESS_DB_PATH` is writable).
3. Check Turso service status and network latency; if Turso responds >2s, inspect upstream Turso region or token expiry.
4. Keep `/health` untouched for Render's existing health check path until explicitly switched to `/healthz`.

## Load Testing (`k6`)

Run against local backend (`uvicorn app.main:app --host 127.0.0.1 --port 8000`):
```bash
k6 run ops/loadtest/simulate.js
```

Run against staging / Render:
```bash
BASE_URL=https://<your-service>.onrender.com k6 run ops/loadtest/simulate.js
```

## Target SLOs & Render Cold-Start Caveat

- **Availability:** >= 99.0% successful requests (`http_req_failed < 1%`) over steady-state windows.
- **Latency (steady-state):**
  - `/healthz` `p(95) < 500 ms`
  - `POST /api/simulate` `p(95) < 1200 ms`
- **Cold-start caveat (Render free tier):** Instances spin down after ~15 minutes of inactivity. The first request after idle may take 15–50s to boot Python + Relate; warm the instance with `/healthz` before running `k6` thresholds against Render free tier.
