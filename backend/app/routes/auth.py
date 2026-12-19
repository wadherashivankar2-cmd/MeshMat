"""MeshMat Auth & Team Access API Routes

Per BLUEPRINT.md Section 4A:
- Entry Screen flows: Start free (create team), Join with code, Try demo.
- HttpOnly cookie session management ('meshmat_session').
- Role management & hierarchy enforcement.
- Demo team role switcher for judges and testers.
"""

from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from app.rate_limit import enforce_auth_rate_limit
from app.routes.deps import get_access_service, get_current_session
from app.utils import get_client_ip
from app.schema import PlayerRole, SessionData
from app.services.access import (
    AccessError,
    AccessService,
    DEMO_TEAM_CODE,
    DEMO_TEAM_ID,
    InvalidTeamCodeError,
    NotFoundError,
    PermissionDeniedError,
    RateLimitExceededError,
    RoleEscalationError,
)


router = APIRouter(prefix="/api/auth", tags=["auth"])


# --- Request Payloads ---

class CreateTeamRequest(BaseModel):
    team_name: str = Field(min_length=2, max_length=50)
    owner_display_name: str = Field(min_length=2, max_length=50)
    format_str: str = Field(default="11v11", pattern="^(5v5|7v7|9v9|11v11)$")


class JoinTeamRequest(BaseModel):
    code: str
    display_name: str = Field(min_length=2, max_length=50)
    claim_player_id: Optional[str] = None
    new_player_data: Optional[Dict[str, Any]] = None


class SwitchDemoRoleRequest(BaseModel):
    role: PlayerRole


class RotateCodeRequest(BaseModel):
    pass


class TransferOwnershipRequest(BaseModel):
    target_member_id: str


class ChangeRoleRequest(BaseModel):
    target_member_id: str
    new_role: PlayerRole


class RemoveMemberRequest(BaseModel):
    target_member_id: str


class RecoverOwnerRequest(BaseModel):
    recovery_key: str
    new_display_name: Optional[str] = None


# --- Cookie Helper ---

def set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key="meshmat_session",
        value=token,
        max_age=30 * 24 * 3600,  # 30 days
        httponly=True,
        samesite="lax",
        secure=False,  # Local dev & hackathon friendly
    )


# --- Endpoints ---

@router.post("/create-team", dependencies=[Depends(enforce_auth_rate_limit)])
def create_team(
    payload: CreateTeamRequest,
    response: Response,
    service: AccessService = Depends(get_access_service),
):
    """
    Start free flow: creates a new team. Creator becomes Owner.
    Returns the one-time recovery key and team code.
    """
    team_info, owner_info, raw_code, raw_rec_key, token = service.create_team(
        team_name=payload.team_name,
        owner_display_name=payload.owner_display_name,
        format_str=payload.format_str,
    )
    set_session_cookie(response, token)
    return {
        "status": "ok",
        "team": team_info.model_dump(),
        "member": owner_info.model_dump(),
        "team_code": raw_code,
        "recovery_key": raw_rec_key,
        "token": token,
    }


@router.post("/join", dependencies=[Depends(enforce_auth_rate_limit)])
def join_team(
    payload: JoinTeamRequest,
    request: Request,
    response: Response,
    service: AccessService = Depends(get_access_service),
):
    """
    Join with code flow: rate-limited join per IP and per code.
    Joins as Player.
    """
    client_ip = get_client_ip(request)

    try:
        member_info, token = service.join_team_with_code(
            code=payload.code,
            display_name=payload.display_name,
            ip_address=client_ip,
            claim_player_id=payload.claim_player_id,
            new_player_data=payload.new_player_data,
        )
        set_session_cookie(response, token)
        team_info = service.get_team_info(member_info.team_id)
        return {
            "status": "ok",
            "team": team_info,
            "member": member_info.model_dump(),
            "token": token,
        }
    except RateLimitExceededError as e:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=str(e),
            headers={"Retry-After": "900"},
        )
    except InvalidTeamCodeError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except AccessError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/demo", dependencies=[Depends(enforce_auth_rate_limit)])
def try_demo(
    response: Response,
    request: Request,
    display_name: str = "Demo Judge",
    window_tier: str = "30d",
    service: AccessService = Depends(get_access_service),
):
    """
    Try demo flow: enters the public demo team ('Apex FC', code 'DEMO2026').
    Allows instant access for judges without entering a code.
    """
    try:
        client_ip = get_client_ip(request)
        member_info, token = service.join_team_with_code(
            code=DEMO_TEAM_CODE,
            display_name=display_name,
            ip_address=client_ip if client_ip != "unknown" else "127.0.0.1",
        )
        if window_tier == "2h":
            service.revoke_session(token)
            token = service._create_session(member_info.id, member_info.team_id, window_tier="2h")
        updated_session = service.switch_demo_role(token, PlayerRole.COACH)
        set_session_cookie(response, token)
        team_info = service.get_team_info(updated_session.team_id)
        return {
            "status": "ok",
            "team": team_info,
            "member": member_info.model_copy(update={"role": updated_session.role}).model_dump(),
            "team_code": DEMO_TEAM_CODE,
            "token": token,
            "window_tier": "2h" if token.startswith("mm_2h_") else "30d",
            "is_demo": True,
            "role": updated_session.role.value,
        }
    except RateLimitExceededError as e:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=str(e),
            headers={"Retry-After": "900"},
        )
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))


@router.post("/demo/switch-role", dependencies=[Depends(enforce_auth_rate_limit)])
def switch_demo_role(
    payload: SwitchDemoRoleRequest,
    session: SessionData = Depends(get_current_session),
    service: AccessService = Depends(get_access_service),
):
    """
    Demo team role switcher: strictly allowed on the public demo team only.
    Permits switching between Owner, Coach, Captain, Vice-captain, and Player.
    """
    try:
        updated_session = service.switch_demo_role(session.token, payload.role)
        return {
            "status": "ok",
            "session": updated_session.model_dump(),
        }
    except PermissionDeniedError as e:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(e))


@router.get("/me")
def get_current_user_session(
    response: Response,
    session: SessionData = Depends(get_current_session),
    service: AccessService = Depends(get_access_service),
):
    """Returns the validated session details, team format, and role."""
    response.headers["Cache-Control"] = "no-store"
    team_info = service.get_team_info(session.team_id)
    member_info = service.get_member_info(session.member_id)
    return {
        "status": "ok",
        "session": session.model_dump(),
        "team": team_info,
        "member": member_info,
        "token": session.token,
    }


@router.post("/rotate-code", dependencies=[Depends(enforce_auth_rate_limit)])
def rotate_team_code(
    session: SessionData = Depends(get_current_session),
    service: AccessService = Depends(get_access_service),
):
    """Rotates team code. Requires Owner or Coach role."""
    try:
        new_code = service.rotate_team_code(session)
        return {
            "status": "ok",
            "new_team_code": new_code,
        }
    except PermissionDeniedError as e:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(e))


@router.post("/transfer-ownership", dependencies=[Depends(enforce_auth_rate_limit)])
def transfer_ownership(
    payload: TransferOwnershipRequest,
    session: SessionData = Depends(get_current_session),
    service: AccessService = Depends(get_access_service),
):
    """Transfers Owner role to a target member. Only current Owner can execute this."""
    try:
        new_owner, demoted_owner = service.transfer_ownership(session, payload.target_member_id)
        return {
            "status": "ok",
            "new_owner": new_owner.model_dump(),
            "former_owner": demoted_owner.model_dump(),
        }
    except PermissionDeniedError as e:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(e))
    except NotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.post("/change-role", dependencies=[Depends(enforce_auth_rate_limit)])
def change_role(
    payload: ChangeRoleRequest,
    session: SessionData = Depends(get_current_session),
    service: AccessService = Depends(get_access_service),
):
    """Changes a member's role respecting the strict role hierarchy."""
    try:
        updated_member = service.change_member_role(session, payload.target_member_id, payload.new_role)
        return {
            "status": "ok",
            "member": updated_member.model_dump(),
        }
    except RoleEscalationError as e:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(e))
    except AccessError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except NotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.post("/remove-member", dependencies=[Depends(enforce_auth_rate_limit)])
def remove_member(
    payload: RemoveMemberRequest,
    session: SessionData = Depends(get_current_session),
    service: AccessService = Depends(get_access_service),
):
    """Removes a member from the team. Nobody can remove the Owner."""
    try:
        service.remove_member(session, payload.target_member_id)
        return {
            "status": "ok",
            "removed_member_id": payload.target_member_id,
        }
    except PermissionDeniedError as e:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(e))
    except NotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.post("/recover", dependencies=[Depends(enforce_auth_rate_limit)])
def recover_owner(
    payload: RecoverOwnerRequest,
    response: Response,
    service: AccessService = Depends(get_access_service),
):
    """Owner recovery flow using the one-time recovery key on a new device."""
    try:
        owner_member, token = service.recover_owner_access(payload.recovery_key, payload.new_display_name)
        set_session_cookie(response, token)
        return {
            "status": "ok",
            "member": owner_member.model_dump(),
            "token": token,
        }
    except NotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.post("/logout")
def logout(
    response: Response,
    session: SessionData = Depends(get_current_session),
    service: AccessService = Depends(get_access_service),
):
    """Revokes the current session and clears the cookie."""
    service.revoke_session(session.token)
    response.delete_cookie(key="meshmat_session")
    return {
        "status": "ok",
        "message": "Logged out successfully",
    }
