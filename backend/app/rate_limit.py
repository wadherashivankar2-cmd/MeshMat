"""Lightweight per-IP sliding-window rate limiter for sensitive MeshMat endpoints."""

import math
import threading
import time
from collections import deque
from typing import Deque, Dict, Tuple

from fastapi import HTTPException, Request, status

from app.utils import get_client_ip


class SlidingWindowRateLimiter:
    """Thread-safe in-memory per-IP sliding-window rate limiter."""

    def __init__(self, max_requests: int, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._buckets: Dict[str, Deque[float]] = {}
        self._lock = threading.Lock()

    def check(self, key: str) -> Tuple[bool, int]:
        """Record a request if within limit. Returns (allowed, retry_after_seconds)."""
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            bucket = self._buckets.get(key)
            if bucket is None:
                bucket = deque()
                self._buckets[key] = bucket
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                oldest = bucket[0]
                retry_after = max(1, math.ceil(self.window_seconds - (now - oldest)))
                return False, retry_after
            bucket.append(now)
            return True, 0

    def reset(self) -> None:
        """Clear all tracked client buckets (used in tests)."""
        with self._lock:
            self._buckets.clear()


AUTH_RATE_LIMITER = SlidingWindowRateLimiter(max_requests=10, window_seconds=60)
SIMULATE_RATE_LIMITER = SlidingWindowRateLimiter(max_requests=30, window_seconds=60)


def reset_rate_limiters() -> None:
    """Reset all rate-limiter state cleanly."""
    AUTH_RATE_LIMITER.reset()
    SIMULATE_RATE_LIMITER.reset()


def enforce_auth_rate_limit(request: Request) -> None:
    """FastAPI dependency enforcing strict 10 req/min per-IP limit on auth endpoints."""
    client_ip = get_client_ip(request)
    allowed, retry_after = AUTH_RATE_LIMITER.check(client_ip)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many authentication attempts. Please try again shortly.",
            headers={"Retry-After": str(retry_after)},
        )


def enforce_simulate_rate_limit(request: Request) -> None:
    """FastAPI dependency enforcing 30 req/min per-IP limit on simulation endpoints."""
    client_ip = get_client_ip(request)
    allowed, retry_after = SIMULATE_RATE_LIMITER.check(client_ip)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Simulation rate limit exceeded. Please wait before retrying.",
            headers={"Retry-After": str(retry_after)},
        )
