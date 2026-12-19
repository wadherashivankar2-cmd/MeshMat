"""MeshMat Access, Teams, and Roles Service

Implements the complete access layer per BLUEPRINT.md Section 4A & 12:
- SQLite access store in data/access.db (standard library sqlite3) for teams, members, sessions, join attempts.
- Team-code access with roles (Owner > Coach > Captain > Vice-captain > Player).
- All codes, recovery keys, and session tokens stored hashed (SHA-256).
- Rate-limited joins (per IP and per code) with generic errors on failure.
- Role hierarchy enforcement: grant/revoke strictly below actor's role.
- Owner protection: cannot be demoted or removed; ownership transfer only.
- Session persistence in SQLite with 30-day default expiry.
- Scoped graph access: teamId comes exclusively from verified sessions.
- Private report protection: author-only access, excluded from patterns.
- Demo team role switcher (permitted strictly for demo team).
- Roster management (add/remove players up to 40 players).
"""

from functools import lru_cache
import hashlib
import json
import os
import re
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from app import queries
from app.db.adapters import (
    DEFAULT_SQLITE_PATH,
    TursoConnection,
    is_turso_configured,
    resolve_sqlite_path,
)
from app.formats import normalize_match_format
from app.relate_client import RelateClient, get_relate_client
from app.schema import (
    MemberInfo,
    PlayerRole,
    PlayerStatus,
    ReportVisibility,
    Role,
    SessionData,
    TeamAccessInfo,
)


DEFAULT_DB_PATH = str(DEFAULT_SQLITE_PATH)

# Unambiguous alphabet (no 0, 1, I, O)
UNAMBIGUOUS_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
DEMO_TEAM_ID = "team_demo"
DEMO_TEAM_CODE = "DEMO2026"

ROLE_HIERARCHY: Dict[PlayerRole, int] = {
    PlayerRole.OWNER: 5,
    PlayerRole.COACH: 4,
    PlayerRole.CAPTAIN: 3,
    PlayerRole.VICE_CAPTAIN: 2,
    PlayerRole.PLAYER: 1,
}

ROLE_LIMITS: Dict[PlayerRole, Optional[int]] = {
    PlayerRole.OWNER: 1,
    PlayerRole.COACH: 3,
    PlayerRole.CAPTAIN: 1,
    PlayerRole.VICE_CAPTAIN: 2,
    PlayerRole.PLAYER: None,
}


# --- Exceptions ---

class AccessError(Exception):
    """Base exception for access and permission failures."""
    pass


class InvalidTeamCodeError(AccessError):
    """Raised when an invalid or nonexistent team code is provided."""
    pass


class RateLimitExceededError(AccessError):
    """Raised when join rate limit is exceeded."""
    pass


class PermissionDeniedError(AccessError):
    """Raised when an action violates role permissions."""
    pass


class RoleEscalationError(PermissionDeniedError):
    """Raised when an action attempts unauthorized role escalation."""
    pass


class NotFoundError(AccessError):
    """Raised when a team, member, or session is not found."""
    pass


class RosterLimitExceededError(AccessError):
    """Raised when adding a player exceeds the 40-player roster limit."""
    pass


# --- Helper Utilities ---

def normalize_code(code: str) -> str:
    """Strips hyphens, whitespace, and uppercases a team code."""
    return re.sub(r"[^A-Za-z0-9]", "", code).upper()


@lru_cache(maxsize=1)
def _load_demo_members() -> Tuple[Dict[str, Any], ...]:
    """Load seed/data/members.json once into memory."""
    members_file = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../seed/data/members.json"))
    if not os.path.exists(members_file):
        return ()
    with open(members_file, "r", encoding="utf-8") as f:
        data = json.load(f)
    return tuple(data) if isinstance(data, list) else ()


def hash_secret(secret: str) -> str:
    """Returns SHA-256 hash of a normalized secret string."""
    return hashlib.sha256(secret.encode("utf-8")).hexdigest()


def generate_team_code() -> str:
    """Generates an 8-character team code formatted as XXXX-XXXX using unambiguous characters."""
    part1 = "".join(secrets.choice(UNAMBIGUOUS_ALPHABET) for _ in range(4))
    part2 = "".join(secrets.choice(UNAMBIGUOUS_ALPHABET) for _ in range(4))
    return f"{part1}-{part2}"


def generate_recovery_key() -> str:
    """Generates a secure recovery key for team owners."""
    part1 = "".join(secrets.choice(UNAMBIGUOUS_ALPHABET) for _ in range(4))
    part2 = "".join(secrets.choice(UNAMBIGUOUS_ALPHABET) for _ in range(4))
    part3 = "".join(secrets.choice(UNAMBIGUOUS_ALPHABET) for _ in range(4))
    return f"RCV-{part1}-{part2}-{part3}"


# --- Access Store Database Manager ---

class AccessStore:
    """Manages the relational access database (Turso/libSQL in prod, local SQLite fallback)."""

    def __init__(self, db_path: Optional[str] = None):
        if db_path is not None:
            self.db_mode = "local_sqlite"
            self.db_path: Optional[str] = str(db_path)
            self._turso_url: Optional[str] = None
            self._turso_token: Optional[str] = None
        elif is_turso_configured():
            self.db_mode = "turso"
            self.db_path = None
            self._turso_url = os.getenv("TURSO_DATABASE_URL", "").strip()
            self._turso_token = os.getenv("TURSO_AUTH_TOKEN", "").strip()
        else:
            self.db_mode = "local_sqlite"
            self.db_path = resolve_sqlite_path(None)
            self._turso_url = None
            self._turso_token = None

        if self.db_mode == "local_sqlite" and self.db_path and self.db_path != ":memory:":
            parent = os.path.dirname(self.db_path)
            if parent:
                os.makedirs(parent, exist_ok=True)
        self._init_tables()
        self._ensure_demo_team()

    def get_connection(self) -> Any:
        if self.db_mode == "turso" and self._turso_url and self._turso_token:
            return TursoConnection(self._turso_url, self._turso_token)
        conn = sqlite3.connect(self.db_path or DEFAULT_DB_PATH, timeout=10)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        return conn

    def _init_tables(self) -> None:
        with self.get_connection() as conn:
            if self.db_mode == "local_sqlite" and self.db_path and self.db_path != ":memory:":
                conn.execute("PRAGMA journal_mode=WAL;")
            conn.executescript("""
                CREATE TABLE IF NOT EXISTS teams (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    code_hash TEXT NOT NULL,
                    recovery_key_hash TEXT NOT NULL,
                    format TEXT NOT NULL DEFAULT '11v11',
                    is_demo INTEGER DEFAULT 0,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS members (
                    id TEXT PRIMARY KEY,
                    team_id TEXT NOT NULL,
                    display_name TEXT NOT NULL,
                    role TEXT NOT NULL,
                    player_id TEXT,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY(team_id) REFERENCES teams(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS sessions (
                    token_hash TEXT PRIMARY KEY,
                    member_id TEXT NOT NULL,
                    team_id TEXT NOT NULL,
                    window_tier TEXT NOT NULL DEFAULT '30d',
                    expires_at TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY(member_id) REFERENCES members(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS join_attempts (
                    id INTEGER PRIMARY KEY,
                    ip_address TEXT NOT NULL,
                    code_hash TEXT NOT NULL,
                    success INTEGER NOT NULL,
                    attempted_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS llm_cache (
                    prompt_hash TEXT PRIMARY KEY,
                    extracted_json TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS llm_usage (
                    id INTEGER PRIMARY KEY,
                    session_id TEXT,
                    ip_address TEXT,
                    provider TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS team_chat_messages (
                    id TEXT PRIMARY KEY,
                    team_id TEXT NOT NULL,
                    sender_name TEXT NOT NULL,
                    sender_role TEXT NOT NULL,
                    text TEXT NOT NULL,
                    timestamp TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS team_weekly_logs (
                    id TEXT PRIMARY KEY,
                    team_id TEXT NOT NULL,
                    author_name TEXT NOT NULL,
                    author_role TEXT NOT NULL,
                    week_label TEXT NOT NULL,
                    sessions_completed INTEGER NOT NULL DEFAULT 1,
                    focus_area TEXT NOT NULL,
                    availability TEXT NOT NULL DEFAULT 'Available',
                    notes TEXT NOT NULL DEFAULT '',
                    timestamp TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS training_sessions (
                    id TEXT PRIMARY KEY,
                    team_id TEXT NOT NULL,
                    kind TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS player_weaknesses (
                    id TEXT PRIMARY KEY,
                    team_id TEXT NOT NULL,
                    player_id TEXT NOT NULL,
                    player_name TEXT NOT NULL,
                    position TEXT NOT NULL DEFAULT 'CM',
                    weakness_text TEXT NOT NULL,
                    matched_drill_id TEXT NOT NULL,
                    matched_drill_title TEXT NOT NULL,
                    timestamp TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'open'
                );

                CREATE TABLE IF NOT EXISTS player_availability (
                    team_id TEXT NOT NULL,
                    player_id TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'playing',
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (team_id, player_id)
                );

                CREATE TABLE IF NOT EXISTS coach_query_log (
                    id INTEGER PRIMARY KEY,
                    client_ip TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_teams_code_hash ON teams(code_hash);
                CREATE INDEX IF NOT EXISTS idx_teams_recovery_hash ON teams(recovery_key_hash);
                CREATE INDEX IF NOT EXISTS idx_join_ip ON join_attempts(ip_address, attempted_at);
                CREATE INDEX IF NOT EXISTS idx_join_code ON join_attempts(code_hash, attempted_at);
                CREATE INDEX IF NOT EXISTS idx_members_team ON members(team_id);
                CREATE INDEX IF NOT EXISTS idx_members_team_player ON members(team_id, player_id);
                CREATE INDEX IF NOT EXISTS idx_members_team_role ON members(team_id, role);
                CREATE INDEX IF NOT EXISTS idx_sessions_member ON sessions(member_id);
                CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
                CREATE INDEX IF NOT EXISTS idx_llm_usage_session ON llm_usage(session_id, created_at);
                CREATE INDEX IF NOT EXISTS idx_llm_usage_ip ON llm_usage(ip_address, created_at);
                CREATE INDEX IF NOT EXISTS idx_llm_usage_daily ON llm_usage(created_at);
                CREATE INDEX IF NOT EXISTS idx_team_chat_team_ts ON team_chat_messages(team_id, timestamp);
                CREATE INDEX IF NOT EXISTS idx_weekly_logs_team_ts ON team_weekly_logs(team_id, timestamp);
                CREATE INDEX IF NOT EXISTS idx_training_sessions_team ON training_sessions(team_id, kind, updated_at);
                CREATE INDEX IF NOT EXISTS idx_player_weaknesses_team ON player_weaknesses(team_id, timestamp);
                CREATE INDEX IF NOT EXISTS idx_player_availability_team ON player_availability(team_id, updated_at);
                CREATE INDEX IF NOT EXISTS idx_coach_query_log_created_at ON coach_query_log(created_at);
                CREATE INDEX IF NOT EXISTS idx_coach_query_log_ip_created_at ON coach_query_log(client_ip, created_at);
            """)
            # Migrate existing teams/sessions tables if format or window_tier columns are missing
            team_cols = [r["name"] for r in conn.execute("SELECT name FROM pragma_table_info('teams')").fetchall()]
            if "format" not in team_cols:
                conn.execute("ALTER TABLE teams ADD COLUMN format TEXT NOT NULL DEFAULT '11v11'")
            cols = [r["name"] for r in conn.execute("SELECT name FROM pragma_table_info('sessions')").fetchall()]
            if "window_tier" not in cols:
                conn.execute("ALTER TABLE sessions ADD COLUMN window_tier TEXT NOT NULL DEFAULT '30d'")
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_sessions_window_expires ON sessions(window_tier, expires_at, token_hash);"
            )

    def _ensure_demo_team(self) -> None:
        """Seeds the demo team and its roles into SQLite if not already present."""
        with self.get_connection() as conn:
            row = conn.execute("SELECT id FROM teams WHERE id = ?", (DEMO_TEAM_ID,)).fetchone()
            if row is not None:
                return

            now = datetime.now(timezone.utc).isoformat()
            demo_code_hash = hash_secret(normalize_code(DEMO_TEAM_CODE))
            demo_rec_hash = hash_secret(hash_secret("DEMO_RECOVERY_KEY"))

            conn.execute("""
                INSERT OR IGNORE INTO teams (id, name, code_hash, recovery_key_hash, is_demo, created_at)
                VALUES (?, ?, ?, ?, 1, ?)
            """, (DEMO_TEAM_ID, "MeshMat World XI", demo_code_hash, demo_rec_hash, now))

            # Load members from cached seed data if available
            members_data = _load_demo_members()
            if members_data:
                rows_to_insert = [
                    (m["id"], DEMO_TEAM_ID, m["name"], m["role"], m.get("playerId"), now)
                    for m in members_data
                ]
                if hasattr(conn, "executemany"):
                    conn.executemany("""
                        INSERT OR IGNORE INTO members (id, team_id, display_name, role, player_id, created_at)
                        VALUES (?, ?, ?, ?, ?, ?)
                    """, rows_to_insert)
                else:
                    for params in rows_to_insert:
                        conn.execute("""
                            INSERT OR IGNORE INTO members (id, team_id, display_name, role, player_id, created_at)
                            VALUES (?, ?, ?, ?, ?, ?)
                        """, params)
            else:
                conn.execute("""
                    INSERT OR IGNORE INTO members (id, team_id, display_name, role, player_id, created_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                """, ("mem_owner", DEMO_TEAM_ID, "David Sterling", PlayerRole.OWNER.value, "ply_04", now))
            conn.commit()


# Global default store singleton
_default_store: Optional[AccessStore] = None


def get_access_store(db_path: Optional[str] = None) -> AccessStore:
    global _default_store
    if db_path is not None:
        return AccessStore(db_path=db_path)
    if _default_store is None:
        _default_store = AccessStore()
    return _default_store


def reset_access_store() -> None:
    """Reset the global AccessStore singleton (primarily for tests)."""
    global _default_store
    _default_store = None


# --- Permissions & Role Hierarchy Service ---

class AccessService:
    """Core service managing teams, authentication, role hierarchy, and authorization."""

    def __init__(self, store: Optional[AccessStore] = None, relate_client: Optional[RelateClient] = None):
        self.store = store or get_access_store()
        self.relate_client = relate_client or get_relate_client()

    # --- Permission Checks ---

    @staticmethod
    def can_view_leaders_reports(role: PlayerRole) -> bool:
        """Leaders reports names are visible to Owner, Coach, Captain, Vice-captain."""
        return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[PlayerRole.VICE_CAPTAIN]

    @staticmethod
    def can_edit_lineup(role: PlayerRole) -> bool:
        """Lineup & formation editing: Owner, Coach, Captain, Vice-captain."""
        return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[PlayerRole.VICE_CAPTAIN]

    @staticmethod
    def can_add_players(role: PlayerRole) -> bool:
        """Adding roster players: Owner, Coach, Captain, Vice-captain."""
        return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[PlayerRole.VICE_CAPTAIN]

    @staticmethod
    def can_remove_players(role: PlayerRole) -> bool:
        """Removing roster players: Owner, Coach, Captain."""
        return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[PlayerRole.CAPTAIN]

    @staticmethod
    def can_create_assign_fragments(role: PlayerRole) -> bool:
        """Action fragment creation/assignment: Owner, Coach, Captain, Vice-captain."""
        return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[PlayerRole.VICE_CAPTAIN]

    @staticmethod
    def can_rotate_code(role: PlayerRole) -> bool:
        """Team code rotation: Owner, Coach."""
        return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[PlayerRole.COACH]

    @staticmethod
    def can_transfer_ownership(role: PlayerRole) -> bool:
        """Ownership transfer: Owner only."""
        return role == PlayerRole.OWNER

    @staticmethod
    def can_delete_team(role: PlayerRole) -> bool:
        """Team deletion: Owner only."""
        return role == PlayerRole.OWNER

    @staticmethod
    def can_grant_role(actor_role: PlayerRole, target_role: PlayerRole, current_member_role: PlayerRole) -> bool:
        """
        Validates role modification according to Blueprint Section 4A:
        - Target role must be strictly below actor's role.
        - Member being modified must currently be strictly below actor's role.
        - Nobody can grant or revoke Owner (ownership moves only by explicit transfer).
        - Nobody can change someone at or above their own level.
        """
        # Nobody can grant or modify to Owner
        if target_role == PlayerRole.OWNER or current_member_role == PlayerRole.OWNER:
            return False

        # Actor must be strictly higher rank than target role
        if ROLE_HIERARCHY[target_role] >= ROLE_HIERARCHY[actor_role]:
            return False

        # Actor must be strictly higher rank than member's current role
        if ROLE_HIERARCHY[current_member_role] >= ROLE_HIERARCHY[actor_role]:
            return False

        return True

    def get_team_info(self, team_id: str) -> Optional[Dict[str, Any]]:
        """Fetch team record including format from the relational store."""
        with self.store.get_connection() as conn:
            row = conn.execute(
                "SELECT id, name, code_hash, format, is_demo, created_at FROM teams WHERE id = ?",
                (team_id,),
            ).fetchone()
            if row is None:
                return None
            return {
                "id": row["id"],
                "name": row["name"],
                "code_hash": row["code_hash"],
                "is_demo": bool(row["is_demo"]),
                "format": normalize_match_format(row["format"] if "format" in row.keys() else "11v11"),
                "created_at": row["created_at"],
            }

    def get_member_info(self, member_id: str) -> Optional[Dict[str, Any]]:
        """Fetch member record from the relational store."""
        with self.store.get_connection() as conn:
            row = conn.execute(
                "SELECT id, team_id, display_name, role, player_id, created_at FROM members WHERE id = ?",
                (member_id,),
            ).fetchone()
            if row is None:
                return None
            return {
                "id": row["id"],
                "team_id": row["team_id"],
                "display_name": row["display_name"],
                "role": row["role"],
                "player_id": row["player_id"],
                "created_at": row["created_at"],
            }

    # --- Rate Limiting ---

    def _check_rate_limit(self, conn: Any, ip_address: str, code_hash: str) -> None:
        """Enforces join rate limits: max 5 failed attempts per IP, max 10 per code in 15 mins."""
        cutoff = (datetime.now(timezone.utc) - timedelta(minutes=15)).isoformat()

        ip_fails = conn.execute("""
            SELECT count(*) FROM join_attempts
            WHERE ip_address = ? AND success = 0 AND attempted_at >= ?
        """, (ip_address, cutoff)).fetchone()[0]

        if ip_fails >= 5:
            raise RateLimitExceededError("Too many failed join attempts from your IP. Please try again in 15 minutes.")

        code_fails = conn.execute("""
            SELECT count(*) FROM join_attempts
            WHERE code_hash = ? AND success = 0 AND attempted_at >= ?
        """, (code_hash, cutoff)).fetchone()[0]

        if code_fails >= 10:
            raise RateLimitExceededError("Too many failed attempts for this team code. Rate limit enforced.")

    def _record_join_attempt(self, conn: Any, ip_address: str, code_hash: str, success: bool) -> None:
        now = datetime.now(timezone.utc).isoformat()
        conn.execute("""
            INSERT INTO join_attempts (ip_address, code_hash, success, attempted_at)
            VALUES (?, ?, ?, ?)
        """, (ip_address, code_hash, 1 if success else 0, now))

    # --- Team Lifecycle ---

    def create_team(
        self,
        team_name: str,
        owner_display_name: str,
        format_str: str = "11v11",
        player_id: Optional[str] = None,
    ) -> Tuple[TeamAccessInfo, MemberInfo, str, str, str]:
        """
        Creates a new team. Creator becomes Owner.
        Returns: (team_info, owner_member, raw_team_code, raw_recovery_key, session_token).
        """
        raw_code = generate_team_code()
        raw_recovery_key = generate_recovery_key()
        code_hash = hash_secret(normalize_code(raw_code))
        recovery_key_hash = hash_secret(raw_recovery_key)

        now = datetime.now(timezone.utc).isoformat()
        team_id = f"team_{secrets.token_hex(4)}"
        member_id = f"mem_{secrets.token_hex(4)}"
        normalized_format = normalize_match_format(format_str)

        # 1. Insert into SQLite
        with self.store.get_connection() as conn:
            conn.execute("""
                INSERT INTO teams (id, name, code_hash, recovery_key_hash, format, is_demo, created_at)
                VALUES (?, ?, ?, ?, ?, 0, ?)
            """, (team_id, team_name, code_hash, recovery_key_hash, normalized_format, now))

            conn.execute("""
                INSERT INTO members (id, team_id, display_name, role, player_id, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (member_id, team_id, owner_display_name, PlayerRole.OWNER.value, player_id, now))

        # 2. Sync Team node into Relate graph
        try:
            self.relate_client.execute(queries.MERGE_TEAM, {
                "id": team_id,
                "name": team_name,
                "code": normalize_code(raw_code),
                "format": normalized_format,
                "createdAt": now,
            })
        except Exception:
            pass

        # 3. Create Session
        token = self._create_session(member_id, team_id)

        team_info = TeamAccessInfo(
            id=team_id,
            name=team_name,
            code=raw_code,
            recovery_key=raw_recovery_key,
            is_demo=False,
            format=normalized_format,
            created_at=now,
        )
        member_info = MemberInfo(
            id=member_id,
            team_id=team_id,
            display_name=owner_display_name,
            role=PlayerRole.OWNER,
            player_id=player_id,
            created_at=now,
        )

        return team_info, member_info, raw_code, raw_recovery_key, token

    def join_team_with_code(
        self,
        code: str,
        display_name: str,
        ip_address: str,
        claim_player_id: Optional[str] = None,
        new_player_data: Optional[Dict[str, Any]] = None,
    ) -> Tuple[MemberInfo, str]:
        """
        Joins an existing team with code. New member starts with Player role.
        Rate-limited per IP and per code hash.
        Returns: (member_info, session_token).
        """
        normalized = normalize_code(code)
        code_hash = hash_secret(normalized)

        with self.store.get_connection() as conn:
            # Check rate limit before validating
            self._check_rate_limit(conn, ip_address, code_hash)

            team_row = conn.execute("SELECT * FROM teams WHERE code_hash = ?", (code_hash,)).fetchone()
            if team_row is None:
                self._record_join_attempt(conn, ip_address, code_hash, success=False)
                conn.commit()
                raise InvalidTeamCodeError("Invalid team code.")

            self._record_join_attempt(conn, ip_address, code_hash, success=True)
            team_id = team_row["id"]
            member_id = f"mem_{secrets.token_hex(4)}"
            now = datetime.now(timezone.utc).isoformat()
            assigned_player_id = None

            # Handle player claim or creation
            if claim_player_id:
                # Check if already claimed
                claimed = conn.execute(
                    "SELECT id FROM members WHERE team_id = ? AND player_id = ?",
                    (team_id, claim_player_id)
                ).fetchone()
                if claimed is not None:
                    raise AccessError(f"Player '{claim_player_id}' is already claimed by another member.")
                assigned_player_id = claim_player_id

                # Update memberId in Relate graph
                try:
                    self.relate_client.execute(queries.CLAIM_PLAYER, {
                        "playerId": claim_player_id,
                        "teamId": team_id,
                        "memberId": member_id,
                    })
                except Exception:
                    pass

            elif new_player_data:
                # Add player to graph
                player_node = self.add_player_to_roster(
                    actor_role=PlayerRole.OWNER,  # internal bypass for self-registration
                    team_id=team_id,
                    name=new_player_data.get("name", display_name),
                    number=new_player_data.get("number", 99),
                    position=new_player_data.get("position", "SUB"),
                    status=new_player_data.get("status", "bench"),
                    playing=new_player_data.get("playing", True),
                    member_id=member_id,
                )
                assigned_player_id = player_node["id"]

            conn.execute("""
                INSERT INTO members (id, team_id, display_name, role, player_id, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (member_id, team_id, display_name, PlayerRole.PLAYER.value, assigned_player_id, now))

        token = self._create_session(member_id, team_id)
        member_info = MemberInfo(
            id=member_id,
            team_id=team_id,
            display_name=display_name,
            role=PlayerRole.PLAYER,
            player_id=assigned_player_id,
            created_at=now,
        )
        return member_info, token

    def recover_owner_access(self, recovery_key: str, new_display_name: Optional[str] = None) -> Tuple[MemberInfo, str]:
        """Owner recovery on a new device using the one-time recovery key."""
        rec_hash = hash_secret(recovery_key.strip())

        with self.store.get_connection() as conn:
            team_row = conn.execute("SELECT * FROM teams WHERE recovery_key_hash = ?", (rec_hash,)).fetchone()
            if team_row is None:
                raise NotFoundError("Invalid recovery key.")

            team_id = team_row["id"]
            owner_row = conn.execute(
                "SELECT * FROM members WHERE team_id = ? AND role = ?",
                (team_id, PlayerRole.OWNER.value)
            ).fetchone()
            if owner_row is None:
                raise NotFoundError("No Owner found for this team.")

            member_id = owner_row["id"]
            if new_display_name:
                conn.execute("UPDATE members SET display_name = ? WHERE id = ?", (new_display_name, member_id))
                display_name = new_display_name
            else:
                display_name = owner_row["display_name"]

        token = self._create_session(member_id, team_id)
        return MemberInfo(
            id=member_id,
            team_id=team_id,
            display_name=display_name,
            role=PlayerRole.OWNER,
            player_id=owner_row["player_id"],
            created_at=owner_row["created_at"],
        ), token

    def rotate_team_code(self, actor_session: SessionData) -> str:
        """
        Rotates team code. Requires Owner or Coach role.
        Immediately invalidates the old code; existing sessions remain valid.
        """
        if not self.can_rotate_code(actor_session.role):
            raise PermissionDeniedError("Only Owner and Coach roles can rotate the team code.")

        new_code = generate_team_code()
        new_code_hash = hash_secret(normalize_code(new_code))

        with self.store.get_connection() as conn:
            conn.execute("UPDATE teams SET code_hash = ? WHERE id = ?", (new_code_hash, actor_session.team_id))

        # Update in Relate graph
        try:
            self.relate_client.execute(
                "MATCH (t:Team {id: $teamId}) SET t.code = $code",
                {"teamId": actor_session.team_id, "code": normalize_code(new_code)}
            )
        except Exception:
            pass

        return new_code

    # --- Role Management & Hierarchy Enforcement ---

    def change_member_role(
        self,
        actor_session: SessionData,
        target_member_id: str,
        new_role: PlayerRole,
    ) -> MemberInfo:
        """
        Changes a member's role respecting the strict hierarchy rules:
        - Target role must be strictly below actor's role.
        - Target member's current role must be strictly below actor's role.
        - Role limits (1 Owner, <=3 Coaches, 1 Captain, <=2 VCs) enforced.
        """
        with self.store.get_connection() as conn:
            target_row = conn.execute(
                "SELECT * FROM members WHERE id = ? AND team_id = ?",
                (target_member_id, actor_session.team_id)
            ).fetchone()
            if target_row is None:
                raise NotFoundError(f"Member '{target_member_id}' not found in team.")

            current_target_role = PlayerRole(target_row["role"])

            if not self.can_grant_role(actor_session.role, new_role, current_target_role):
                raise RoleEscalationError(
                    f"Permission denied: {actor_session.role.value} cannot change {current_target_role.value} to {new_role.value}. "
                    "You may only grant roles strictly below your own, and only to members strictly below your own role."
                )

            # Enforce role limits
            limit = ROLE_LIMITS.get(new_role)
            if limit is not None:
                current_count = conn.execute(
                    "SELECT count(*) FROM members WHERE team_id = ? AND role = ?",
                    (actor_session.team_id, new_role.value)
                ).fetchone()[0]
                if current_count >= limit:
                    raise AccessError(f"Team role limit reached: maximum {limit} {new_role.value}(s) permitted.")

            conn.execute("UPDATE members SET role = ? WHERE id = ?", (new_role.value, target_member_id))

            updated_row = conn.execute("SELECT * FROM members WHERE id = ?", (target_member_id,)).fetchone()
            return MemberInfo(
                id=updated_row["id"],
                team_id=updated_row["team_id"],
                display_name=updated_row["display_name"],
                role=PlayerRole(updated_row["role"]),
                player_id=updated_row["player_id"],
                created_at=updated_row["created_at"],
            )

    def transfer_ownership(self, actor_session: SessionData, target_member_id: str) -> Tuple[MemberInfo, MemberInfo]:
        """
        Transfers Owner role to a target member.
        Only current Owner can transfer ownership. Former Owner becomes Coach.
        """
        if not self.can_transfer_ownership(actor_session.role):
            raise PermissionDeniedError("Only the Owner can transfer ownership.")

        with self.store.get_connection() as conn:
            target_row = conn.execute(
                "SELECT * FROM members WHERE id = ? AND team_id = ?",
                (target_member_id, actor_session.team_id)
            ).fetchone()
            if target_row is None:
                raise NotFoundError(f"Target member '{target_member_id}' not found.")

            # Demote old owner to Coach, promote target to Owner
            conn.execute("UPDATE members SET role = ? WHERE id = ?", (PlayerRole.COACH.value, actor_session.member_id))
            conn.execute("UPDATE members SET role = ? WHERE id = ?", (PlayerRole.OWNER.value, target_member_id))

            old_owner_row = conn.execute("SELECT * FROM members WHERE id = ?", (actor_session.member_id,)).fetchone()
            new_owner_row = conn.execute("SELECT * FROM members WHERE id = ?", (target_member_id,)).fetchone()

        new_owner = MemberInfo(
            id=new_owner_row["id"],
            team_id=new_owner_row["team_id"],
            display_name=new_owner_row["display_name"],
            role=PlayerRole.OWNER,
            player_id=new_owner_row["player_id"],
            created_at=new_owner_row["created_at"],
        )
        demoted_owner = MemberInfo(
            id=old_owner_row["id"],
            team_id=old_owner_row["team_id"],
            display_name=old_owner_row["display_name"],
            role=PlayerRole.COACH,
            player_id=old_owner_row["player_id"],
            created_at=old_owner_row["created_at"],
        )
        return new_owner, demoted_owner

    def remove_member(self, actor_session: SessionData, target_member_id: str) -> None:
        """Removes a member from the team. Nobody can remove the Owner."""
        with self.store.get_connection() as conn:
            target_row = conn.execute(
                "SELECT * FROM members WHERE id = ? AND team_id = ?",
                (target_member_id, actor_session.team_id)
            ).fetchone()
            if target_row is None:
                raise NotFoundError(f"Member '{target_member_id}' not found.")

            target_role = PlayerRole(target_row["role"])
            if target_role == PlayerRole.OWNER:
                raise PermissionDeniedError("Nobody can remove or demote the Owner.")

            if ROLE_HIERARCHY[target_role] >= ROLE_HIERARCHY[actor_session.role]:
                raise PermissionDeniedError(f"{actor_session.role.value} cannot remove {target_role.value}.")

            # Unclaim player in graph
            if target_row["player_id"]:
                try:
                    self.relate_client.execute(queries.UNCLAIM_PLAYER, {
                        "playerId": target_row["player_id"],
                        "teamId": actor_session.team_id,
                    })
                except Exception:
                    pass

            # Revoke all sessions & delete member
            conn.execute("DELETE FROM sessions WHERE member_id = ?", (target_member_id,))
            conn.execute("DELETE FROM members WHERE id = ?", (target_member_id,))

    # --- Demo Team Role Switcher ---

    def switch_demo_role(self, session_token: str, new_role: PlayerRole) -> SessionData:
        """
        Allows judges and testers to switch active roles on the DEMO team only.
        Raises PermissionDeniedError on non-demo teams.
        """
        session = self.verify_session(session_token)
        if not session.is_demo and session.team_id != DEMO_TEAM_ID:
            raise PermissionDeniedError("Role switching is strictly permitted only on the public demo team.")

        with self.store.get_connection() as conn:
            conn.execute("UPDATE members SET role = ? WHERE id = ?", (new_role.value, session.member_id))

        return self.verify_session(session_token)

    # --- Roster Management (Up to 40 Players) ---

    def add_player_to_roster(
        self,
        actor_role: PlayerRole,
        team_id: str,
        name: str,
        number: int,
        position: str,
        status: str = "starter",
        playing: bool = True,
        member_id: Optional[str] = None,
        preferred_foot: Optional[str] = None,
        can_also_play: Optional[List[str]] = None,
        avatar_url: Optional[str] = None,
        strengths: Optional[List[str]] = None,
        weaknesses: Optional[List[str]] = None,
        leadership_role: Optional[str] = None,
        significant_factor: Optional[str] = None,
        pitch_x: Optional[float] = None,
        pitch_y: Optional[float] = None,
        slot_id: Optional[str] = None,
        slot_label: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Adds a new player to the team roster (up to 40 players).
        Enforces permission (Owner, Coach, Captain, Vice-captain).
        """
        if not self.can_add_players(actor_role):
            raise PermissionDeniedError(f"Role '{actor_role.value}' does not have permission to add players.")

        # Check total count in Relate graph
        roster_rows = self.relate_client.execute(queries.COUNT_TEAM_ROSTER, {"teamId": team_id})
        count = roster_rows[0]["count"] if roster_rows else 0
        if count >= 40:
            raise RosterLimitExceededError("Roster has reached the maximum capacity of 40 players.")

        player_id = f"ply_{secrets.token_hex(4)}"
        player_params = queries.build_player_params({
            "id": player_id,
            "teamId": team_id,
            "memberId": member_id,
            "name": name,
            "number": number,
            "position": position,
            "status": status,
            "playing": playing,
            "preferredFoot": preferred_foot,
            "canAlsoPlay": can_also_play,
            "avatarUrl": avatar_url,
            "strengths": strengths,
            "weaknesses": weaknesses,
            "leadershipRole": leadership_role,
            "significantFactor": significant_factor,
            "pitchX": pitch_x,
            "pitchY": pitch_y,
            "slotId": slot_id,
            "slotLabel": slot_label,
        })
        self.relate_client.execute(queries.MERGE_PLAYER, player_params)
        self.relate_client.execute(queries.MERGE_TEAM_PLAYER_EDGE, {
            "teamId": team_id,
            "playerId": player_id,
        })

        return player_params

    def remove_player_from_roster(self, actor_session: SessionData, player_id: str) -> None:
        """
        Removes a player from the roster.
        Enforces permission (Owner, Coach, Captain). Vice-captains and Players cannot remove players.
        """
        if not self.can_remove_players(actor_session.role):
            raise PermissionDeniedError(f"Role '{actor_session.role.value}' does not have permission to remove players.")

        # 1. Unclaim in SQLite
        with self.store.get_connection() as conn:
            conn.execute("UPDATE members SET player_id = NULL WHERE team_id = ? AND player_id = ?",
                         (actor_session.team_id, player_id))

        # 2. Detach delete in Relate graph
        self.relate_client.execute(queries.DELETE_PLAYER, {
            "playerId": player_id,
            "teamId": actor_session.team_id,
        })

    # --- Session Management (Time-Windowed Buckets: 2h hot vs 30d warm) ---

    @staticmethod
    def _resolve_window_tier(token: Optional[str] = None, window_tier: Optional[str] = None) -> Tuple[str, timedelta]:
        if window_tier == "2h" or (token and token.startswith("mm_2h_")):
            return "2h", timedelta(hours=2)
        return "30d", timedelta(days=30)

    def _create_session(self, member_id: str, team_id: str, window_tier: str = "30d") -> str:
        tier, delta = self._resolve_window_tier(window_tier=window_tier)
        raw_token = f"mm_{tier}_{secrets.token_urlsafe(24)}"
        token_hash = hash_secret(raw_token)
        now = datetime.now(timezone.utc)
        expires_at = (now + delta).isoformat()

        with self.store.get_connection() as conn:
            conn.execute("""
                INSERT INTO sessions (token_hash, member_id, team_id, window_tier, expires_at, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (token_hash, member_id, team_id, tier, expires_at, now.isoformat()))

        # Mirror active window link in Relate graph (best-effort)
        try:
            self.relate_client.execute(queries.MERGE_SESSION_WINDOW, {
                "teamId": team_id,
                "windowId": f"win_{tier}_{token_hash[:12]}",
                "windowTier": tier,
                "memberId": member_id,
                "expiresAt": expires_at,
                "createdAt": now.isoformat(),
            })
        except Exception:
            pass

        return raw_token

    def create_windowed_session(self, member_id: str, team_id: str, window_tier: str = "30d") -> Dict[str, Any]:
        """Creates a new session in either the hot 2h bucket or warm 30d bucket."""
        tier, delta = self._resolve_window_tier(window_tier=window_tier)
        token = self._create_session(member_id, team_id, window_tier=tier)
        expires_at = (datetime.now(timezone.utc) + delta).isoformat()
        return {"token": token, "window_tier": tier, "expires_at": expires_at}

    def prune_expired_sessions(self, window_tier: Optional[str] = None) -> int:
        """Prunes expired sessions from the specified bucket (or all buckets)."""
        now = datetime.now(timezone.utc).isoformat()
        with self.store.get_connection() as conn:
            if window_tier in ("2h", "30d"):
                cur = conn.execute(
                    "DELETE FROM sessions WHERE window_tier = ? AND expires_at <= ?",
                    (window_tier, now),
                )
            else:
                cur = conn.execute("DELETE FROM sessions WHERE expires_at <= ?", (now,))
            return cur.rowcount

    def verify_session(self, token: str) -> SessionData:
        """Verifies session token strictly within its active time-windowed bucket."""
        token_hash = hash_secret(token)
        now = datetime.now(timezone.utc).isoformat()
        has_prefix = token.startswith("mm_2h_") or token.startswith("mm_30d_")
        tier = "2h" if token.startswith("mm_2h_") else "30d"

        with self.store.get_connection() as conn:
            if has_prefix:
                row = conn.execute("""
                    SELECT s.token_hash, s.member_id, s.team_id, s.window_tier, s.expires_at,
                           m.display_name, m.role, m.player_id,
                           t.is_demo, t.format
                    FROM sessions s
                    JOIN members m ON s.member_id = m.id
                    JOIN teams t ON s.team_id = t.id
                    WHERE s.window_tier = ? AND s.expires_at > ? AND s.token_hash = ?
                """, (tier, now, token_hash)).fetchone()
            else:
                row = conn.execute("""
                    SELECT s.token_hash, s.member_id, s.team_id, s.window_tier, s.expires_at,
                           m.display_name, m.role, m.player_id,
                           t.is_demo, t.format
                    FROM sessions s
                    JOIN members m ON s.member_id = m.id
                    JOIN teams t ON s.team_id = t.id
                    WHERE s.expires_at > ? AND s.token_hash = ?
                """, (now, token_hash)).fetchone()

            if row is None:
                raise NotFoundError("Invalid or expired session.")

            return SessionData(
                token=token,
                member_id=row["member_id"],
                team_id=row["team_id"],
                display_name=row["display_name"],
                role=PlayerRole(row["role"]),
                player_id=row["player_id"],
                is_demo=bool(row["is_demo"]),
                format=normalize_match_format(row["format"] if "format" in row.keys() else "11v11"),
            )

    def revoke_session(self, token: str) -> None:
        token_hash = hash_secret(token)
        with self.store.get_connection() as conn:
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))

    # --- Report Privacy Filter ---

    def filter_reports_for_session(
        self,
        reports: List[Dict[str, Any]],
        session: SessionData,
    ) -> List[Dict[str, Any]]:
        """
        Applies strict Blueprint Section 4A & 4B privacy filtering:
        - Private reports: returned ONLY if author is the session member / player.
        - Leaders reports: returned to all team members, but author name/number masked as 'Teammate'
          for members below Vice-captain rank.
        - Team reports: visible in full to all members of the team.
        """
        filtered = []
        is_leader = self.can_view_leaders_reports(session.role)

        for rep in reports:
            # Multi-tenant isolation: report must belong to member's team
            if rep.get("teamId") != session.team_id:
                continue

            vis = rep.get("visibility", ReportVisibility.TEAM.value)

            # Private reports: strictly author only
            if vis == ReportVisibility.PRIVATE.value:
                author_player_id = rep.get("playerId")
                if author_player_id and author_player_id == session.player_id:
                    filtered.append(rep)
                continue

            # Leaders reports: masked for non-leaders
            if vis == ReportVisibility.LEADERS.value and not is_leader:
                masked_rep = dict(rep)
                masked_rep["playerName"] = "Teammate"
                masked_rep["playerNumber"] = 0
                filtered.append(masked_rep)
                continue

            # Team reports & Leaders reports for leaders
            filtered.append(rep)

        return filtered

    # --- Matchday Squad Availability ---

    VALID_AVAILABILITY_STATUSES = ("playing", "sub", "out")

    def get_team_availability(self, team_id: str) -> List[Dict[str, Any]]:
        """Returns persisted matchday availability statuses for a team."""
        with self.store.get_connection() as conn:
            rows = conn.execute(
                """
                SELECT player_id, status, updated_at
                FROM player_availability
                WHERE team_id = ?
                ORDER BY updated_at DESC, player_id ASC
                """,
                (team_id,),
            ).fetchall()
            return [
                {
                    "playerId": r["player_id"],
                    "status": r["status"],
                    "updatedAt": r["updated_at"],
                }
                for r in rows
            ]

    def set_player_availability(
        self,
        team_id: str,
        player_id: str,
        availability_status: str,
    ) -> Dict[str, Any]:
        """Upserts a player's matchday availability ('playing' | 'sub' | 'out')."""
        clean_pid = player_id.strip()
        if not clean_pid:
            raise ValueError("player_id must not be empty")
        clean_status = availability_status.strip().lower()
        if clean_status not in self.VALID_AVAILABILITY_STATUSES:
            raise ValueError("availability status must be 'playing', 'sub', or 'out'")

        now = datetime.now(timezone.utc).isoformat()
        with self.store.get_connection() as conn:
            conn.execute(
                """
                INSERT INTO player_availability (team_id, player_id, status, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(team_id, player_id) DO UPDATE SET
                    status = excluded.status,
                    updated_at = excluded.updated_at
                """,
                (team_id, clean_pid, clean_status, now),
            )

        return {
            "playerId": clean_pid,
            "status": clean_status,
            "updatedAt": now,
        }
