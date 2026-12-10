"""MeshMat Player Improvement & Logged Weaknesses API Routes

Persists logged player weaknesses in Relate graph:
(Player)-[:EXHIBITS]->(Symptom)-[:IMPROVED_BY]->(Drill)
plus Team-scoped PlayerWeakness records.
"""

from datetime import datetime, timezone
import secrets
from typing import Any, Dict, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app import queries
from app.relate_client import RelateClient, get_relate_client
from app.routes.deps import get_current_session
from app.schema import SessionData

router = APIRouter(prefix="/api/improve", tags=["improve"])


class CreateWeaknessRequest(BaseModel):
    id: Optional[str] = None
    playerId: str = Field(min_length=1, max_length=100)
    playerName: str = Field(min_length=1, max_length=100)
    position: str = Field(default="CM", max_length=20)
    weaknessText: str = Field(min_length=1, max_length=500)
    matchedDrillId: str = Field(min_length=1, max_length=100)
    matchedDrillTitle: str = Field(min_length=1, max_length=200)
    timestamp: Optional[str] = None
    status: Literal["open", "resolved"] = "open"


class UpdateWeaknessStatusRequest(BaseModel):
    status: Literal["open", "resolved"]


@router.get("/weaknesses")
def list_team_weaknesses(
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    rows = relate_client.execute(queries.GET_TEAM_WEAKNESSES, {"teamId": session.team_id})
    return {
        "status": "ok",
        "teamId": session.team_id,
        "weaknesses": rows,
        "total": len(rows),
    }


@router.post("/weaknesses")
def log_player_weakness(
    payload: CreateWeaknessRequest,
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    team_id = session.team_id
    weakness_id = payload.id or f"wk_{secrets.token_hex(4)}"
    ts = payload.timestamp or datetime.now(timezone.utc).isoformat()

    relate_client.execute(
        queries.MERGE_PLAYER_WEAKNESS,
        {
            "id": weakness_id,
            "teamId": team_id,
            "playerId": payload.playerId,
            "playerName": payload.playerName,
            "position": payload.position,
            "weaknessText": payload.weaknessText,
            "matchedDrillId": payload.matchedDrillId,
            "matchedDrillTitle": payload.matchedDrillTitle,
            "timestamp": ts,
            "status": payload.status,
        },
    )

    symptom_id = f"symptom_{payload.matchedDrillId}"
    relate_client.execute(
        queries.MERGE_SYMPTOM,
        {
            "id": symptom_id,
            "name": payload.weaknessText[:80],
            "category": "Individual",
        },
    )
    relate_client.execute(
        queries.MERGE_DRILL,
        {
            "id": payload.matchedDrillId,
            "title": payload.matchedDrillTitle,
            "setup": "Individual improvement prescription",
            "coachingPoints": [],
            "durationMinutes": 15,
        },
    )
    relate_client.execute(
        queries.LINK_PLAYER_WEAKNESS_GRAPH,
        {
            "playerId": payload.playerId,
            "teamId": team_id,
            "symptomId": symptom_id,
            "drillId": payload.matchedDrillId,
        },
    )

    return {
        "status": "ok",
        "weakness": {
            "id": weakness_id,
            "playerId": payload.playerId,
            "playerName": payload.playerName,
            "position": payload.position,
            "weaknessText": payload.weaknessText,
            "matchedDrillId": payload.matchedDrillId,
            "matchedDrillTitle": payload.matchedDrillTitle,
            "timestamp": ts,
            "status": payload.status,
        },
    }


@router.patch("/weaknesses/{weakness_id}")
def update_weakness_status(
    weakness_id: str,
    payload: UpdateWeaknessStatusRequest,
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    rows = relate_client.execute(
        queries.UPDATE_WEAKNESS_STATUS,
        {"id": weakness_id, "teamId": session.team_id, "status": payload.status},
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Weakness not found")
    return {"status": "ok", "id": weakness_id, "newStatus": payload.status}


@router.delete("/weaknesses/{weakness_id}")
def delete_weakness(
    weakness_id: str,
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    relate_client.execute(
        queries.DELETE_WEAKNESS,
        {"id": weakness_id, "teamId": session.team_id},
    )
    return {"status": "ok", "id": weakness_id}
