"""MeshMat Action Fragments API Routes

Per BLUEPRINT.md Section 8 & 10:
- Action Board cards: what, who, status (To do / Doing / Done), tap feedback (clear / unclear, helped / not yet).
- Persistence directly to Relate graph database.
- Permissions: players can update their own fragments; leaders can update and assign.
"""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app import queries
from app.relate_client import RelateClient, get_relate_client
from app.routes.deps import get_access_service, get_current_session
from app.schema import SessionData
from app.services import reasoning
from app.services.access import AccessService


router = APIRouter(prefix="/api/fragments", tags=["fragments"])


# --- Request Payloads ---

class UpdateFragmentRequest(BaseModel):
    status: Optional[str] = Field(default=None, pattern="^(todo|in_progress|done)$")
    feedback: Optional[str] = Field(default=None, max_length=300)


# --- Endpoints ---

@router.get("")
def get_team_fragments(
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """Retrieves all action fragments for the authenticated team (Action Board)."""
    frags = reasoning.get_team_fragments(team_id=session.team_id, client=relate_client)
    return {
        "status": "ok",
        "fragments": [f.model_dump() for f in frags],
        "total": len(frags),
    }


@router.get("/by-adjustment/{adjustment_id}")
def get_fragments_for_adjustment(
    adjustment_id: str,
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """Retrieves action fragments broken down from a specific tactical adjustment."""
    frags = reasoning.get_adjustment_fragments(
        adjustment_id=adjustment_id,
        client=relate_client,
        team_id=session.team_id,
    )
    return {
        "status": "ok",
        "adjustmentId": adjustment_id,
        "fragments": [f.model_dump() for f in frags],
        "total": len(frags),
    }


@router.get("/by-pattern/{pattern_id}")
def get_fragments_for_pattern(
    pattern_id: str,
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """Retrieves action fragments linked through pattern -> adjustment -> fragments."""
    frags = reasoning.get_pattern_fragments(
        pattern_id=pattern_id,
        client=relate_client,
        team_id=session.team_id,
    )
    return {
        "status": "ok",
        "patternId": pattern_id,
        "fragments": [f.model_dump() for f in frags],
        "total": len(frags),
    }


@router.patch("/{fragment_id}")
def update_fragment(
    fragment_id: str,
    payload: UpdateFragmentRequest,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """
    Updates action fragment status (todo/in_progress/done) and/or feedback string.
    Persists directly to the Relate graph database.
    """
    existing_rows = relate_client.execute(queries.GET_FRAGMENT_BY_ID, {"fragmentId": fragment_id})
    if not existing_rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"ActionFragment '{fragment_id}' not found.",
        )

    existing = existing_rows[0]
    if existing.get("team_id") != session.team_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: fragment belongs to a different team.",
        )

    if not session.is_demo and not access_service.can_create_assign_fragments(session.role):
        if not session.player_id or existing.get("player_id") != session.player_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Players may only update fragments assigned to themselves.",
            )

    try:
        updated = reasoning.update_action_fragment(
            fragment_id=fragment_id,
            status=payload.status,
            feedback=payload.feedback,
            client=relate_client,
            team_id=session.team_id,
        )
        return {
            "status": "ok",
            "fragment": updated.model_dump(),
            "message": "Fragment updated in football intelligence graph.",
        }
    except PermissionError as e:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
