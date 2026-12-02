"""MeshMat Scalable Storage & Graph Adapter Layer

Encapsulates:
- Relational persistence: SQLite (local) / PostgreSQL (cloud via DATABASE_URL)
- Graph execution: Relate local engine / Neo4j AuraDB (via NEO4J_URI)

Both adapters expose a unified interface so the rest of the application
can swap backends by changing env vars without touching business logic.
Health status for both is exposed via /api/health.

Architecture rule: This module is the ONLY place that selects between
backends. Routes and services call get_graph_adapter() / get_db_adapter().
"""

import os
import sqlite3
import threading
import time
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any, Dict, List, Optional

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_SQLITE_PATH = REPO_ROOT / "data" / "runtime" / "access.db"


def resolve_sqlite_path(db_path: Optional[str] = None) -> str:
    """Resolve the SQLite path independently of current working directory."""
    if db_path is not None:
        return str(db_path)
    env_path = os.getenv("ACCESS_DB_PATH") or os.getenv("SQLITE_DB_PATH")
    if env_path:
        return env_path
    return str(DEFAULT_SQLITE_PATH)


# ---------------------------------------------------------------------------
# Abstract base interfaces
# ---------------------------------------------------------------------------

class GraphAdapter(ABC):
    """Unified interface for graph database execution (Relate or Neo4j AuraDB)."""

    @abstractmethod
    def execute(self, cypher: str, params: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        """Execute a Cypher query and return rows as list-of-dicts."""

    @abstractmethod
    def health(self) -> Dict[str, Any]:
        """Return health status dict."""

    @property
    @abstractmethod
    def backend_name(self) -> str:
        """Human-readable backend identifier."""


class RelationalAdapter(ABC):
    """Unified interface for relational persistence (SQLite or PostgreSQL)."""

    @abstractmethod
    def execute(self, sql: str, params: tuple = ()) -> List[Dict[str, Any]]:
        """Execute SQL and return rows as list-of-dicts."""

    @abstractmethod
    def execute_write(self, sql: str, params: tuple = ()) -> int:
        """Execute INSERT/UPDATE/DELETE, return rowcount."""

    @abstractmethod
    def health(self) -> Dict[str, Any]:
        """Return health status dict."""

    @property
    @abstractmethod
    def backend_name(self) -> str:
        """Human-readable backend identifier."""


# ---------------------------------------------------------------------------
# Graph adapters
# ---------------------------------------------------------------------------

class RelateGraphAdapter(GraphAdapter):
    """Wraps the existing RelateClient singleton.

    Uses the already-initialized relate_client rather than creating
    a second connection, satisfying the single-worker thread model.
    """

    def __init__(self):
        self._lock = threading.Lock()
        self._last_ok = False

    def execute(self, cypher: str, params: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        from app.relate_client import get_relate_client
        client = get_relate_client()
        try:
            result = client.execute(cypher, params or {})
            self._last_ok = True
            return result if isinstance(result, list) else []
        except Exception as exc:
            self._last_ok = False
            raise exc

    def health(self) -> Dict[str, Any]:
        from app.relate_client import get_relate_client
        client = get_relate_client()
        try:
            result = client.execute("MATCH (n) RETURN count(n) AS c LIMIT 1")
            self._last_ok = True
            return {
                "backend": "relate_local",
                "status": "ok",
                "connected": client.is_connected,
                "node_count_check": result[0].get("c", 0) if result else 0,
            }
        except Exception as exc:
            self._last_ok = False
            return {"backend": "relate_local", "status": "error", "error": str(exc)}

    @property
    def backend_name(self) -> str:
        return "relate_local"


class Neo4jAuraGraphAdapter(GraphAdapter):
    """Connects to Neo4j AuraDB via neo4j Python driver.

    Only instantiated when NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD are set.
    Falls back to RelateGraphAdapter otherwise.
    """

    def __init__(self, uri: str, user: str, password: str):
        self._uri = uri
        self._user = user
        self._password = password
        self._driver = None
        self._lock = threading.Lock()
        self._connect()

    def _connect(self):
        try:
            # neo4j is optional — only needed for cloud deployments
            from neo4j import GraphDatabase  # type: ignore
            self._driver = GraphDatabase.driver(self._uri, auth=(self._user, self._password))
        except ImportError:
            self._driver = None

    def execute(self, cypher: str, params: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        if self._driver is None:
            raise RuntimeError("Neo4j driver not available; install neo4j package for AuraDB support")
        with self._driver.session() as session:
            result = session.run(cypher, parameters=params or {})
            return [dict(record) for record in result]

    def health(self) -> Dict[str, Any]:
        if self._driver is None:
            return {"backend": "neo4j_aura", "status": "unavailable", "error": "neo4j package not installed"}
        try:
            with self._driver.session() as session:
                result = session.run("RETURN 1 AS ok")
                ok = result.single()["ok"]
            return {"backend": "neo4j_aura", "status": "ok", "ping": ok, "uri": self._uri}
        except Exception as exc:
            return {"backend": "neo4j_aura", "status": "error", "error": str(exc)}

    @property
    def backend_name(self) -> str:
        return "neo4j_aura"


# ---------------------------------------------------------------------------
# Relational adapters
# ---------------------------------------------------------------------------

class SQLiteRelationalAdapter(RelationalAdapter):
    """SQLite adapter backed by data/runtime/access.db (local dev / hackathon)."""

    def __init__(self, db_path: Optional[str] = None):
        self._db_path = resolve_sqlite_path(db_path)
        self._lock = threading.Lock()

    def _conn(self) -> sqlite3.Connection:
        if self._db_path != ":memory:":
            parent = os.path.dirname(self._db_path)
            if parent:
                os.makedirs(parent, exist_ok=True)
        conn = sqlite3.connect(self._db_path, timeout=10)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL")
        return conn

    def execute(self, sql: str, params: tuple = ()) -> List[Dict[str, Any]]:
        with self._lock:
            with self._conn() as conn:
                cur = conn.execute(sql, params)
                rows = cur.fetchall()
                return [dict(r) for r in rows]

    def execute_write(self, sql: str, params: tuple = ()) -> int:
        with self._lock:
            with self._conn() as conn:
                cur = conn.execute(sql, params)
                conn.commit()
                return cur.rowcount

    def health(self) -> Dict[str, Any]:
        try:
            rows = self.execute("SELECT count(*) AS c FROM sqlite_master WHERE type='table'")
            return {
                "backend": "sqlite",
                "status": "ok",
                "db_path": self._db_path,
                "table_count": rows[0]["c"] if rows else 0,
            }
        except Exception as exc:
            return {"backend": "sqlite", "status": "error", "error": str(exc)}

    @property
    def backend_name(self) -> str:
        return "sqlite"


class PostgresRelationalAdapter(RelationalAdapter):
    """PostgreSQL adapter for cloud deployments (DATABASE_URL env var).

    Uses psycopg2 which is optional — only needed for Postgres deployments.
    """

    def __init__(self, database_url: str):
        self._url = database_url
        self._lock = threading.Lock()

    def _conn(self):
        try:
            import psycopg2  # type: ignore
            import psycopg2.extras  # type: ignore
            conn = psycopg2.connect(self._url, cursor_factory=psycopg2.extras.RealDictCursor)
            return conn
        except ImportError:
            raise RuntimeError("psycopg2 not installed; add it to requirements.txt for Postgres support")

    def execute(self, sql: str, params: tuple = ()) -> List[Dict[str, Any]]:
        with self._lock:
            conn = self._conn()
            try:
                with conn.cursor() as cur:
                    cur.execute(sql, params)
                    rows = cur.fetchall()
                    return [dict(r) for r in rows]
            finally:
                conn.close()

    def execute_write(self, sql: str, params: tuple = ()) -> int:
        with self._lock:
            conn = self._conn()
            try:
                with conn.cursor() as cur:
                    cur.execute(sql, params)
                    conn.commit()
                    return cur.rowcount
            finally:
                conn.close()

    def health(self) -> Dict[str, Any]:
        try:
            rows = self.execute("SELECT version()")
            return {"backend": "postgres", "status": "ok", "version": rows[0].get("version", "")[:40] if rows else ""}
        except Exception as exc:
            return {"backend": "postgres", "status": "error", "error": str(exc)}

    @property
    def backend_name(self) -> str:
        return "postgres"


# ---------------------------------------------------------------------------
# Singleton factories (env-var-driven selection)
# ---------------------------------------------------------------------------

_graph_adapter: Optional[GraphAdapter] = None
_db_adapter: Optional[RelationalAdapter] = None
_lock = threading.Lock()


def get_graph_adapter() -> GraphAdapter:
    """Return the active graph adapter. Auto-selects Relate or Neo4j AuraDB."""
    global _graph_adapter
    if _graph_adapter is not None:
        return _graph_adapter
    with _lock:
        if _graph_adapter is not None:
            return _graph_adapter
        neo4j_uri = os.getenv("NEO4J_URI", "").strip()
        neo4j_user = os.getenv("NEO4J_USER", "").strip()
        neo4j_password = os.getenv("NEO4J_PASSWORD", "").strip()
        if neo4j_uri and neo4j_user and neo4j_password:
            _graph_adapter = Neo4jAuraGraphAdapter(neo4j_uri, neo4j_user, neo4j_password)
        else:
            _graph_adapter = RelateGraphAdapter()
    return _graph_adapter


def get_db_adapter() -> RelationalAdapter:
    """Return the active relational adapter. Auto-selects SQLite or Postgres."""
    global _db_adapter
    if _db_adapter is not None:
        return _db_adapter
    with _lock:
        if _db_adapter is not None:
            return _db_adapter
        database_url = os.getenv("DATABASE_URL", "").strip()
        if database_url:
            _db_adapter = PostgresRelationalAdapter(database_url)
        else:
            _db_adapter = SQLiteRelationalAdapter()
    return _db_adapter


def get_adapter_health() -> Dict[str, Any]:
    """Aggregate health from both adapters — exposed on /api/health."""
    graph_h = get_graph_adapter().health()
    db_h = get_db_adapter().health()
    all_ok = graph_h.get("status") == "ok" and db_h.get("status") == "ok"
    return {
        "status": "ok" if all_ok else "degraded",
        "graph": graph_h,
        "relational": db_h,
        "timestamp": time.time(),
    }
