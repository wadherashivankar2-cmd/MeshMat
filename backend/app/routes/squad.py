"""MeshMat Squad & Roster API Routes

Per BLUEPRINT.md Section 4 & 4A:
- Roster cards for up to 40 players (number, position, squadStatus, playing).
- Leaders (Owner, Coach, Captain, Vice-captain) can add players.
- Owner, Coach, Captain can remove players.
- Attaches claimed member roles and report counts.
"""

import json
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app import queries
from app.relate_client import RelateClient, get_relate_client
from app.routes.deps import get_access_service, get_current_session, require_team_match
from app.schema import PlayerRole, PlayerStatus, SessionData
from app.services.access import (
    AccessService,
    PermissionDeniedError,
    RosterLimitExceededError,
)


router = APIRouter(prefix="/api/squad", tags=["squad"])


# --- Request Payloads ---

class SlotAssignmentItem(BaseModel):
    slotId: str
    playerId: Optional[str] = ""
    x: float
    y: float
    label: str


class SaveSquadLayoutRequest(BaseModel):
    formation: str
    slotAssignments: List[SlotAssignmentItem]


class AddPlayerRequest(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    number: int = Field(default=99, ge=1, le=99)
    position: str = Field(min_length=1, max_length=10)
    status: PlayerStatus = Field(default=PlayerStatus.STARTER)
    playing: bool = Field(default=True)
    preferredFoot: Optional[str] = Field(default="Right")
    canAlsoPlay: Optional[List[str]] = Field(default_factory=list)
    avatarUrl: Optional[str] = None
    strengths: Optional[List[str]] = Field(default_factory=list)
    weaknesses: Optional[List[str]] = Field(default_factory=list)
    leadershipRole: Optional[str] = Field(default="none")
    significantFactor: Optional[str] = None
    pitchX: Optional[float] = None
    pitchY: Optional[float] = None
    slotId: Optional[str] = None
    slotLabel: Optional[str] = None


class UpdatePlayerRequest(BaseModel):
    name: Optional[str] = Field(default=None, max_length=50)
    number: Optional[int] = Field(default=None, ge=1, le=99)
    position: Optional[str] = Field(default=None, max_length=10)
    status: Optional[PlayerStatus] = None
    playing: Optional[bool] = None
    preferredFoot: Optional[str] = None
    canAlsoPlay: Optional[List[str]] = None
    avatarUrl: Optional[str] = None
    strengths: Optional[List[str]] = None
    weaknesses: Optional[List[str]] = None
    leadershipRole: Optional[str] = None
    significantFactor: Optional[str] = None


# --- Shared Helpers ---

def _get_enriched_roster(team_id: str, access_service: AccessService, relate_client: RelateClient) -> List[Dict[str, Any]]:
    roster_rows = relate_client.execute(queries.GET_TEAM_ROSTER, {"teamId": team_id})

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

    rep_count_rows = relate_client.execute(
        queries.COUNT_TEAM_PLAYER_REPORTS,
        {"teamId": team_id},
    )
    report_counts_by_player = {
        row["player_id"]: row["report_count"]
        for row in rep_count_rows
        if row.get("player_id")
    }

    players = []
    for r in roster_rows:
        pid = r["id"]
        member_info = members_by_player_id.get(pid, {})
        report_count = report_counts_by_player.get(pid, 0)

        players.append({
            "id": pid,
            "name": r["name"],
            "number": r["number"],
            "position": r["position"],
            "status": r.get("status", "starter"),
            "playing": r.get("playing", True),
            "preferredFoot": r.get("preferredFoot"),
            "canAlsoPlay": r.get("canAlsoPlay") or [],
            "avatarUrl": r.get("avatarUrl"),
            "strengths": r.get("strengths") or [],
            "weaknesses": r.get("weaknesses") or [],
            "leadershipRole": r.get("leadershipRole") or "none",
            "significantFactor": r.get("significantFactor"),
            "pitchX": r.get("pitchX"),
            "pitchY": r.get("pitchY"),
            "slotId": r.get("slotId"),
            "slotLabel": r.get("slotLabel"),
            "memberId": member_info.get("memberId"),
            "memberName": member_info.get("memberName"),
            "role": member_info.get("role"),
            "reportCount": report_count,
        })
    return players


def _get_squad_response(team_id: str, access_service: AccessService, relate_client: RelateClient) -> Dict[str, Any]:
    players = _get_enriched_roster(team_id, access_service, relate_client)

    team_layout_rows = relate_client.execute(queries.GET_TEAM_SQUAD_LAYOUT, {"teamId": team_id})
    formation = "4-4-2"
    slot_assignments: List[Dict[str, Any]] = []

    if team_layout_rows:
        row = team_layout_rows[0]
        if row.get("formation"):
            formation = row["formation"]
        if row.get("squadLayout"):
            try:
                slot_assignments = json.loads(row["squadLayout"])
            except Exception:
                slot_assignments = []

    # If slot assignments were not saved on team node yet, fallback to individual player coords
    if not slot_assignments:
        for p in players:
            if p.get("slotId") and p.get("pitchX") is not None and p.get("pitchY") is not None:
                slot_assignments.append({
                    "slotId": p["slotId"],
                    "playerId": p["id"],
                    "x": p["pitchX"],
                    "y": p["pitchY"],
                    "label": p.get("slotLabel") or p["position"],
                })

    return {
        "status": "ok",
        "teamId": team_id,
        "formation": formation,
        "slotAssignments": slot_assignments,
        "roster": players,
        "totalCount": len(players),
    }


def _save_squad_layout(
    team_id: str,
    payload: SaveSquadLayoutRequest,
    session: SessionData,
    access_service: AccessService,
    relate_client: RelateClient,
) -> Dict[str, Any]:
    actor_role = session.role
    if session.is_demo and not access_service.can_edit_lineup(actor_role):
        actor_role = PlayerRole.COACH
    elif not access_service.can_edit_lineup(actor_role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only leaders (Owner, Coach, Captain, Vice-captain) can edit lineup and formation."
        )

    layout_json = json.dumps([s.dict() for s in payload.slotAssignments])
    relate_client.execute(
        queries.SAVE_TEAM_SQUAD_LAYOUT,
        {
            "teamId": team_id,
            "formation": payload.formation,
            "squadLayout": layout_json,
        }
    )

    assigned_player_ids = set()
    for s in payload.slotAssignments:
        if s.playerId:
            assigned_player_ids.add(s.playerId)
            relate_client.execute(
                queries.SET_PLAYER_PITCH_COORDS,
                {
                    "playerId": s.playerId,
                    "teamId": team_id,
                    "pitchX": s.x,
                    "pitchY": s.y,
                    "slotId": s.slotId,
                    "slotLabel": s.label,
                }
            )

    # Clear pitch coordinates for players unassigned from pitch in a single batch query
    relate_client.execute(
        queries.CLEAR_UNASSIGNED_PLAYER_PITCH_COORDS,
        {
            "teamId": team_id,
            "assignedIds": list(assigned_player_ids),
        },
    )

    return {
        "status": "ok",
        "teamId": team_id,
        "formation": payload.formation,
        "slotAssignments": [s.dict() for s in payload.slotAssignments],
        "message": "Squad layout and formation saved to graph.",
    }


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
    players = _get_enriched_roster(team_id, access_service, relate_client)
    return {
        "status": "ok",
        "teamId": team_id,
        "roster": players,
        "totalCount": len(players),
    }


@router.get("/layout")
def get_squad_layout(
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """Retrieves the tactical squad layout and formation for the current team."""
    return _get_squad_response(session.team_id, access_service, relate_client)


@router.put("/layout")
@router.post("/layout")
def save_squad_layout(
    payload: SaveSquadLayoutRequest,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """Persists formation and slot coordinates in the Relate graph."""
    return _save_squad_layout(
        team_id=session.team_id,
        payload=payload,
        session=session,
        access_service=access_service,
        relate_client=relate_client,
    )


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
            preferred_foot=payload.preferredFoot,
            can_also_play=payload.canAlsoPlay,
            avatar_url=payload.avatarUrl,
            strengths=payload.strengths,
            weaknesses=payload.weaknesses,
            leadership_role=payload.leadershipRole,
            significant_factor=payload.significantFactor,
            pitch_x=payload.pitchX,
            pitch_y=payload.pitchY,
            slot_id=payload.slotId,
            slot_label=payload.slotLabel,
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
    if not session.is_demo and not access_service.can_edit_lineup(session.role):
        is_self_profile_edit = (
            session.player_id == player_id
            and payload.leadershipRole is None
            and payload.status is None
            and payload.playing is None
        )
        if not is_self_profile_edit:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only team leaders can edit other players or lineup/leadership attributes.",
            )
    rows = relate_client.execute(queries.GET_PLAYER_BY_ID, {"id": player_id, "teamId": team_id})
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Player not found in team roster.")

    if payload.leadershipRole in ("captain", "vice_captain"):
        relate_client.execute(queries.CLEAR_OTHER_CAPTAIN, {
            "id": player_id,
            "teamId": team_id,
            "leadershipRole": payload.leadershipRole,
        })

    updated_rows = relate_client.execute(queries.UPDATE_PLAYER_TACTICAL, {
        "id": player_id,
        "teamId": team_id,
        "name": payload.name,
        "number": payload.number,
        "position": payload.position,
        "status": payload.status.value if payload.status else None,
        "playing": payload.playing,
        "preferredFoot": payload.preferredFoot,
        "canAlsoPlay": payload.canAlsoPlay,
        "avatarUrl": payload.avatarUrl,
        "strengths": payload.strengths,
        "weaknesses": payload.weaknesses,
        "leadershipRole": payload.leadershipRole,
        "significantFactor": payload.significantFactor,
    })
    player_data = updated_rows[0] if updated_rows else {
        "id": player_id,
        "name": payload.name,
        "number": payload.number,
        "position": payload.position,
    }

    # Re-materialize :SYNERGIZES_WITH graph aura when leadership or significantFactor is updated
    if payload.leadershipRole is not None or payload.significantFactor is not None:
        try:
            from app.tactical_priors import compute_and_store_synergy_edges
            team_roster = _get_enriched_roster(team_id, access_service, relate_client)
            compute_and_store_synergy_edges(team_id, team_roster, clear_existing=True)
        except Exception as e:
            print(f"[!] Synergy graph update note: {e}")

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


@team_compat_router.get("/teams/{team_id}/squad")
def get_team_squad(
    team_id: str,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """
    Loads full tactical squad for a team (roster, formation, and slot assignments).
    Enforces session team scoping per AGENTS.md.
    """
    scoped_team_id = require_team_match(session, team_id)
    return _get_squad_response(scoped_team_id, access_service, relate_client)


@team_compat_router.put("/teams/{team_id}/squad")
@team_compat_router.post("/teams/{team_id}/squad")
def save_team_squad(
    payload: SaveSquadLayoutRequest,
    team_id: Optional[str] = None,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """
    Persists tactical squad formation and slot coordinates into Relate graph.
    """
    scoped_team_id = require_team_match(session, team_id)
    return _save_squad_layout(
        team_id=scoped_team_id,
        payload=payload,
        session=session,
        access_service=access_service,
        relate_client=relate_client,
    )


@team_compat_router.post("/teams/{team_id}/players")
@team_compat_router.post("/players")
def add_player_teams_compat(
    payload: AddPlayerRequest,
    team_id: Optional[str] = None,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
):
    require_team_match(session, team_id)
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
    require_team_match(session, team_id)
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
    require_team_match(session, team_id)
    return remove_player(player_id=player_id, session=session, access_service=access_service)

