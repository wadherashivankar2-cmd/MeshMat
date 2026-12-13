"""MeshMat Relate Database Client

This module is the ONLY module permitted to communicate with Relate.
Per AGENTS.md Section 12: 'Only relate_client.py talks to Relate. All Cypher lives in queries.py.'

Handles:
- Singleton connection management
- Thread-safe query execution via dedicated single-worker executor:
  (Resolves Relate DB-API threadsafety=1 thread affinity and exclusive file lock constraints)
- Automatic path configuration (default: data/graph.rl)
- Lifespan initialization and clean shutdown
- Query execution with parameter binding
- Error translation and surfacing (never swallowed)
"""

import concurrent.futures
import os
import shutil
from pathlib import Path
from typing import Any, Dict, List, Optional
import relate

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SEED_GRAPH_PATH = REPO_ROOT / "data" / "seed" / "graph.rl"
DEFAULT_RUNTIME_GRAPH_PATH = REPO_ROOT / "data" / "runtime" / "graph.rl"


def resolve_graph_path(db_path: Optional[str] = None) -> str:
    """Resolve the Relate graph store path independently of current working directory."""
    if db_path is not None:
        return str(db_path)
    env_path = os.getenv("RELATE_GRAPH_PATH")
    if env_path:
        return env_path
    return str(DEFAULT_RUNTIME_GRAPH_PATH)


def ensure_runtime_graph(
    target_path: Path | str = DEFAULT_RUNTIME_GRAPH_PATH,
    seed_path: Path | str = DEFAULT_SEED_GRAPH_PATH,
) -> bool:
    """Copy the committed seed graph to the runtime path if missing. Returns True if copied."""
    target_str = str(target_path)
    if target_str == ":memory:":
        return False
    target = Path(target_str)
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists():
        return False
    seed = Path(seed_path)
    if seed.exists():
        shutil.copy2(seed, target)
        return True
    return False


class RelateClientError(Exception):
    """Base exception for Relate client operations."""
    pass


class RelateQueryError(RelateClientError):
    """Raised when a Cypher query execution fails."""
    pass


class RelateConnectionError(RelateClientError):
    """Raised when connecting to Relate fails."""
    pass


class RelateClient:
    """Singleton client managing the in-process Relate graph connection via a dedicated thread."""

    _instance: Optional["RelateClient"] = None

    def __init__(self, db_path: Optional[str] = None):
        self.db_path = resolve_graph_path(db_path)
        self._executor = concurrent.futures.ThreadPoolExecutor(max_workers=1, thread_name_prefix="relate_worker")
        self._conn: Optional[relate.Connection] = None

    @classmethod
    def get_instance(cls, db_path: Optional[str] = None) -> "RelateClient":
        """Get or initialize the singleton RelateClient instance."""
        if cls._instance is None:
            cls._instance = RelateClient(db_path=db_path)
        elif db_path is not None and cls._instance.db_path != db_path:
            cls._instance.close()
            cls._instance = RelateClient(db_path=db_path)
        return cls._instance

    @classmethod
    def reset_instance(cls) -> None:
        """Close and reset the singleton instance (primarily for testing)."""
        if cls._instance is not None:
            cls._instance.close()
            cls._instance = None

    @property
    def is_connected(self) -> bool:
        """Check if an active connection exists."""
        if self._executor is None:
            return False
        try:
            return self._executor.submit(lambda: self._conn is not None).result()
        except Exception:
            return False

    def connect(self) -> relate.Connection:
        """Connect to the Relate graph database on the dedicated worker thread."""
        if self._executor is None:
            self._executor = concurrent.futures.ThreadPoolExecutor(max_workers=1, thread_name_prefix="relate_worker")
        try:
            return self._executor.submit(self._do_connect).result()
        except Exception as e:
            raise RelateConnectionError(f"Failed to connect to Relate at '{self.db_path}': {e}") from e

    def _do_connect(self) -> relate.Connection:
        if self._conn is None:
            if self.db_path != ":memory:":
                resolved = Path(self.db_path).resolve()
                if resolved == DEFAULT_RUNTIME_GRAPH_PATH.resolve():
                    ensure_runtime_graph(resolved, DEFAULT_SEED_GRAPH_PATH)
                parent = os.path.dirname(self.db_path)
                if parent and not os.path.exists(parent):
                    os.makedirs(parent, exist_ok=True)
            self._conn = relate.connect(self.db_path)
        return self._conn

    def close(self) -> None:
        """Flush write-ahead log and close the Relate connection cleanly."""
        if self._executor is not None:
            try:
                self._executor.submit(self._do_close).result()
            except Exception:
                pass
            finally:
                self._executor.shutdown(wait=True)
                self._executor = None

    def _do_close(self) -> None:
        if self._conn is not None:
            try:
                self._conn.close()
            except Exception:
                pass
            finally:
                self._conn = None

    def execute(self, query: str, params: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        """
        Execute a Cypher query with parameters and return results as a list of dicts.
        Surfaces errors cleanly rather than swallowing them.
        """
        if not self.is_connected:
            self.connect()

        from app import queries
        exec_params = params or {}
        if query == queries.MERGE_PLAYER:
            exec_params = queries.build_player_params(exec_params)
        elif query in (queries.MERGE_DRILL, queries.MERGE_TEAM_PATTERN) and "formats" not in exec_params:
            exec_params = {**exec_params, "formats": ["11v11"]}

        try:
            return self._executor.submit(self._do_execute, query, exec_params).result()
        except RelateQueryError:
            raise
        except Exception as e:
            # Unwrap concurrent.futures ExecutionError
            cause = e.__cause__ if hasattr(e, "__cause__") and e.__cause__ else e
            if isinstance(cause, relate.Error):
                raise RelateQueryError(f"Relate Cypher execution failed: {cause}") from cause
            raise RelateQueryError(f"Relate Cypher execution failed: {cause}") from cause

    def _do_execute(self, query: str, params: Dict[str, Any]) -> List[Dict[str, Any]]:
        cursor = self._conn.execute(query, params)
        rows = []
        for row in cursor:
            rows.append(row.data())
        return rows

    def execute_raw(self, query: str, params: Optional[Dict[str, Any]] = None):
        """Execute query returning rows as dicts."""
        return self.execute(query, params)


def get_relate_client(db_path: Optional[str] = None) -> RelateClient:
    """Convenience helper to retrieve the Relate client instance."""
    return RelateClient.get_instance(db_path=db_path)
