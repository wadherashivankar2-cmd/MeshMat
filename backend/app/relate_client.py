"""MeshMat Relate Database Client

This module is the ONLY module permitted to communicate with Relate.
Per AGENTS.md Section 12: 'Only relate_client.py talks to Relate. All Cypher lives in queries.py.'

Handles:
- Singleton connection management
- Automatic path configuration (default: data/graph.rl)
- Lifespan initialization and clean shutdown
- Query execution with parameter binding
- Error translation and surfacing (never swallowed)
"""

import os
from typing import Any, Dict, List, Optional
import relate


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
    """Singleton client managing the in-process Relate graph connection."""

    _instance: Optional["RelateClient"] = None

    def __init__(self, db_path: Optional[str] = None):
        if db_path is None:
            # Respect RELATE_GRAPH_PATH env var, defaulting to data/graph.rl
            self.db_path = os.getenv("RELATE_GRAPH_PATH", "data/graph.rl")
        else:
            self.db_path = db_path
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
        return self._conn is not None

    def connect(self) -> relate.Connection:
        """Connect to the Relate graph database."""
        if self._conn is None:
            try:
                # Ensure parent directory exists for file-backed databases
                if self.db_path != ":memory:":
                    parent = os.path.dirname(self.db_path)
                    if parent and not os.path.exists(parent):
                        os.makedirs(parent, exist_ok=True)

                self._conn = relate.connect(self.db_path)
            except Exception as e:
                raise RelateConnectionError(f"Failed to connect to Relate at '{self.db_path}': {e}") from e
        return self._conn

    def close(self) -> None:
        """Flush write-ahead log and close the Relate connection."""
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
        conn = self.connect()
        try:
            cursor = conn.execute(query, params or {})
            rows = []
            for row in cursor:
                rows.append(row.data())
            return rows
        except relate.Error as e:
            raise RelateQueryError(f"Relate Cypher execution failed: {e}") from e
        except Exception as e:
            raise RelateQueryError(f"Unexpected error executing Cypher query: {e}") from e

    def execute_raw(self, query: str, params: Optional[Dict[str, Any]] = None):
        """Execute a query and return the raw cursor for streaming large results."""
        conn = self.connect()
        try:
            return conn.execute(query, params or {})
        except relate.Error as e:
            raise RelateQueryError(f"Relate Cypher execution failed: {e}") from e


def get_relate_client(db_path: Optional[str] = None) -> RelateClient:
    """Convenience helper to retrieve the Relate client instance."""
    return RelateClient.get_instance(db_path=db_path)
