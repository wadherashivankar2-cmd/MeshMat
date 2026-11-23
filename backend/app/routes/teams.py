"""MeshMat Teams & Regional Calibration API Routes

Per User Requirements:
- Region / Country Selector on Cold Start:
  India, England, Spain, Germany, Brazil, Argentina, France, Japan / Korea, USA / Mexico, Nigeria / Morocco.
- Calibrates pitch/tempo physics and seeds user's XI with local national players + 2-3 world-class icons.
- Calibrates opposition XI with 2-3 world-class stars + polarizing villains.
"""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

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
