"""MeshMat Squad & Roster API Routes

Per BLUEPRINT.md Section 4 & 4A:
- Roster cards for up to 40 players (number, position, squadStatus, playing).
- Leaders (Owner, Coach, Captain, Vice-captain) can add players.
- Owner, Coach, Captain can remove players.
- Attaches claimed member roles and report counts.
"""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app import queries
from app.relate_client import RelateClient, get_relate_client
from app.routes.deps import get_access_service, get_current_session
from app.schema import PlayerRole, PlayerStatus, SessionData
from app.services.access import (
    AccessService,
    PermissionDeniedError,
    RosterLimitExceededError,
)


router = APIRouter(prefix="/api/squad", tags=["squad"])


# --- Request Payloads ---

class AddPlayerRequest(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    number: int = Field(ge=1, le=99)
    position: str = Field(min_length=1, max_length=10)
    status: PlayerStatus = Field(default=PlayerStatus.STARTER)
    playing: bool = Field(default=True)
    preferredFoot: Optional[str] = Field(default="Right")
    canAlsoPlay: Optional[List[str]] = Field(default_factory=list)


class UpdatePlayerRequest(BaseModel):
    name: Optional[str] = Field(default=None, max_length=50)
    number: Optional[int] = Field(default=None, ge=1, le=99)
    position: Optional[str] = Field(default=None, max_length=10)
    status: Optional[PlayerStatus] = None
    playing: Optional[bool] = None
    preferredFoot: Optional[str] = None
    canAlsoPlay: Optional[List[str]] = None


# --- Endpoints ---

@router.get("/roster")
def get_team_roster(
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """
    Retrieves the squad roster for the session's team.
    Enriches graph Player nodes with member claims, roles, and report counts.
    """
    team_id = session.team_id

    # 1. Query Player nodes from Relate graph
    roster_rows = relate_client.execute(queries.GET_TEAM_ROSTER, {"teamId": team_id})

    # 2. Query member claims and roles from SQLite
    with access_service.store.get_connection() as conn:
        members_rows = conn.execute(
            "SELECT id, display_name, role, player_id FROM members WHERE team_id = ?",
            (team_id,)
        ).fetchall()

    members_by_player_id = {
        m["player_id"]: {"memberId": m["id"], "memberName": m["display_name"], "role": m["role"]}
        for m in members_rows
        if m["player_id"]
    }

    # 3. Assemble enriched roster
    players = []
    for r in roster_rows:
        pid = r["id"]
        member_info = members_by_player_id.get(pid, {})

        # Count player reports
        rep_count_rows = relate_client.execute(
            queries.COUNT_PLAYER_REPORTS,
            {"playerId": pid, "teamId": team_id}
        )
        report_count = rep_count_rows[0]["report_count"] if rep_count_rows else 0

        players.append({
            "id": pid,
            "name": r["name"],
            "number": r["number"],
            "position": r["position"],
            "status": r.get("status", "starter"),
            "playing": r.get("playing", True),
            "preferredFoot": r.get("preferredFoot"),
            "canAlsoPlay": r.get("canAlsoPlay") or [],
            "memberId": member_info.get("memberId"),
            "memberName": member_info.get("memberName"),
            "role": member_info.get("role"),
            "reportCount": report_count,
        })

    return {
        "status": "ok",
        "teamId": team_id,
        "roster": players,
        "totalCount": len(players),
    }


@router.get("/players/{player_id}")
def get_player_details(
    player_id: str,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """Retrieves single player details scoped by the session's teamId."""
    team_id = session.team_id

    rows = relate_client.execute(queries.GET_PLAYER_BY_ID, {"id": player_id, "teamId": team_id})
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Player not found in team roster.")

    player = rows[0]

    # SQLite member claim lookup
    with access_service.store.get_connection() as conn:
        member = conn.execute(
            "SELECT id, display_name, role FROM members WHERE team_id = ? AND player_id = ?",
            (team_id, player_id)
        ).fetchone()

    rep_rows = relate_client.execute(queries.COUNT_PLAYER_REPORTS, {"playerId": player_id, "teamId": team_id})
    report_count = rep_rows[0]["report_count"] if rep_rows else 0

    return {
        "status": "ok",
        "player": {
            **player,
            "memberId": member["id"] if member else None,
            "memberName": member["display_name"] if member else None,
            "role": member["role"] if member else None,
            "reportCount": report_count,
        }
    }


@router.post("/players")
@router.post("/add")
def add_player(
    payload: AddPlayerRequest,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
):
    """
    Adds a new player to the squad roster (up to 40 players).
    Requires Owner, Coach, Captain, or Vice-captain role.
    On demo team, permits role to create player for evaluation.
    """
    actor_role = session.role
    if session.is_demo and not access_service.can_add_players(actor_role):
        actor_role = PlayerRole.COACH

    try:
        new_player = access_service.add_player_to_roster(
            actor_role=actor_role,
            team_id=session.team_id,
            name=payload.name,
            number=payload.number,
            position=payload.position,
            status=payload.status.value,
            playing=payload.playing,
        )
        if "reportCount" not in new_player:
            new_player["reportCount"] = 0

        return {
            "status": "ok",
            "player": new_player,
            "message": "Player added to squad roster.",
        }
    except PermissionDeniedError as e:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(e))
    except RosterLimitExceededError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.patch("/players/{player_id}")
@router.put("/players/{player_id}")
def update_player(
    player_id: str,
    payload: UpdatePlayerRequest,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """
    Updates player tactical attributes (name, number, position, preferredFoot, canAlsoPlay).
    """
    team_id = session.team_id
    rows = relate_client.execute(queries.GET_PLAYER_BY_ID, {"id": player_id, "teamId": team_id})
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Player not found in team roster.")

    update_cypher = """
    MATCH (p:Player {id: $id, teamId: $teamId})
    SET p.name = coalesce($name, p.name),
        p.number = coalesce($number, p.number),
        p.position = coalesce($position, p.position),
        p.status = coalesce($status, p.status),
        p.playing = coalesce($playing, p.playing),
        p.preferredFoot = coalesce($preferredFoot, p.preferredFoot),
        p.canAlsoPlay = coalesce($canAlsoPlay, p.canAlsoPlay)
    RETURN p.id AS id, p.name AS name, p.number AS number, p.position AS position,
           p.status AS status, p.playing AS playing, p.preferredFoot AS preferredFoot, p.canAlsoPlay AS canAlsoPlay
    """
    updated_rows = relate_client.execute(update_cypher, {
        "id": player_id,
        "teamId": team_id,
        "name": payload.name,
        "number": payload.number,
        "position": payload.position,
        "status": payload.status.value if payload.status else None,
        "playing": payload.playing,
        "preferredFoot": payload.preferredFoot,
        "canAlsoPlay": payload.canAlsoPlay,
    })
    player_data = updated_rows[0] if updated_rows else {
        "id": player_id,
        "name": payload.name,
        "number": payload.number,
        "position": payload.position,
    }
    return {
        "status": "ok",
        "player": player_data,
        "message": "Player updated successfully.",
    }


@router.delete("/players/{player_id}")
@router.delete("/{player_id}")
def remove_player(
    player_id: str,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
):
    """
    Removes a player from the squad roster.
    Requires Owner, Coach, or Captain role.
    """
    try:
        access_service.remove_player_from_roster(actor_session=session, player_id=player_id)
        return {
            "status": "ok",
            "playerId": player_id,
            "message": "Player removed from squad roster.",
        }
    except PermissionDeniedError as e:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(e))


# --- Compat Router for /api/teams/{team_id}/players and /api/players ---
team_compat_router = APIRouter(prefix="/api", tags=["squad-compat"])


@team_compat_router.post("/teams/{team_id}/players")
@team_compat_router.post("/players")
def add_player_teams_compat(
    payload: AddPlayerRequest,
    team_id: Optional[str] = None,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
):
    return add_player(payload=payload, session=session, access_service=access_service)


@team_compat_router.patch("/teams/{team_id}/players/{player_id}")
@team_compat_router.put("/teams/{team_id}/players/{player_id}")
@team_compat_router.patch("/players/{player_id}")
@team_compat_router.put("/players/{player_id}")
def update_player_teams_compat(
    player_id: str,
    payload: UpdatePlayerRequest,
    team_id: Optional[str] = None,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
):
    return update_player(
        player_id=player_id,
        payload=payload,
        session=session,
        access_service=access_service,
        relate_client=relate_client,
    )


@team_compat_router.delete("/teams/{team_id}/players/{player_id}")
@team_compat_router.delete("/players/{player_id}")
def remove_player_teams_compat(
    player_id: str,
    team_id: Optional[str] = None,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
):
    return remove_player(player_id=player_id, session=session, access_service=access_service)

