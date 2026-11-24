"""MeshMat Backend Shared Utilities

Provides proxy-aware client IP extraction and security helpers.
"""

from fastapi import Request


def get_client_ip(request: Request) -> str:
    """Extract client IP address, respecting reverse-proxy headers.

    Order of precedence:
    1. X-Forwarded-For (first comma-separated client IP)
    2. X-Real-IP
    3. Direct socket client host (request.client.host)
    4. Fallback to 'unknown'
    """
    if not request:
        return "unknown"

    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        # X-Forwarded-For can contain: <client>, <proxy1>, <proxy2>
        first_ip = forwarded.split(",")[0].strip()
        if first_ip:
            return first_ip

    real_ip = request.headers.get("x-real-ip")
    if real_ip and real_ip.strip():
        return real_ip.strip()

    if request.client and request.client.host:
        return request.client.host

    return "unknown"
