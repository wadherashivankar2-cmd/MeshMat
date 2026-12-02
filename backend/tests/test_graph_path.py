"""Tests for cwd-independent graph and SQLite path resolution and runtime seeding."""

import os
from pathlib import Path

from app.db.adapters import resolve_sqlite_path
from app.relate_client import (
    DEFAULT_RUNTIME_GRAPH_PATH,
    DEFAULT_SEED_GRAPH_PATH,
    RelateClient,
    ensure_runtime_graph,
    resolve_graph_path,
)


def test_default_paths_are_absolute_and_cwd_independent(monkeypatch, tmp_path):
    monkeypatch.delenv("RELATE_GRAPH_PATH", raising=False)
    monkeypatch.delenv("ACCESS_DB_PATH", raising=False)
    monkeypatch.delenv("SQLITE_DB_PATH", raising=False)

    repo_root = DEFAULT_RUNTIME_GRAPH_PATH.parents[2]
    backend_dir = repo_root / "backend"

    monkeypatch.chdir(repo_root)
    graph_from_root = resolve_graph_path()
    sqlite_from_root = resolve_sqlite_path()

    monkeypatch.chdir(backend_dir)
    graph_from_backend = resolve_graph_path()
    sqlite_from_backend = resolve_sqlite_path()

    assert Path(graph_from_root).is_absolute()
    assert Path(sqlite_from_root).is_absolute()
    assert graph_from_root == graph_from_backend == str(DEFAULT_RUNTIME_GRAPH_PATH)
    assert sqlite_from_root == sqlite_from_backend
    assert Path(sqlite_from_root) == repo_root / "data" / "runtime" / "access.db"
    assert DEFAULT_SEED_GRAPH_PATH.name == "graph.rl"


def test_env_overrides_default_paths(monkeypatch, tmp_path):
    custom_graph = str(tmp_path / "custom_graph.rl")
    custom_sqlite = str(tmp_path / "custom_access.db")

    monkeypatch.setenv("RELATE_GRAPH_PATH", custom_graph)
    monkeypatch.setenv("ACCESS_DB_PATH", custom_sqlite)

    assert resolve_graph_path() == custom_graph
    assert resolve_sqlite_path() == custom_sqlite

    client = RelateClient()
    try:
        assert client.db_path == custom_graph
    finally:
        client.close()


def test_ensure_runtime_graph_copies_seed_when_missing(tmp_path):
    seed_file = tmp_path / "seed" / "graph.rl"
    seed_file.parent.mkdir(parents=True, exist_ok=True)
    seed_file.write_bytes(b"SEED_GRAPH_PAYLOAD")

    runtime_file = tmp_path / "runtime" / "graph.rl"
    assert not runtime_file.exists()

    copied = ensure_runtime_graph(target_path=runtime_file, seed_path=seed_file)
    assert copied is True
    assert runtime_file.exists()
    assert runtime_file.read_bytes() == b"SEED_GRAPH_PAYLOAD"

    # Second call does not overwrite existing runtime store
    runtime_file.write_bytes(b"MODIFIED_RUNTIME")
    copied_again = ensure_runtime_graph(target_path=runtime_file, seed_path=seed_file)
    assert copied_again is False
    assert runtime_file.read_bytes() == b"MODIFIED_RUNTIME"
