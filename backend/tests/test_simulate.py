import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.ml_trainer import TacticalMLTrainer, build_multimodal_player_embedding
from app.tactical_ml import _SIMULATION_CACHE


def test_post_simulate_team_demo_returns_200():
    _SIMULATION_CACHE.clear()
    payload = {
        "mode": "open_play",
        "style": "tiki_taka",
        "opponentShape": "4_4_2",
        "setPieceZone": "midfield",
        "setPieceType": "direct",
    }
    with TestClient(app) as client:
        resp = client.post("/api/simulate", json=payload)
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["status"] == "ok"
        assert data["teamId"] == "team_demo"
        assert isinstance(data.get("formationFitAnalysis"), list)
        assert len(data["formationFitAnalysis"]) > 0


def test_ml_trainer_guards_nullable_coordinates_without_masking_invalid_values():
    nullable_player = {
        "id": "ply_null",
        "name": "Null Coords",
        "position": "CM",
        "pitchX": None,
        "pitchY": None,
        "x": None,
        "y": None,
    }
    emb = build_multimodal_player_embedding(
        nullable_player,
        graph_context={"pagerank": None, "betweenness": None},
        pitch_coords={"x": None, "y": None},
    )
    assert emb.shape == (32,)
    assert np.all(np.isfinite(emb))

    trainer = TacticalMLTrainer()
    recs = trainer.recommend_individual_actions(
        nullable_player,
        ball_pos={"x": None, "y": None},
    )
    assert len(recs) > 0

    with pytest.raises(ValueError):
        build_multimodal_player_embedding({"position": "CM", "pitchX": "invalid"})
