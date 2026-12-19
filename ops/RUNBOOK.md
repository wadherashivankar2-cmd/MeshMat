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

## Local vs. Production Load-Test Baseline

| Metric | Local Docker Container (`http://127.0.0.1:8000`) | Live Render Baseline (`https://meshmat-api.onrender.com`, 2026-12-19, 1m01s, up to 10 VUs) | Live Render Post-Opt (`2026-12-19`, after `767700e`, 1m01s, up to 10 VUs) |
|---|---|---|---|
| Total requests | — | `483` (`7.86 req/s`, `161` iterations) | `840` (`13.72 req/s`, `280` iterations, `4.57 iter/s`) |
| Error rate (`http_req_failed`) | `0.00%` | `0.00%` (`0 / 483`) | `0.00%` (`0 / 840`) |
| Checks passed | `100%` | `100.00%` (`644 / 644` across `/healthz`, `/readyz`, and `/simulate`) | `100.00%` (`1120 / 1120`, all latency thresholds passed) |
| Overall `http_req_duration` | `p(95) = 8.75ms` | `med = 160.29ms`, `avg = 517.22ms`, `p(90) = 316.64ms`, `p(95) = 562.72ms`, `max = 26.38s` | `med = 146.71ms`, `avg = 159.58ms`, `p(90) = 244.29ms`, `p(95) = 351.39ms`, `max = 802.22ms` |
| `{ endpoint:healthz }` | — | `med = 111.96ms`, `p(95) = 722.84ms`, `max = 26.38s` | `med = 90.9ms`, `p(95) = 185.83ms`, `max = 802.22ms` |
| `{ endpoint:simulate }` | — | `med = 218.14ms`, `p(90) = 324.89ms`, `p(95) = 2.54s`, `max = 6.14s` | `med = 147.68ms`, `p(90) = 301.15ms`, `p(95) = 368.01ms`, `max = 562.2ms` |
| Network transfer | — | `33 MB` received (`~205 KB/iteration`), `143 kB` sent | `58 MB` received, `248 kB` sent |

### Baseline Notes

- `26.38s` max on `/healthz` in the initial baseline reflects Render free-tier container spin-up at test start.
- Pre-optimization `/simulate` `p(95) = 2.54s` crossed the local `1200ms` threshold due to Render free-tier shared CPU contention under 10 concurrent VUs and ~205 KB WAN payload transfer, while maintaining `0.00%` errors.
- Post-optimization (`767700e`: `GZipMiddleware(minimum_size=500)`, batch Cypher queries, SQLite indexes, startup cache warming, and `Cache-Control` headers) `/simulate` `p(95)` dropped by ~85% to `368.01ms` (`0.00%` errors, `100.00%` checks passed across `840` requests).
