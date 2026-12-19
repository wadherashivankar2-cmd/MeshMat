"""Shared pytest configuration and rate-limiter isolation fixtures."""

import pytest

from app.rate_limit import reset_rate_limiters


@pytest.fixture(autouse=True)
def reset_rate_limiter_state():
    """Ensure in-memory per-IP rate limiters reset cleanly between tests."""
    reset_rate_limiters()
    yield
    reset_rate_limiters()
