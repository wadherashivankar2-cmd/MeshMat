"""Tests for player insertion parameter building, defaults, round-trip, roster limit, and validation."""

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.relate_client import RelateClient, get_relate_client
from app.routes.deps import get_access_service
from app.services.access import AccessService, AccessStore
from seed.seed_graph import seed_database


@pytest.fixture
def player_insert_env(tmp_path):
    """Isolated tmp_path Relate graph + SQLite access store with TestClient."""
    graph_path = str(tmp_path / "test_player_insert.rl")
    access_path = str(tmp_path / "test_access.db")

    RelateClient.reset_instance()
    relate_client = RelateClient.get_instance(db_path=graph_path)
    seed_database(client=relate_client, db_path=graph_path)

    store = AccessStore(db_path=access_path)
    access_service = AccessService(store=store, relate_client=relate_client)

    app.dependency_overrides[get_access_service] = lambda: access_service
    app.dependency_overrides[get_relate_client] = lambda: relate_client

    with TestClient(app) as client:
        team_resp = client.post(
            "/api/auth/create-team",
            json={
                "team_name": "Insert Test FC",
                "owner_display_name": "Owner One",
                "format_str": "11v11",
            },
        )
        assert team_resp.status_code == 200
        token = team_resp.json()["token"]
        headers = {"Authorization": f"Bearer {token}"}
        yield client, headers

    app.dependency_overrides.clear()
    RelateClient.reset_instance()


def test_add_player_minimal_only_name_and_position(player_insert_env):
    """Adding a player with only name and position succeeds with safe defaults."""
    client, headers = player_insert_env

    resp = client.post(
        "/api/squad/players",
        headers=headers,
        json={"name": "Minimal Mid", "position": "CM"},
    )
    assert resp.status_code == 200
    player = resp.json()["player"]
    assert player["name"] == "Minimal Mid"
    assert player["position"] == "CM"
    assert player["number"] == 99
    assert player["status"] == "starter"
    assert player["playing"] is True
    assert player["preferredFoot"] == "Right"
    assert player["canAlsoPlay"] == []
    assert player["strengths"] == []
    assert player["weaknesses"] == []
    assert player["leadershipRole"] == "none"
    assert player["pitchX"] is None
    assert player["pitchY"] is None
    assert player["slotId"] is None
    assert player["slotLabel"] is None


def test_add_player_all_fields_round_trip(player_insert_env):
    """Adding a player with all fields round-trips cleanly through GET endpoints."""
    client, headers = player_insert_env

    payload = {
        "name": "Full Back Hero",
        "number": 24,
        "position": "RB",
        "status": "bench",
        "playing": False,
        "preferredFoot": "Left",
        "canAlsoPlay": ["CB", "RWB"],
        "avatarUrl": "/images/full-back-hero.jpg",
        "strengths": ["Pace", "Crossing"],
        "weaknesses": ["Aerial Duels"],
        "leadershipRole": "vice_captain",
        "significantFactor": "Overlapping Runner",
        "pitchX": 30.5,
        "pitchY": 80.25,
        "slotId": "slot_rb_alt",
        "slotLabel": "RWB",
    }
    add_resp = client.post("/api/squad/players", headers=headers, json=payload)
    assert add_resp.status_code == 200
    created = add_resp.json()["player"]
    pid = created["id"]

    roster_resp = client.get("/api/squad/roster", headers=headers)
    assert roster_resp.status_code == 200
    fetched = next(p for p in roster_resp.json()["roster"] if p["id"] == pid)

    for key, expected in payload.items():
        assert fetched[key] == expected, f"Mismatch for {key}: {fetched[key]} != {expected}"


def test_fill_roster_to_limit_and_pattern_endpoints_respond(player_insert_env):
    """Filling roster to 40 players succeeds, blocks 41st, and pattern endpoints still respond."""
    client, headers = player_insert_env

    for i in range(1, 41):
        resp = client.post(
            "/api/squad/players",
            headers=headers,
            json={"name": f"Squad Player {i}", "number": i, "position": "CM"},
        )
        assert resp.status_code == 200, f"Failed at player {i}: {resp.text}"

    over_resp = client.post(
        "/api/squad/players",
        headers=headers,
        json={"name": "Squad Player 41", "number": 41, "position": "GK"},
    )
    assert over_resp.status_code == 400

    pat_resp = client.get("/api/intelligence/patterns", headers=headers)
    assert pat_resp.status_code == 200
    assert "status" in pat_resp.json()


@pytest.mark.parametrize(
    "bad_payload",
    [
        {"position": "CM"},
        {"name": "No Position"},
        {},
    ],
)
def test_missing_required_field_returns_422_never_500(player_insert_env, bad_payload):
    """Missing required fields must return HTTP 422 validation error, never 500."""
    client, headers = player_insert_env

    resp = client.post("/api/squad/players", headers=headers, json=bad_payload)
    assert resp.status_code == 422
