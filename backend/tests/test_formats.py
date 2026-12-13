"""Tests for shared multi-format registry and format-aware API endpoints."""

from fastapi.testclient import TestClient

from app.formats import FORMAT_REGISTRY, VALID_MATCH_FORMATS, get_format_config, normalize_match_format
from app.main import app


def test_format_registry_consistency():
    assert VALID_MATCH_FORMATS == ("5v5", "7v7", "9v9", "11v11")
    assert FORMAT_REGISTRY["5v5"].playerCount == 5
    assert FORMAT_REGISTRY["5v5"].pitchWidthM == 25
    assert FORMAT_REGISTRY["5v5"].pitchLengthM == 40
    assert FORMAT_REGISTRY["5v5"].tokenScale == 1.55
    assert FORMAT_REGISTRY["5v5"].maxEffectiveShotM == 16
    assert FORMAT_REGISTRY["5v5"].gkBackPassOutlet is True

    assert FORMAT_REGISTRY["7v7"].playerCount == 7
    assert FORMAT_REGISTRY["7v7"].pitchWidthM == 40
    assert FORMAT_REGISTRY["7v7"].pitchLengthM == 60
    assert FORMAT_REGISTRY["7v7"].tokenScale == 1.30
    assert FORMAT_REGISTRY["7v7"].maxEffectiveShotM == 22

    assert FORMAT_REGISTRY["9v9"].playerCount == 9
    assert FORMAT_REGISTRY["9v9"].pitchWidthM == 55
    assert FORMAT_REGISTRY["9v9"].pitchLengthM == 75
    assert FORMAT_REGISTRY["9v9"].tokenScale == 1.15
    assert FORMAT_REGISTRY["9v9"].maxEffectiveShotM == 26

    assert FORMAT_REGISTRY["11v11"].playerCount == 11
    assert FORMAT_REGISTRY["11v11"].pitchWidthM == 68
    assert FORMAT_REGISTRY["11v11"].pitchLengthM == 105
    assert FORMAT_REGISTRY["11v11"].tokenScale == 1.0

    for fmt in VALID_MATCH_FORMATS:
        cfg = get_format_config(fmt)
        assert len(cfg.formations) == 3
        for formation in cfg.formations:
            assert len(formation.slots) == cfg.playerCount

    assert normalize_match_format("invalid") == "11v11"


def test_create_team_with_format_and_drills_filter():
    with TestClient(app) as client:
        res = client.post(
            "/api/auth/create-team",
            json={
                "team_name": "Futsal Five",
                "owner_display_name": "Coach Alex",
                "format_str": "5v5",
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["team"]["format"] == "5v5"
        token = data["token"]

        drills_res = client.get(
            "/api/training/drills?format=5v5",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert drills_res.status_code == 200
        drills_data = drills_res.json()
        assert drills_data["total"] >= 1
        assert all("5v5" in (d.get("formats") or []) for d in drills_data["drills"])
