import asyncio
from fastapi.testclient import TestClient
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
        assert rz_data["db_mode"] in ("local_sqlite", "turso")
        assert rz_data["graph"]["connected"] is True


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
