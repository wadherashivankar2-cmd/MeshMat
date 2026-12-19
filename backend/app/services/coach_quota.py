"""Daily coach query quota enforcement backed by SQLite."""

import os
from datetime import datetime, timezone
from typing import Any, Optional, Tuple

DAILY_IP_LIMIT = 5
DEFAULT_GLOBAL_DAILY_LIMIT = 200


class CoachQuotaExceeded(Exception):
    """Raised when per-IP or global daily coach quota is exhausted."""

    def __init__(self, detail: str, remaining: int = 0, limit: int = DAILY_IP_LIMIT) -> None:
        super().__init__(detail)
        self.detail = detail
        self.remaining = remaining
        self.limit = limit


class CoachQuotaUnavailable(Exception):
    """Raised when the quota database cannot be accessed (fail closed)."""


def get_global_daily_limit() -> int:
    """Return global daily coach query cap from COACH_GLOBAL_DAILY_LIMIT (default 200)."""
    raw = os.getenv("COACH_GLOBAL_DAILY_LIMIT", "").strip()
    if not raw:
        return DEFAULT_GLOBAL_DAILY_LIMIT
    try:
        val = int(raw)
        return val if val >= 0 else DEFAULT_GLOBAL_DAILY_LIMIT
    except ValueError:
        return DEFAULT_GLOBAL_DAILY_LIMIT


def consume_coach_quota(
    ip_address: str,
    access_service: Any,
    daily_limit: int = DAILY_IP_LIMIT,
    global_limit: Optional[int] = None,
) -> Tuple[int, int]:
    """Atomically check global and per-IP daily limits and record one query in SQLite.

    Uses BEGIN IMMEDIATE so two concurrent requests cannot both claim the last slot.
    Fails closed by raising CoachQuotaUnavailable on any database error.
    """
    resolved_global_limit = get_global_daily_limit() if global_limit is None else global_limit
    now = datetime.now(timezone.utc)
    start_of_day = now.replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
    client_key = ip_address or "127.0.0.1"

    conn = None
    try:
        store = getattr(access_service, "store", None)
        if store is None:
            raise CoachQuotaUnavailable("access_store_missing")

        conn = store.get_connection()
        conn.execute("PRAGMA busy_timeout = 5000;")
        conn.execute("BEGIN IMMEDIATE;")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS coach_query_log (
                id INTEGER PRIMARY KEY,
                client_ip TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_coach_query_log_created_at ON coach_query_log(created_at)"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_coach_query_log_ip_created_at ON coach_query_log(client_ip, created_at)"
        )

        global_count = conn.execute(
            "SELECT COUNT(*) FROM coach_query_log WHERE created_at >= ?",
            (start_of_day,),
        ).fetchone()[0]
        if global_count >= resolved_global_limit:
            conn.rollback()
            raise CoachQuotaExceeded(detail="coach_busy", remaining=0, limit=daily_limit)

        ip_count = conn.execute(
            "SELECT COUNT(*) FROM coach_query_log WHERE client_ip = ? AND created_at >= ?",
            (client_key, start_of_day),
        ).fetchone()[0]
        if ip_count >= daily_limit:
            conn.rollback()
            raise CoachQuotaExceeded(detail="daily_limit_reached", remaining=0, limit=daily_limit)

        conn.execute(
            "INSERT INTO coach_query_log (client_ip, created_at) VALUES (?, ?)",
            (client_key, now.isoformat()),
        )
        conn.commit()
        remaining = daily_limit - (ip_count + 1)
        return remaining, daily_limit
    except CoachQuotaExceeded:
        raise
    except CoachQuotaUnavailable:
        raise
    except Exception as exc:
        if conn is not None:
            try:
                conn.rollback()
            except Exception:
                pass
        raise CoachQuotaUnavailable("coach_unavailable") from exc
    finally:
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass
