"""Tests for live matchday player_availability persistence, Turso compatibility, and cache invalidation."""

import sqlite3

import httpx
from fastapi.testclient import TestClient

from app.db import reset_db_adapter
from app.main import GRAPH_TTL_CACHE, app
from app.relate_client import RelateClient
from app.routes import deps
from app.services.access import AccessService, AccessStore
from seed.seed_graph import seed_database
from tests.test_turso_persistence import _make_mock_turso_transport


def test_availability_crud_cache_invalidation_and_isolation(tmp_path, monkeypatch):
    db_file = str(tmp_path / "avail_access.db")
    graph_file = str(tmp_path / "avail_graph.rl")
    monkeypatch.setenv("ACCESS_DB_PATH", db_file)

    relate_client = RelateClient(db_path=graph_file)
    seed_database(client=relate_client, db_path=graph_file)
    store = AccessStore(db_path=db_file)
    service = AccessService(store=store, relate_client=relate_client)

    team_a, _, code_a, _, token_a_owner = service.create_team(
        team_name="Eastside 5s",
        owner_display_name="Captain Maya",
        format_str="5v5",
    )
    _, token_a_player = service.join_team_with_code(
        code=code_a,
        display_name="Kiro",
        ip_address="127.0.0.1",
    )
    team_b, _, _, _, token_b_owner = service.create_team(
        team_name="Northside 7s",
        owner_display_name="Coach Sam",
        format_str="7v7",
    )

    orig_service = deps._access_service
    deps._access_service = service
    GRAPH_TTL_CACHE.clear()
    try:
        with TestClient(app) as client:
            # Unauthenticated -> 401
            unauth = client.get(f"/api/teams/{team_a.id}/availability")
            assert unauth.status_code == 401

            headers_a = {"Authorization": f"Bearer {token_a_owner}"}
            headers_a_player = {"Authorization": f"Bearer {token_a_player}"}
            headers_b = {"Authorization": f"Bearer {token_b_owner}"}

            # Initial GET -> MISS then HIT
            r1 = client.get(f"/api/teams/{team_a.id}/availability", headers=headers_a)
            assert r1.status_code == 200
            assert r1.headers.get("X-Cache") == "MISS"
            assert r1.json()["records"] == []

            r2 = client.get(f"/api/teams/{team_a.id}/availability", headers=headers_a)
            assert r2.status_code == 200
            assert r2.headers.get("X-Cache") == "HIT"

            # Teammate with 'player' role updates availability -> invalidates TTL cache
            put_res = client.put(
                f"/api/teams/{team_a.id}/availability/ply_07",
                headers=headers_a_player,
                json={"status": "sub"},
            )
            assert put_res.status_code == 200
            assert put_res.json()["record"]["playerId"] == "ply_07"
            assert put_res.json()["record"]["status"] == "sub"

            # Next GET by owner must MISS cache and return updated status
            r3 = client.get(f"/api/teams/{team_a.id}/availability", headers=headers_a)
            assert r3.status_code == 200
            assert r3.headers.get("X-Cache") == "MISS"
            data3 = r3.json()
            assert data3["availability"]["ply_07"]["status"] == "sub"
            assert data3["counts"]["sub"] == 1

            # Update same player to 'out' -> upserts cleanly
            put_out = client.put(
                f"/api/teams/{team_a.id}/availability/ply_07",
                headers=headers_a,
                json={"status": "out"},
            )
            assert put_out.status_code == 200
            assert put_out.json()["record"]["status"] == "out"

            r4 = client.get(f"/api/teams/{team_a.id}/availability", headers=headers_a)
            assert r4.status_code == 200
            assert r4.json()["availability"]["ply_07"]["status"] == "out"
            assert r4.json()["counts"] == {"playing": 0, "sub": 0, "out": 1}

            # Invalid status rejected with 422
            bad = client.put(
                f"/api/teams/{team_a.id}/availability/ply_07",
                headers=headers_a,
                json={"status": "injured"},
            )
            assert bad.status_code == 422

            # Cross-team isolation: Team B calling Team A's path still scopes strictly to Team B
            r_b = client.get(f"/api/teams/{team_a.id}/availability", headers=headers_b)
            assert r_b.status_code == 200
            assert r_b.json()["teamId"] == team_b.id
            assert r_b.json()["records"] == []
    finally:
        GRAPH_TTL_CACHE.clear()
        deps._access_service = orig_service


def test_availability_persists_with_turso_transport(monkeypatch):
    remote_sqlite = sqlite3.connect(":memory:", check_same_thread=False)
    transport = _make_mock_turso_transport(remote_sqlite)
    mock_http = httpx.Client(
        base_url="https://meshmat-test.turso.io",
        headers={"Authorization": "Bearer test-turso-token"},
        transport=transport,
    )

    monkeypatch.setenv("TURSO_DATABASE_URL", "libsql://meshmat-test.turso.io")
    monkeypatch.setenv("TURSO_AUTH_TOKEN", "test-turso-token")
    monkeypatch.setattr("app.db.adapters._get_turso_http_client", lambda _u, _t: mock_http)
    reset_db_adapter()

    orig_service = deps._access_service
    try:
        store = AccessStore()
        assert store.db_mode == "turso"
        service = AccessService(store=store)
        deps._access_service = service
        team_info, _, _, _, token = service.create_team("Turso FC", "Coach Turso", "5v5")

        GRAPH_TTL_CACHE.clear()
        with TestClient(app) as client:
            headers = {"Authorization": f"Bearer {token}"}
            put_res = client.put(
                f"/api/teams/{team_info.id}/availability/ply_01",
                headers=headers,
                json={"status": "playing"},
            )
            assert put_res.status_code == 200

            get_res = client.get(f"/api/teams/{team_info.id}/availability", headers=headers)
            assert get_res.status_code == 200
            assert get_res.json()["availability"]["ply_01"]["status"] == "playing"
    finally:
        GRAPH_TTL_CACHE.clear()
        deps._access_service = orig_service
        reset_db_adapter()
        mock_http.close()
        remote_sqlite.close()
