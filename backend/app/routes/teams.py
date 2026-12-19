"""MeshMat Teams & Regional Calibration API Routes

Per User Requirements:
- Region / Country Selector on Cold Start:
  India, England, Spain, Germany, Brazil, Argentina, France, Japan / Korea, USA / Mexico, Nigeria / Morocco.
- Calibrates pitch/tempo physics and seeds user's XI with local national players + 2-3 world-class icons.
- Calibrates opposition XI with 2-3 world-class stars + polarizing villains.
"""

from datetime import datetime, timezone
import secrets
from typing import Any, Dict, List, Literal, Optional
from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from app import queries
from app.routes.deps import get_access_service, get_current_session, require_team_match
from app.relate_client import RelateClient, get_relate_client
from app.schema import SessionData
from app.services.access import AccessService
from app.tactical_priors import (
    REGIONAL_CALIBRATION_PROFILES,
    get_regional_profile,
    get_regional_profiles,
)

router = APIRouter(prefix="/api/teams", tags=["teams"])

# In-memory store for team region selection
TEAM_REGION_STORE: Dict[str, str] = {
    "team_demo": "England"
}


class SetTeamRegionRequest(BaseModel):
    region: str = Field(min_length=2, max_length=50)
    team_id: Optional[str] = None


@router.get("/regions")
def list_available_regions(response: Response) -> Dict[str, Any]:
    """Returns all 10 supported regional profiles with national players, icons, and opposition stars."""
    response.headers["Cache-Control"] = "public, max-age=3600, stale-while-revalidate=86400"
    profiles = get_regional_profiles()
    return {
        "status": "ok",
        "regions": profiles,
        "total": len(profiles),
    }


@router.post("/region")
def set_team_region(
    payload: SetTeamRegionRequest,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
) -> Dict[str, Any]:
    """Saves the selected country / continent for the authenticated team."""
    target_team = require_team_match(session, payload.team_id)
    if not session.is_demo and not access_service.can_edit_lineup(session.role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only team leaders can update team region calibration.",
        )
    profile = get_regional_profile(payload.region)
    TEAM_REGION_STORE[target_team] = profile["name"]

    return {
        "status": "ok",
        "teamId": target_team,
        "region": profile["name"],
        "profile": profile,
    }


@router.get("/{team_id}/region")
def get_team_region(
    team_id: str,
    response: Response,
    session: SessionData = Depends(get_current_session),
) -> Dict[str, Any]:
    """Retrieves current region calibration for the authenticated team."""
    scoped_team_id = require_team_match(session, team_id)
    response.headers["Cache-Control"] = "no-store"
    region_name = TEAM_REGION_STORE.get(scoped_team_id, "England")
    profile = get_regional_profile(region_name)
    return {
        "status": "ok",
        "teamId": scoped_team_id,
        "region": region_name,
        "profile": profile,
    }


class CreateTeamMessageRequest(BaseModel):
    id: Optional[str] = None
    senderName: str = Field(min_length=1, max_length=80)
    senderRole: str = Field(default="player", max_length=20)
    text: str = Field(min_length=1, max_length=600)
    timestamp: Optional[str] = None


class CreateWeeklyLogRequest(BaseModel):
    id: Optional[str] = None
    authorName: str = Field(min_length=1, max_length=80)
    authorRole: str = Field(default="player", max_length=20)
    weekLabel: str = Field(min_length=1, max_length=60)
    sessionsCompleted: int = Field(default=1, ge=0, le=20)
    focusArea: str = Field(min_length=1, max_length=200)
    availability: str = Field(default="Available", max_length=30)
    notes: str = Field(default="", max_length=500)
    timestamp: Optional[str] = None


@router.get("/{team_id}/chat")
def get_team_chat(
    team_id: str,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    scoped_team_id = require_team_match(session, team_id)
    by_id: Dict[str, Dict[str, Any]] = {}
    with access_service.store.get_connection() as conn:
        sql_rows = conn.execute(
            """
            SELECT id, team_id, sender_name, sender_role, text, timestamp
            FROM team_chat_messages
            WHERE team_id = ?
            ORDER BY timestamp ASC
            """,
            (session.team_id,),
        ).fetchall()
        for r in sql_rows:
            by_id[r["id"]] = {
                "id": r["id"],
                "teamId": r["team_id"],
                "senderName": r["sender_name"],
                "senderRole": r["sender_role"],
                "text": r["text"],
                "timestamp": r["timestamp"],
            }

    try:
        graph_rows = relate_client.execute(queries.GET_TEAM_MESSAGES, {"teamId": session.team_id})
        for gr in graph_rows:
            gid = gr.get("id")
            if gid and gid not in by_id:
                by_id[gid] = gr
    except Exception:
        pass

    messages = sorted(by_id.values(), key=lambda m: str(m.get("timestamp") or ""))
    return {"status": "ok", "teamId": session.team_id, "messages": messages}


@router.post("/{team_id}/chat")
def post_team_chat(
    team_id: str,
    payload: CreateTeamMessageRequest,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    require_team_match(session, team_id)
    msg_id = payload.id or f"msg_{secrets.token_hex(4)}"
    ts = payload.timestamp or datetime.now(timezone.utc).isoformat()
    sender_name = payload.senderName.strip()
    sender_role = payload.senderRole.strip().lower()
    text = payload.text.strip()

    with access_service.store.get_connection() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO team_chat_messages (id, team_id, sender_name, sender_role, text, timestamp)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (msg_id, session.team_id, sender_name, sender_role, text, ts),
        )

    try:
        relate_client.execute(
            queries.MERGE_TEAM_MESSAGE,
            {
                "id": msg_id,
                "teamId": session.team_id,
                "senderName": sender_name,
                "senderRole": sender_role,
                "text": text,
                "timestamp": ts,
            },
        )
    except Exception:
        pass

    return {
        "status": "ok",
        "message": {
            "id": msg_id,
            "teamId": session.team_id,
            "senderName": sender_name,
            "senderRole": sender_role,
            "text": text,
            "timestamp": ts,
        },
    }


@router.get("/{team_id}/weekly-logs")
def get_team_weekly_logs(
    team_id: str,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    require_team_match(session, team_id)
    by_id: Dict[str, Dict[str, Any]] = {}
    with access_service.store.get_connection() as conn:
        sql_rows = conn.execute(
            """
            SELECT id, team_id, author_name, author_role, week_label,
                   sessions_completed, focus_area, availability, notes, timestamp
            FROM team_weekly_logs
            WHERE team_id = ?
            ORDER BY timestamp DESC
            """,
            (session.team_id,),
        ).fetchall()
        for r in sql_rows:
            by_id[r["id"]] = {
                "id": r["id"],
                "teamId": r["team_id"],
                "authorName": r["author_name"],
                "authorRole": r["author_role"],
                "weekLabel": r["week_label"],
                "sessionsCompleted": r["sessions_completed"],
                "focusArea": r["focus_area"],
                "availability": r["availability"],
                "notes": r["notes"],
                "timestamp": r["timestamp"],
            }

    try:
        graph_rows = relate_client.execute(queries.GET_WEEKLY_LOGS, {"teamId": session.team_id})
        for gr in graph_rows:
            gid = gr.get("id")
            if gid and gid not in by_id:
                by_id[gid] = gr
    except Exception:
        pass

    logs = sorted(by_id.values(), key=lambda l: str(l.get("timestamp") or ""), reverse=True)
    return {"status": "ok", "teamId": session.team_id, "logs": logs}


@router.post("/{team_id}/weekly-logs")
def post_team_weekly_log(
    team_id: str,
    payload: CreateWeeklyLogRequest,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    require_team_match(session, team_id)
    log_id = payload.id or f"wlog_{secrets.token_hex(4)}"
    ts = payload.timestamp or datetime.now(timezone.utc).isoformat()
    author_name = payload.authorName.strip()
    author_role = payload.authorRole.strip().lower()
    week_label = payload.weekLabel.strip()
    focus_area = payload.focusArea.strip()
    availability = payload.availability.strip()
    notes = payload.notes.strip()

    with access_service.store.get_connection() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO team_weekly_logs (
                id, team_id, author_name, author_role, week_label,
                sessions_completed, focus_area, availability, notes, timestamp
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                log_id,
                session.team_id,
                author_name,
                author_role,
                week_label,
                payload.sessionsCompleted,
                focus_area,
                availability,
                notes,
                ts,
            ),
        )

    try:
        relate_client.execute(
            queries.MERGE_WEEKLY_LOG,
            {
                "id": log_id,
                "teamId": session.team_id,
                "authorName": author_name,
                "authorRole": author_role,
                "weekLabel": week_label,
                "sessionsCompleted": payload.sessionsCompleted,
                "focusArea": focus_area,
                "availability": availability,
                "notes": notes,
                "timestamp": ts,
            },
        )
    except Exception:
        pass

    return {
        "status": "ok",
        "log": {
            "id": log_id,
            "teamId": session.team_id,
            "authorName": author_name,
            "authorRole": author_role,
            "weekLabel": week_label,
            "sessionsCompleted": payload.sessionsCompleted,
            "focusArea": focus_area,
            "availability": availability,
            "notes": notes,
            "timestamp": ts,
        },
    }


AvailabilityStatusLiteral = Literal["playing", "sub", "out"]


class UpdateAvailabilityRequest(BaseModel):
    status: AvailabilityStatusLiteral


@router.get("/{team_id}/availability")
def get_team_availability(
    team_id: str,
    response: Response,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
) -> Dict[str, Any]:
    """Retrieves matchday availability ('playing' | 'sub' | 'out') scoped to session team."""
    records = access_service.get_team_availability(session.team_id)
    availability_map = {rec["playerId"]: rec for rec in records}
    counts = {"playing": 0, "sub": 0, "out": 0}
    for rec in records:
        st = rec.get("status")
        if st in counts:
            counts[st] += 1

    response.headers["Cache-Control"] = "no-store"
    return {
        "status": "ok",
        "teamId": session.team_id,
        "availability": availability_map,
        "records": records,
        "counts": counts,
    }


@router.put("/{team_id}/availability/{player_id}")
def put_player_availability(
    team_id: str,
    player_id: str,
    payload: UpdateAvailabilityRequest,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
) -> Dict[str, Any]:
    """Updates a player's matchday availability status and invalidates relevant TTL caches."""
    scoped_team_id = require_team_match(session, team_id)
    clean_pid = player_id.strip()
    if not clean_pid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Player ID is required.",
        )

    record = access_service.set_player_availability(
        team_id=scoped_team_id,
        player_id=clean_pid,
        availability_status=payload.status,
    )

    try:
        from app.main import GRAPH_TTL_CACHE

        GRAPH_TTL_CACHE.clear()
    except Exception:
        pass

    return {
        "status": "ok",
        "teamId": session.team_id,
        "record": record,
    }
