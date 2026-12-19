"""Security regression tests: OpenAPI suppression, CORS lockdown, BOLA/role checks, and 429 rate limiting."""

from pathlib import Path
from typing import Dict

import pytest
from fastapi.testclient import TestClient

from app import queries
from app.main import app, create_app, get_allowed_cors_origins
from app.rate_limit import reset_rate_limiters
from app.relate_client import RelateClient, get_relate_client
from app.routes.deps import get_access_service
from app.services.access import AccessService, AccessStore
from seed.seed_graph import seed_database


@pytest.fixture()
def isolated_security_env(tmp_path: Path):
    """Provide an isolated Relate graph + SQLite access store with Team A (Owner+Player) and Team B (Owner)."""
    db_file = str(tmp_path / "sec_access.db")
    graph_file = str(tmp_path / "sec_graph.rl")

    relate_client = RelateClient(db_path=graph_file)
    seed_database(client=relate_client, db_path=graph_file)

    store = AccessStore(db_path=db_file)
    service = AccessService(store=store, relate_client=relate_client)

    team_a, _, code_a, _, token_a_owner = service.create_team(
        team_name="Alpha Security FC",
        owner_display_name="Owner Alpha",
        format_str="11v11",
    )
    _, token_a_player = service.join_team_with_code(
        code=code_a,
        display_name="Player Alpha",
        ip_address="127.0.0.1",
        new_player_data={"name": "Player Alpha", "number": 14, "position": "CM"},
    )
    team_b, _, _, _, token_b_owner = service.create_team(
        team_name="Bravo Security FC",
        owner_display_name="Owner Bravo",
        format_str="11v11",
    )

    # Add two players and a fragment on Team A so BOLA/ownership tests hit real objects
    p_a1 = service.add_player_to_roster(
        actor_role=service.verify_session(token_a_owner).role,
        team_id=team_a.id,
        name="Alpha Striker",
        number=9,
        position="ST",
    )
    frag_a_id = "frag_sec_alpha_1"
    relate_client.execute(
        queries.MERGE_ACTION_FRAGMENT,
        {
            "id": frag_a_id,
            "teamId": team_a.id,
            "task": "Drop into pocket",
            "kind": "player",
            "status": "todo",
            "feedback": "",
            "updatedAt": "2026-12-01T00:00:00Z",
        },
    )
    relate_client.execute(
        queries.MERGE_FRAGMENT_EDGES,
        {
            "adjustmentId": "adj_drop_dm",
            "fragmentId": frag_a_id,
            "playerId": p_a1["id"],
        },
    )

    app.dependency_overrides[get_access_service] = lambda: service
    app.dependency_overrides[get_relate_client] = lambda: relate_client
    try:
        with TestClient(app) as client:
            yield {
                "client": client,
                "team_a_id": team_a.id,
                "team_b_id": team_b.id,
                "player_a_id": p_a1["id"],
                "frag_a_id": frag_a_id,
                "headers_a_owner": {"Authorization": f"Bearer {token_a_owner}"},
                "headers_a_player": {"Authorization": f"Bearer {token_a_player}"},
                "headers_b_owner": {"Authorization": f"Bearer {token_b_owner}"},
            }
    finally:
        app.dependency_overrides.clear()
        relate_client.close()


# --- 1. Production OpenAPI / Swagger Suppression ---


def test_docs_enabled_in_dev_and_suppressed_in_production(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    monkeypatch.delenv("RENDER", raising=False)
    dev_app = create_app()
    with TestClient(dev_app) as dev_client:
        assert dev_client.get("/docs").status_code == 200
        assert dev_client.get("/redoc").status_code == 200
        assert dev_client.get("/openapi.json").status_code == 200

    for env_key, env_val in [("ENVIRONMENT", "production"), ("RENDER", "true")]:
        monkeypatch.delenv("ENVIRONMENT", raising=False)
        monkeypatch.delenv("RENDER", raising=False)
        monkeypatch.setenv(env_key, env_val)
        prod_app = create_app()
        with TestClient(prod_app) as prod_client:
            assert prod_client.get("/docs").status_code == 404
            assert prod_client.get("/redoc").status_code == 404
            assert prod_client.get("/openapi.json").status_code == 404


# --- 2. CORS Lockdown ---


def test_cors_rejects_wildcard_and_untrusted_origins(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("CORS_ORIGINS", "*")
    origins = get_allowed_cors_origins()
    assert "*" not in origins
    assert "http://localhost:3000" in origins
    assert "https://mesh-mat.vercel.app" in origins

    cors_app = create_app()
    with TestClient(cors_app) as client:
        # Untrusted origin must not be reflected or granted wildcard with credentials
        bad_preflight = client.options(
            "/healthz",
            headers={
                "Origin": "https://evil.example.com",
                "Access-Control-Request-Method": "GET",
            },
        )
        assert "access-control-allow-origin" not in bad_preflight.headers

        # Trusted production origin is explicitly allowed with credentials
        good_preflight = client.options(
            "/healthz",
            headers={
                "Origin": "https://mesh-mat.vercel.app",
                "Access-Control-Request-Method": "GET",
            },
        )
        assert good_preflight.status_code == 200
        assert good_preflight.headers.get("access-control-allow-origin") == "https://mesh-mat.vercel.app"
        assert good_preflight.headers.get("access-control-allow-credentials") == "true"


# --- 3. BOLA & Authorization Tests (401 / 403) ---


def test_unauthenticated_requests_rejected_401(isolated_security_env: Dict):
    client: TestClient = isolated_security_env["client"]
    team_a = isolated_security_env["team_a_id"]
    client.cookies.clear()

    assert client.get("/api/squad/roster").status_code == 401
    assert client.get("/api/fragments").status_code == 401
    assert client.post("/api/teams/region", json={"region": "Spain", "team_id": team_a}).status_code == 401
    assert client.post(f"/api/teams/{team_a}/chat", json={"senderName": "X", "text": "Hi"}).status_code == 401
    assert client.post(f"/api/teams/{team_a}/simulate", json={"mode": "open_play"}).status_code == 401
    assert client.post(f"/api/teams/{team_a}/simulate/step", json={}).status_code == 401
    assert client.post("/api/training/sessions/plan", json={"title": "Test", "targetDate": "Mon", "theme": "Press"}).status_code == 401


def test_cross_team_bola_blocked_with_403(isolated_security_env: Dict):
    client: TestClient = isolated_security_env["client"]
    team_a = isolated_security_env["team_a_id"]
    player_a = isolated_security_env["player_a_id"]
    frag_a = isolated_security_env["frag_a_id"]
    headers_a = isolated_security_env["headers_a_owner"]
    headers_b = isolated_security_env["headers_b_owner"]

    # Create a training plan on Team A first
    plan_res = client.post(
        "/api/training/sessions/plan",
        headers=headers_a,
        json={"title": "Alpha Tactical Plan", "targetDate": "Friday", "theme": "Build-up"},
    )
    assert plan_res.status_code == 200
    plan_id = plan_res.json()["plan"]["id"]

    # Team B attempting to mutate or access Team A resources must get 403
    assert client.put(
        f"/api/teams/{team_a}/squad",
        headers=headers_b,
        json={"formation": "4-3-3", "slotAssignments": []},
    ).status_code == 403

    assert client.post(
        f"/api/teams/{team_a}/players",
        headers=headers_b,
        json={"name": "Intruder", "number": 88, "position": "CM"},
    ).status_code == 403

    assert client.patch(
        f"/api/teams/{team_a}/players/{player_a}",
        headers=headers_b,
        json={"name": "Hacked"},
    ).status_code == 403

    assert client.delete(
        f"/api/teams/{team_a}/players/{player_a}",
        headers=headers_b,
    ).status_code == 403

    assert client.post(
        f"/api/teams/{team_a}/chat",
        headers=headers_b,
        json={"senderName": "Bravo", "senderRole": "owner", "text": "Cross-team spoof"},
    ).status_code == 403

    assert client.post(
        f"/api/teams/{team_a}/weekly-logs",
        headers=headers_b,
        json={"authorName": "Bravo", "weekLabel": "W1", "focusArea": "Press"},
    ).status_code == 403

    assert client.put(
        f"/api/teams/{team_a}/availability/{player_a}",
        headers=headers_b,
        json={"status": "out"},
    ).status_code == 403

    assert client.post(
        "/api/teams/region",
        headers=headers_b,
        json={"region": "Spain", "team_id": team_a},
    ).status_code == 403

    assert client.post(
        f"/api/teams/{team_a}/simulate",
        headers=headers_b,
        json={"mode": "open_play"},
    ).status_code == 403

    assert client.post(
        f"/api/teams/{team_a}/simulate/step",
        headers=headers_b,
        json={},
    ).status_code == 403

    assert client.post(
        f"/api/teams/{team_a}/simulate/calibrate",
        headers=headers_b,
    ).status_code == 403

    assert client.patch(
        f"/api/fragments/{frag_a}",
        headers=headers_b,
        json={"status": "done"},
    ).status_code == 403

    # Team B querying adjustment fragments must NOT see Team A's fragment
    adj_frags_b = client.get("/api/fragments/by-adjustment/adj_drop_dm", headers=headers_b)
    assert adj_frags_b.status_code == 200
    assert all(f["id"] != frag_a for f in adj_frags_b.json()["fragments"])

    # Team B attempting to complete Team A's training session must get 403
    assert client.post(
        f"/api/training/sessions/{plan_id}/complete",
        headers=headers_b,
    ).status_code == 403


def test_player_role_cannot_perform_coach_mutations(isolated_security_env: Dict):
    client: TestClient = isolated_security_env["client"]
    team_a = isolated_security_env["team_a_id"]
    player_a = isolated_security_env["player_a_id"]
    frag_a = isolated_security_env["frag_a_id"]
    headers_player = isolated_security_env["headers_a_player"]

    # Player cannot edit another player's profile or elevate leadershipRole
    assert client.patch(
        f"/api/squad/players/{player_a}",
        headers=headers_player,
        json={"leadershipRole": "captain"},
    ).status_code == 403

    # Player cannot plan/log training sessions or update team region
    assert client.post(
        "/api/training/sessions/plan",
        headers=headers_player,
        json={"title": "Unauthorized Plan", "targetDate": "Mon", "theme": "Press"},
    ).status_code == 403

    assert client.post(
        "/api/training/sessions/log",
        headers=headers_player,
        json={"title": "Unauthorized Log", "theme": "Press"},
    ).status_code == 403

    assert client.post(
        "/api/teams/region",
        headers=headers_player,
        json={"region": "Brazil", "team_id": team_a},
    ).status_code == 403

    # Player cannot update a fragment assigned to another player
    assert client.patch(
        f"/api/fragments/{frag_a}",
        headers=headers_player,
        json={"status": "done"},
    ).status_code == 403


# --- 4. Rate Limiting (429 + Retry-After) ---


def test_auth_endpoints_rate_limited_with_429_and_retry_after():
    reset_rate_limiters()
    ip_headers = {"X-Forwarded-For": "198.51.100.10"}
    other_ip_headers = {"X-Forwarded-For": "198.51.100.11"}

    with TestClient(app) as client:
        for _ in range(10):
            resp = client.post(
                "/api/auth/recover",
                json={"recovery_key": "RCV-INVALID-KEY-0000"},
                headers=ip_headers,
            )
            assert resp.status_code == 404

        blocked = client.post(
            "/api/auth/recover",
            json={"recovery_key": "RCV-INVALID-KEY-0000"},
            headers=ip_headers,
        )
        assert blocked.status_code == 429
        assert "retry-after" in blocked.headers
        assert int(blocked.headers["retry-after"]) >= 1

        # Independent IP is not blocked
        other_resp = client.post(
            "/api/auth/recover",
            json={"recovery_key": "RCV-INVALID-KEY-0000"},
            headers=other_ip_headers,
        )
        assert other_resp.status_code == 404


def test_simulate_endpoint_rate_limited_with_429_and_retry_after():
    reset_rate_limiters()
    ip_headers = {"X-Forwarded-For": "198.51.100.20"}
    other_ip_headers = {"X-Forwarded-For": "198.51.100.21"}
    payload = {
        "mode": "open_play",
        "style": "tiki_taka",
        "opponentShape": "4_4_2",
    }

    with TestClient(app) as client:
        for _ in range(30):
            resp = client.post("/api/simulate", json=payload, headers=ip_headers)
            assert resp.status_code == 200

        blocked = client.post("/api/simulate", json=payload, headers=ip_headers)
        assert blocked.status_code == 429
        assert "retry-after" in blocked.headers
        assert int(blocked.headers["retry-after"]) >= 1

        # Different IP still succeeds
        other_resp = client.post("/api/simulate", json=payload, headers=other_ip_headers)
        assert other_resp.status_code == 200
