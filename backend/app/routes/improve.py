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
from app.routes.deps import get_access_service, get_current_session
from app.schema import SessionData
from app.services.access import AccessService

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
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    by_id: Dict[str, Dict[str, Any]] = {}
    with access_service.store.get_connection() as conn:
        sql_rows = conn.execute(
            """
            SELECT id, player_id, player_name, position, weakness_text,
                   matched_drill_id, matched_drill_title, timestamp, status
            FROM player_weaknesses
            WHERE team_id = ?
            ORDER BY timestamp DESC
            """,
            (session.team_id,),
        ).fetchall()
        for r in sql_rows:
            by_id[r["id"]] = {
                "id": r["id"],
                "playerId": r["player_id"],
                "playerName": r["player_name"],
                "position": r["position"],
                "weaknessText": r["weakness_text"],
                "matchedDrillId": r["matched_drill_id"],
                "matchedDrillTitle": r["matched_drill_title"],
                "timestamp": r["timestamp"],
                "status": r["status"],
            }

    try:
        graph_rows = relate_client.execute(queries.GET_TEAM_WEAKNESSES, {"teamId": session.team_id})
        for gr in graph_rows:
            gid = gr.get("id")
            if gid and gid not in by_id:
                by_id[gid] = gr
    except Exception:
        pass

    weaknesses = sorted(by_id.values(), key=lambda w: str(w.get("timestamp") or ""), reverse=True)
    return {
        "status": "ok",
        "teamId": session.team_id,
        "weaknesses": weaknesses,
        "total": len(weaknesses),
    }


@router.post("/weaknesses")
def log_player_weakness(
    payload: CreateWeaknessRequest,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    team_id = session.team_id
    weakness_id = payload.id or f"wk_{secrets.token_hex(4)}"
    ts = payload.timestamp or datetime.now(timezone.utc).isoformat()

    with access_service.store.get_connection() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO player_weaknesses (
                id, team_id, player_id, player_name, position, weakness_text,
                matched_drill_id, matched_drill_title, timestamp, status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                weakness_id,
                team_id,
                payload.playerId,
                payload.playerName,
                payload.position,
                payload.weaknessText,
                payload.matchedDrillId,
                payload.matchedDrillTitle,
                ts,
                payload.status,
            ),
        )

    try:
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
    except Exception:
        pass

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
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    updated_sql = False
    with access_service.store.get_connection() as conn:
        cur = conn.execute(
            "UPDATE player_weaknesses SET status = ? WHERE id = ? AND team_id = ?",
            (payload.status, weakness_id, session.team_id),
        )
        updated_sql = cur.rowcount > 0

    graph_rows = []
    try:
        graph_rows = relate_client.execute(
            queries.UPDATE_WEAKNESS_STATUS,
            {"id": weakness_id, "teamId": session.team_id, "status": payload.status},
        )
    except Exception:
        pass

    if not updated_sql and not graph_rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Weakness not found")
    return {"status": "ok", "id": weakness_id, "newStatus": payload.status}


@router.delete("/weaknesses/{weakness_id}")
def delete_weakness(
    weakness_id: str,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    with access_service.store.get_connection() as conn:
        conn.execute(
            "DELETE FROM player_weaknesses WHERE id = ? AND team_id = ?",
            (weakness_id, session.team_id),
        )
    try:
        relate_client.execute(
            queries.DELETE_WEAKNESS,
            {"id": weakness_id, "teamId": session.team_id},
        )
    except Exception:
        pass
    return {"status": "ok", "id": weakness_id}
