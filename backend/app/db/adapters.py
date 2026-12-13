"""MeshMat Scalable Storage & Graph Adapter Layer

Encapsulates:
- Relational persistence:
  - Turso / libSQL (cloud shared persistence via TURSO_DATABASE_URL + TURSO_AUTH_TOKEN)
  - PostgreSQL (optional cloud via DATABASE_URL)
  - Local SQLite fallback (data/runtime/access.db)
- Graph execution: Relate local engine / Neo4j AuraDB (via NEO4J_URI)

Both adapters expose a unified interface so the rest of the application
can swap backends by changing env vars without touching business logic.
Health status and db_mode are exposed via /health, /readyz, and /api/health.

Architecture rule: This module is the ONLY place that selects between
backends. Routes and services call get_graph_adapter() / get_db_adapter().
"""

import base64
import os
import sqlite3
import threading
import time
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple
from urllib.parse import urlparse, urlunparse

import httpx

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


def is_turso_configured() -> bool:
    """Return True when both TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are set."""
    url = os.getenv("TURSO_DATABASE_URL", "").strip()
    token = os.getenv("TURSO_AUTH_TOKEN", "").strip()
    return bool(url and token)


def get_db_mode() -> str:
    """Return active relational DB mode: 'turso' or 'local_sqlite'."""
    if is_turso_configured():
        return "turso"
    return "local_sqlite"


def normalize_turso_http_url(raw_url: str) -> str:
    """Normalize libsql://, wss://, or https:// Turso URL to an HTTP(S) base URL."""
    url = raw_url.strip().rstrip("/")
    parsed = urlparse(url)
    scheme = parsed.scheme.lower()
    if scheme == "libsql":
        scheme = "https"
    elif scheme == "wss":
        scheme = "https"
    elif scheme == "ws":
        scheme = "http"
    elif not scheme:
        return f"https://{url}"
    return urlunparse((scheme, parsed.netloc, parsed.path.rstrip("/"), "", "", ""))


# ---------------------------------------------------------------------------
# Turso Hrana v2 HTTP Driver (DB-API / sqlite3-compatible sync wrapper)
# ---------------------------------------------------------------------------

class TursoRow:
    """sqlite3.Row-compatible row supporting both column-name and index lookup."""

    __slots__ = ("_cols", "_values", "_map")

    def __init__(self, cols: Sequence[str], values: Sequence[Any]):
        self._cols = tuple(cols)
        self._values = tuple(values)
        self._map = {col: val for col, val in zip(self._cols, self._values)}

    def keys(self) -> Tuple[str, ...]:
        return self._cols

    def __getitem__(self, key: Any) -> Any:
        if isinstance(key, int):
            return self._values[key]
        if isinstance(key, slice):
            return self._values[key]
        return self._map[key]

    def __contains__(self, key: object) -> bool:
        return key in self._map

    def __iter__(self):
        return iter(self._values)

    def __len__(self) -> int:
        return len(self._values)

    def __repr__(self) -> str:
        return f"TursoRow({self._map!r})"


class TursoCursor:
    """sqlite3.Cursor-compatible cursor returned by TursoConnection.execute()."""

    def __init__(
        self,
        rows: Optional[List[TursoRow]] = None,
        rowcount: int = 0,
        lastrowid: Optional[int] = None,
    ):
        self._rows = rows or []
        self._idx = 0
        self.rowcount = rowcount
        self.lastrowid = lastrowid

    def fetchone(self) -> Optional[TursoRow]:
        if self._idx >= len(self._rows):
            return None
        row = self._rows[self._idx]
        self._idx += 1
        return row

    def fetchall(self) -> List[TursoRow]:
        remaining = self._rows[self._idx:]
        self._idx = len(self._rows)
        return list(remaining)

    def __iter__(self):
        return iter(self.fetchall())


def _encode_hrana_arg(val: Any) -> Dict[str, Any]:
    if val is None:
        return {"type": "null"}
    if isinstance(val, bool):
        return {"type": "integer", "value": "1" if val else "0"}
    if isinstance(val, int):
        return {"type": "integer", "value": str(val)}
    if isinstance(val, float):
        return {"type": "float", "value": val}
    if isinstance(val, (bytes, bytearray)):
        return {"type": "blob", "base64": base64.b64encode(bytes(val)).decode("ascii")}
    return {"type": "text", "value": str(val)}


def _decode_hrana_cell(cell: Dict[str, Any]) -> Any:
    ctype = cell.get("type")
    if ctype == "null" or ctype is None:
        return None
    if ctype == "integer":
        return int(cell["value"])
    if ctype == "float":
        return float(cell["value"])
    if ctype == "blob":
        return base64.b64decode(cell.get("base64", ""))
    return cell.get("value")


def _split_sql_script(script: str) -> List[str]:
    """Split a multi-statement SQL script cleanly, respecting quotes and comments."""
    statements: List[str] = []
    buf: List[str] = []
    i = 0
    n = len(script)
    in_single = False
    in_double = False

    while i < n:
        ch = script[i]
        nxt = script[i + 1] if i + 1 < n else ""

        if not in_single and not in_double:
            if ch == "-" and nxt == "-":
                while i < n and script[i] != "\n":
                    i += 1
                continue
            if ch == "/" and nxt == "*":
                i += 2
                while i + 1 < n and not (script[i] == "*" and script[i + 1] == "/"):
                    i += 1
                i += 2
                continue

        if ch == "'" and not in_double:
            if in_single and nxt == "'":
                buf.append("''")
                i += 2
                continue
            in_single = not in_single
            buf.append(ch)
            i += 1
            continue

        if ch == '"' and not in_single:
            in_double = not in_double
            buf.append(ch)
            i += 1
            continue

        if ch == ";" and not in_single and not in_double:
            stmt = "".join(buf).strip()
            if stmt:
                statements.append(stmt)
            buf = []
            i += 1
            continue

        buf.append(ch)
        i += 1

    tail = "".join(buf).strip()
    if tail:
        statements.append(tail)
    return statements


_shared_http_clients: Dict[Tuple[str, str], httpx.Client] = {}
_shared_clients_lock = threading.Lock()


def _get_turso_http_client(base_url: str, auth_token: str) -> httpx.Client:
    key = (base_url, auth_token)
    with _shared_clients_lock:
        client = _shared_http_clients.get(key)
        if client is None or client.is_closed:
            client = httpx.Client(
                base_url=base_url,
                headers={
                    "Authorization": f"Bearer {auth_token}",
                    "Content-Type": "application/json",
                },
                timeout=15.0,
            )
            _shared_http_clients[key] = client
        return client


class TursoConnection:
    """Thread-safe sqlite3-compatible connection backed by Turso Hrana v2 HTTP API."""

    def __init__(
        self,
        url: str,
        auth_token: str,
        http_client: Optional[httpx.Client] = None,
    ):
        self._base_url = normalize_turso_http_url(url)
        self._auth_token = auth_token
        self._client = http_client or _get_turso_http_client(self._base_url, auth_token)
        self._owns_client = http_client is not None
        self._baton: Optional[str] = None
        self._in_tx = False
        self._lock = threading.Lock()

    def _pipeline(self, requests: List[Dict[str, Any]], close_after: bool = True) -> List[Dict[str, Any]]:
        payload_reqs = list(requests)
        if close_after:
            payload_reqs.append({"type": "close"})

        body: Dict[str, Any] = {"requests": payload_reqs}
        if self._baton:
            body["baton"] = self._baton

        resp = self._client.post("/v2/pipeline", json=body)
        resp.raise_for_status()
        data = resp.json()

        if close_after:
            self._baton = None
        else:
            self._baton = data.get("baton")

        results = data.get("results", [])
        for item in results:
            if item.get("type") == "error":
                err = item.get("error", {})
                raise RuntimeError(err.get("message", "Turso SQL execution failed"))
        return results

    @staticmethod
    def _parse_execute_result(result_item: Dict[str, Any]) -> TursoCursor:
        res = result_item.get("response", {}).get("result", {})
        cols = [c.get("name", f"col_{idx}") for idx, c in enumerate(res.get("cols", []))]
        raw_rows = res.get("rows", [])
        parsed_rows = [
            TursoRow(cols, [_decode_hrana_cell(cell) for cell in raw_row])
            for raw_row in raw_rows
        ]
        rowcount = int(res.get("affected_row_count") or 0)
        raw_rowid = res.get("last_insert_rowid")
        lastrowid = int(raw_rowid) if raw_rowid is not None else None
        return TursoCursor(rows=parsed_rows, rowcount=rowcount, lastrowid=lastrowid)

    def execute(self, sql: str, params: Sequence[Any] = ()) -> TursoCursor:
        stripped = sql.strip()
        upper = stripped.upper().rstrip(";")

        # Local SQLite connection pragmas that are unnecessary or restricted on remote Turso HTTP
        if upper.startswith("PRAGMA "):
            if (
                "BUSY_TIMEOUT" in upper
                or "JOURNAL_MODE" in upper
                or "FOREIGN_KEYS" in upper
                or "SYNCHRONOUS" in upper
            ):
                return TursoCursor()

        if upper in ("BEGIN", "BEGIN IMMEDIATE", "BEGIN DEFERRED", "BEGIN EXCLUSIVE"):
            with self._lock:
                self._in_tx = True
                self._pipeline(
                    [{"type": "execute", "stmt": {"sql": "BEGIN"}}],
                    close_after=False,
                )
                return TursoCursor()

        if upper == "COMMIT":
            self.commit()
            return TursoCursor()

        if upper == "ROLLBACK":
            self.rollback()
            return TursoCursor()

        stmt = {
            "sql": stripped,
            "args": [_encode_hrana_arg(p) for p in params],
        }
        with self._lock:
            results = self._pipeline(
                [{"type": "execute", "stmt": stmt}],
                close_after=not self._in_tx,
            )
            if not results:
                return TursoCursor()
            return self._parse_execute_result(results[0])

    def executescript(self, script: str) -> None:
        stmts = [
            s
            for s in _split_sql_script(script)
            if not (
                s.upper().startswith("PRAGMA ")
                and any(
                    kw in s.upper()
                    for kw in ("BUSY_TIMEOUT", "JOURNAL_MODE", "FOREIGN_KEYS", "SYNCHRONOUS")
                )
            )
        ]
        if not stmts:
            return
        reqs = [{"type": "execute", "stmt": {"sql": s, "args": []}} for s in stmts]
        with self._lock:
            self._pipeline(reqs, close_after=not self._in_tx)

    def commit(self) -> None:
        with self._lock:
            if not self._in_tx and not self._baton:
                return
            try:
                if self._baton:
                    self._pipeline(
                        [{"type": "execute", "stmt": {"sql": "COMMIT"}}],
                        close_after=True,
                    )
            finally:
                self._in_tx = False
                self._baton = None

    def rollback(self) -> None:
        with self._lock:
            if not self._in_tx and not self._baton:
                return
            try:
                if self._baton:
                    self._pipeline(
                        [{"type": "execute", "stmt": {"sql": "ROLLBACK"}}],
                        close_after=True,
                    )
            except Exception:
                pass
            finally:
                self._in_tx = False
                self._baton = None

    def close(self) -> None:
        with self._lock:
            if self._baton:
                try:
                    self._pipeline([], close_after=True)
                except Exception:
                    pass
                self._baton = None
            self._in_tx = False
            if self._owns_client and not self._client.is_closed:
                self._client.close()

    def __enter__(self) -> "TursoConnection":
        return self

    def __exit__(self, exc_type, exc_val, exc_tb) -> bool:
        if exc_type is not None:
            self.rollback()
            return False
        self.commit()
        return False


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
    """Unified interface for relational persistence (Turso, SQLite, or PostgreSQL)."""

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
    """Connects to Neo4j AuraDB via neo4j Python driver."""

    def __init__(self, uri: str, user: str, password: str):
        self._uri = uri
        self._user = user
        self._password = password
        self._driver = None
        self._lock = threading.Lock()
        self._connect()

    def _connect(self):
        try:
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
    """SQLite adapter backed by data/runtime/access.db (local dev / fallback)."""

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
                "db_mode": "local_sqlite",
                "status": "ok",
                "db_path": self._db_path,
                "table_count": rows[0]["c"] if rows else 0,
            }
        except Exception as exc:
            return {"backend": "sqlite", "db_mode": "local_sqlite", "status": "error", "error": str(exc)}

    @property
    def backend_name(self) -> str:
        return "sqlite"


class TursoRelationalAdapter(RelationalAdapter):
    """Turso / libSQL shared cloud adapter via TURSO_DATABASE_URL + TURSO_AUTH_TOKEN."""

    def __init__(self, url: str, auth_token: str, http_client: Optional[httpx.Client] = None):
        self._url = url
        self._auth_token = auth_token
        self._http_client = http_client

    def _conn(self) -> TursoConnection:
        return TursoConnection(self._url, self._auth_token, http_client=self._http_client)

    def execute(self, sql: str, params: tuple = ()) -> List[Dict[str, Any]]:
        with self._conn() as conn:
            rows = conn.execute(sql, params).fetchall()
            return [dict(zip(r.keys(), r)) for r in rows]

    def execute_write(self, sql: str, params: tuple = ()) -> int:
        with self._conn() as conn:
            cur = conn.execute(sql, params)
            return cur.rowcount

    def health(self) -> Dict[str, Any]:
        try:
            rows = self.execute("SELECT count(*) AS c FROM sqlite_master WHERE type='table'")
            return {
                "backend": "turso",
                "db_mode": "turso",
                "status": "ok",
                "table_count": rows[0]["c"] if rows else 0,
            }
        except Exception as exc:
            return {"backend": "turso", "db_mode": "turso", "status": "error", "error": str(exc)}

    @property
    def backend_name(self) -> str:
        return "turso"


class PostgresRelationalAdapter(RelationalAdapter):
    """PostgreSQL adapter for cloud deployments (DATABASE_URL env var)."""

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
            return {"backend": "postgres", "db_mode": "postgres", "status": "ok", "version": rows[0].get("version", "")[:40] if rows else ""}
        except Exception as exc:
            return {"backend": "postgres", "db_mode": "postgres", "status": "error", "error": str(exc)}

    @property
    def backend_name(self) -> str:
        return "postgres"


# ---------------------------------------------------------------------------
# Singleton factories (env-var-driven selection)
# ---------------------------------------------------------------------------

_graph_adapter: Optional[GraphAdapter] = None
_db_adapter: Optional[RelationalAdapter] = None
_lock = threading.Lock()


def reset_db_adapter() -> None:
    """Reset cached relational adapter singleton (primarily for tests)."""
    global _db_adapter
    with _lock:
        _db_adapter = None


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
    """Return the active relational adapter. Auto-selects Turso, Postgres, or SQLite."""
    global _db_adapter
    if _db_adapter is not None:
        return _db_adapter
    with _lock:
        if _db_adapter is not None:
            return _db_adapter
        if is_turso_configured():
            _db_adapter = TursoRelationalAdapter(
                os.getenv("TURSO_DATABASE_URL", "").strip(),
                os.getenv("TURSO_AUTH_TOKEN", "").strip(),
            )
        else:
            database_url = os.getenv("DATABASE_URL", "").strip()
            if database_url:
                _db_adapter = PostgresRelationalAdapter(database_url)
            else:
                _db_adapter = SQLiteRelationalAdapter()
    return _db_adapter


def get_adapter_health() -> Dict[str, Any]:
    """Aggregate health from both adapters — exposed on /health, /readyz, and /api/health."""
    graph_h = get_graph_adapter().health()
    db_h = get_db_adapter().health()
    db_mode = db_h.get("db_mode") or get_db_mode()
    all_ok = graph_h.get("status") == "ok" and db_h.get("status") == "ok"
    return {
        "status": "ok" if all_ok else "degraded",
        "db_mode": db_mode,
        "graph": graph_h,
        "relational": db_h,
        "timestamp": time.time(),
    }
