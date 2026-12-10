"""MeshMat Teams & Regional Calibration API Routes

Per User Requirements:
- Region / Country Selector on Cold Start:
  India, England, Spain, Germany, Brazil, Argentina, France, Japan / Korea, USA / Mexico, Nigeria / Morocco.
- Calibrates pitch/tempo physics and seeds user's XI with local national players + 2-3 world-class icons.
- Calibrates opposition XI with 2-3 world-class stars + polarizing villains.
"""

from datetime import datetime, timezone
import secrets
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from app import queries
from app.routes.deps import get_access_service, get_current_session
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
    team_id: Optional[str] = "team_demo"


@router.get("/regions")
def list_available_regions() -> Dict[str, Any]:
    """Returns all 10 supported regional profiles with national players, icons, and opposition stars."""
    profiles = get_regional_profiles()
    return {
        "status": "ok",
        "regions": profiles,
        "total": len(profiles),
    }


@router.post("/region")
def set_team_region(
    payload: SetTeamRegionRequest,
    access_service: AccessService = Depends(get_access_service),
    session: Optional[SessionData] = None,
) -> Dict[str, Any]:
    """Saves the selected country / continent for the active team or demo session."""
    target_team = payload.team_id or (session.team_id if session else "team_demo")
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
) -> Dict[str, Any]:
    """Retrieves current region calibration for a specific team."""
    region_name = TEAM_REGION_STORE.get(team_id, "England")
    profile = get_regional_profile(region_name)
    return {
        "status": "ok",
        "teamId": team_id,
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
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    rows = relate_client.execute(queries.GET_TEAM_MESSAGES, {"teamId": session.team_id})
    return {"status": "ok", "teamId": session.team_id, "messages": rows}


@router.post("/{team_id}/chat")
def post_team_chat(
    team_id: str,
    payload: CreateTeamMessageRequest,
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    msg_id = payload.id or f"msg_{secrets.token_hex(4)}"
    ts = payload.timestamp or datetime.now(timezone.utc).isoformat()
    relate_client.execute(
        queries.MERGE_TEAM_MESSAGE,
        {
            "id": msg_id,
            "teamId": session.team_id,
            "senderName": payload.senderName.strip(),
            "senderRole": payload.senderRole.strip().lower(),
            "text": payload.text.strip(),
            "timestamp": ts,
        },
    )
    return {
        "status": "ok",
        "message": {
            "id": msg_id,
            "teamId": session.team_id,
            "senderName": payload.senderName.strip(),
            "senderRole": payload.senderRole.strip().lower(),
            "text": payload.text.strip(),
            "timestamp": ts,
        },
    }


@router.get("/{team_id}/weekly-logs")
def get_team_weekly_logs(
    team_id: str,
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    rows = relate_client.execute(queries.GET_WEEKLY_LOGS, {"teamId": session.team_id})
    return {"status": "ok", "teamId": session.team_id, "logs": rows}


@router.post("/{team_id}/weekly-logs")
def post_team_weekly_log(
    team_id: str,
    payload: CreateWeeklyLogRequest,
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
) -> Dict[str, Any]:
    log_id = payload.id or f"wlog_{secrets.token_hex(4)}"
    ts = payload.timestamp or datetime.now(timezone.utc).isoformat()
    relate_client.execute(
        queries.MERGE_WEEKLY_LOG,
        {
            "id": log_id,
            "teamId": session.team_id,
            "authorName": payload.authorName.strip(),
            "authorRole": payload.authorRole.strip().lower(),
            "weekLabel": payload.weekLabel.strip(),
            "sessionsCompleted": payload.sessionsCompleted,
            "focusArea": payload.focusArea.strip(),
            "availability": payload.availability.strip(),
            "notes": payload.notes.strip(),
            "timestamp": ts,
        },
    )
    return {
        "status": "ok",
        "log": {
            "id": log_id,
            "teamId": session.team_id,
            "authorName": payload.authorName.strip(),
            "authorRole": payload.authorRole.strip().lower(),
            "weekLabel": payload.weekLabel.strip(),
            "sessionsCompleted": payload.sessionsCompleted,
            "focusArea": payload.focusArea.strip(),
            "availability": payload.availability.strip(),
            "notes": payload.notes.strip(),
            "timestamp": ts,
        },
    }
