"""MeshMat Authentication & Session Dependencies

Extracts and validates session token from:
1. HttpOnly cookie ('meshmat_session')
2. Authorization header ('Bearer <token>')
3. Custom header ('x-session-token')

Enforces that teamId is ALWAYS derived from the validated session,
never from user query parameters or request bodies.
"""

from typing import Optional
from fastapi import Cookie, Depends, Header, HTTPException, Request, status
from app.schema import SessionData
from app.services.access import AccessService, NotFoundError
from app.utils import get_client_ip


_access_service = AccessService()


def get_access_service() -> AccessService:
    return _access_service


def get_current_session(
    request: Request,
    meshmat_session: Optional[str] = Cookie(None),
    authorization: Optional[str] = Header(None),
    x_session_token: Optional[str] = Header(None),
    service: AccessService = Depends(get_access_service),
) -> SessionData:
    """
    Validates the session token from cookie or header and returns SessionData.
    Raises 401 if missing or invalid.
    """
    token = None

    # Header token takes precedence over cookie for API client flexibility
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:].strip()
    elif x_session_token:
        token = x_session_token
    elif meshmat_session:
        token = meshmat_session

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please join with a team code or try demo.",
        )

    try:
        session_data = service.verify_session(token)
        return session_data
    except NotFoundError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired or is invalid. Please join again.",
        )


def require_team_match(session: SessionData, target_team_id: Optional[str]) -> str:
    """Verify that target_team_id (when provided) belongs to the caller's authenticated team."""
    if target_team_id is not None:
        cleaned = target_team_id.strip()
        if cleaned and cleaned != session.team_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: session does not belong to target team.",
            )
    return session.team_id
