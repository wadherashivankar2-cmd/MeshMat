import asyncio
import json
import logging
import time
from fastapi.testclient import TestClient
from app import main as main_module
from app.main import GRAPH_TTL_CACHE, RELATE_SEMAPHORE, TTLCache, app


def test_health():
    with TestClient(app) as client:
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["db_mode"] in ("local_sqlite", "turso")
        assert data["graph"]["backend"] == "relate_local"
        assert data["graph"]["connected"] is True
        assert isinstance(data["graph"]["node_count_check"], int)
        assert data["graph"]["node_count_check"] > 0


def test_api_health():
    with TestClient(app) as client:
        response = client.get("/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["db_mode"] in ("local_sqlite", "turso")
        assert data["graph"]["backend"] == "relate_local"
        assert data["graph"]["connected"] is True
        assert isinstance(data["graph"]["node_count_check"], int)
        assert data["graph"]["node_count_check"] > 0


def test_healthz_and_readyz_probes():
    with TestClient(app) as client:
        hz = client.get("/healthz")
        assert hz.status_code == 200
        assert hz.json() == {"status": "ok"}

        rz = client.get("/readyz")
        assert rz.status_code == 200
        rz_data = rz.json()
        assert rz_data["status"] == "ready"
        assert rz_data["db"] == "ok"
        assert isinstance(rz_data["db_latency_ms"], float)
        assert rz_data["db_latency_ms"] >= 0
        assert rz_data["db_mode"] in ("local_sqlite", "turso")


def test_healthz_does_not_touch_db(monkeypatch):
    def fail_if_called():
        raise AssertionError("DB should not be called by /healthz")

    monkeypatch.setattr("app.db.adapters.get_db_adapter", fail_if_called)
    with TestClient(app) as client:
        resp = client.get("/healthz")
        assert resp.status_code == 200
        assert resp.json() == {"status": "ok"}


def test_readyz_returns_503_on_db_error(monkeypatch):
    class FailingAdapter:
        def execute(self, sql, params=()):
            raise RuntimeError("connect failed https://secret.turso.io Bearer tok123\nstackline")

    monkeypatch.setattr("app.db.adapters.get_db_adapter", lambda: FailingAdapter())
    with TestClient(app) as client:
        resp = client.get("/readyz")
        assert resp.status_code == 503
        data = resp.json()
        assert data["status"] == "degraded"
        assert data["db"] == "error"
        assert "secret.turso.io" not in data["error"]
        assert "tok123" not in data["error"]
        assert "\n" not in data["error"]


def test_readyz_returns_503_on_db_timeout(monkeypatch):
    class SlowAdapter:
        def execute(self, sql, params=()):
            time.sleep(0.25)
            return [{"1": 1}]

    monkeypatch.setattr("app.db.adapters.get_db_adapter", lambda: SlowAdapter())
    monkeypatch.setattr(main_module, "READYZ_DB_TIMEOUT_SECONDS", 0.05)
    with TestClient(app) as client:
        resp = client.get("/readyz")
        assert resp.status_code == 503
        data = resp.json()
        assert data == {
            "status": "degraded",
            "db": "error",
            "error": "Database health check timed out",
        }


def test_request_id_and_structured_json_logging(caplog):
    with caplog.at_level(logging.INFO, logger="meshmat"):
        with TestClient(app) as client:
            caplog.clear()
            r1 = client.get("/healthz")
            assert r1.status_code == 200
            generated_id = r1.headers.get("X-Request-ID")
            assert generated_id and len(generated_id) >= 8

            r2 = client.get("/healthz", headers={"X-Request-ID": "trace-abc-123"})
            assert r2.status_code == 200
            assert r2.headers.get("X-Request-ID") == "trace-abc-123"

    json_records = []
    for rec in caplog.records:
        if rec.name == "meshmat" and rec.message.startswith("{"):
            json_records.append(json.loads(rec.message))

    assert len(json_records) >= 2
    echoed = next((r for r in json_records if r.get("request_id") == "trace-abc-123"), None)
    assert echoed is not None
    assert echoed["level"] == "INFO"
    assert echoed["method"] == "GET"
    assert echoed["path"] == "/healthz"
    assert echoed["status"] == 200
    assert isinstance(echoed["latency_ms"], float)
    assert "ts" in echoed


def test_unhandled_exception_returns_clean_500_with_request_id(caplog):
    def boom_route():
        raise RuntimeError("boom secret detail")

    app.add_api_route("/__test_unhandled_500", boom_route, methods=["GET"])
    try:
        with caplog.at_level(logging.INFO, logger="meshmat"):
            with TestClient(app) as client:
                caplog.clear()
                resp = client.get("/__test_unhandled_500", headers={"X-Request-ID": "err-req-99"})
                assert resp.status_code == 500
                assert resp.headers.get("X-Request-ID") == "err-req-99"
                assert resp.json() == {
                    "error": "Internal server error",
                    "request_id": "err-req-99",
                }
                assert "boom secret detail" not in resp.text

        error_logs = [rec for rec in caplog.records if rec.name == "meshmat" and rec.levelno >= logging.ERROR]
        assert any("err-req-99" in rec.message and rec.exc_info is not None for rec in error_logs)
        assert any(
            rec.message.startswith("{") and json.loads(rec.message).get("status") == 500
            for rec in error_logs
        )
    finally:
        app.router.routes = [r for r in app.router.routes if getattr(r, "path", None) != "/__test_unhandled_500"]


def test_ttl_cache_and_invalidation():
    cache = TTLCache(maxsize=2, ttl=60)
    cache.set("k1", "v1")
    cache.set("k2", "v2")
    assert cache.get("k1") == "v1"
    cache.set("k3", "v3")
    assert cache.get("k2") is None
    assert cache.get("k1") == "v1"
    assert cache.get("k3") == "v3"
    assert isinstance(RELATE_SEMAPHORE, asyncio.Semaphore)

    with TestClient(app) as client:
        demo = client.post("/api/auth/demo", params={"display_name": "Cache Tester"})
        assert demo.status_code == 200
        headers = {"Authorization": f"Bearer {demo.json()['token']}"}

        GRAPH_TTL_CACHE.clear()
        r1 = client.get("/api/training/drills?format=5v5", headers=headers)
        assert r1.status_code == 200
        assert r1.headers.get("X-Cache") == "MISS"

        r2 = client.get("/api/training/drills?format=5v5", headers=headers)
        assert r2.status_code == 200
        assert r2.headers.get("X-Cache") == "HIT"
        assert r2.json() == r1.json()

        # Invalidate via POST /api/improve/weaknesses
        w_resp = client.post(
            "/api/improve/weaknesses",
            headers=headers,
            json={
                "playerId": "ply_01",
                "playerName": "Cache Player",
                "position": "CM",
                "weaknessText": "Press resistance",
                "matchedDrillId": "press-resistance",
                "matchedDrillTitle": "Press Resistance",
            },
        )
        assert w_resp.status_code == 200
        weakness_id = w_resp.json()["weakness"]["id"]

        r3 = client.get("/api/training/drills?format=5v5", headers=headers)
        assert r3.status_code == 200
        assert r3.headers.get("X-Cache") == "MISS"

        # Clean up synthetic weakness record
        client.delete(f"/api/improve/weaknesses/{weakness_id}", headers=headers)


def test_gzip_compression_and_cache_control_headers():
    with TestClient(app) as client:
        # 1. Health & readiness endpoints must return Cache-Control: no-store
        for probe in ("/healthz", "/readyz", "/health", "/api/health"):
            res = client.get(probe)
            assert res.status_code == 200
            assert res.headers.get("cache-control") == "no-store", f"{probe} missing no-store"

        # 2. Deterministic/read-only metadata endpoints must return public SWR cache headers
        for meta_path in ("/api/struggles/taxonomy", "/api/teams/regions", "/api/simulate/ml-models"):
            GRAPH_TTL_CACHE.clear()
            r_miss = client.get(meta_path)
            assert r_miss.status_code == 200
            assert r_miss.headers.get("cache-control") == "public, max-age=3600, stale-while-revalidate=86400"
            r_hit = client.get(meta_path)
            assert r_hit.status_code == 200
            assert r_hit.headers.get("cache-control") == "public, max-age=3600, stale-while-revalidate=86400"

        # 3. Mutating endpoints must return Cache-Control: no-store and GZip compress large payloads (>=500B)
        sim = client.post(
            "/api/simulate",
            json={"mode": "open_play", "style": "tiki_taka", "opponentShape": "4_4_2"},
            headers={"Accept-Encoding": "gzip"},
        )
        assert sim.status_code == 200
        assert sim.headers.get("cache-control") == "no-store"
        assert sim.headers.get("content-encoding") == "gzip"
        assert sim.json()["status"] == "ok"


def test_access_store_indexes_exist(tmp_path):
    from app.services.access import AccessStore

    store = AccessStore(db_path=str(tmp_path / "idx_test.db"))
    with store.get_connection() as conn:
        indexes = {
            r["name"]
            for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'index'").fetchall()
        }
    expected = {
        "idx_teams_code_hash",
        "idx_teams_recovery_hash",
        "idx_members_team",
        "idx_members_team_player",
        "idx_members_team_role",
        "idx_sessions_member",
        "idx_sessions_expires",
        "idx_coach_query_log_created_at",
        "idx_coach_query_log_ip_created_at",
    }
    assert expected.issubset(indexes)
