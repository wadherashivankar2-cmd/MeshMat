# Relate Technical Reference & Architecture Guide

**Project:** MeshMat — Football Intelligence Graph  
**Scope:** Phase 1 Technical Foundation & Unblocking Reference  
**Status:** Verified against official technical documentation, repository sources, and hackathon requirements.

---

## 1. Purpose and Project Context

MeshMat is a tactical football intelligence platform for coachless, grassroots, and student squads. Players independently submit tactical and physical struggle reports. Rather than treating player feedback as disconnected complaints, MeshMat uses **Relate** as its local, persistent graph reasoning engine.

Relate connects individual reports through shared symptoms and tactical patterns to discover root causes using multi-hop Cypher traversals. The system then translates graph-detected patterns into actionable pitch adjustments, owned action fragments, and drills.

### Core Domain Graph Path
```
(p:Player)-[:SUBMITTED]->(r:StruggleReport)-[:EXHIBITS]->(s:Symptom)-[:INDICATES]->(pat:TeamPattern)-[:REQUIRES_FIX]->(adj:TacticalAdjustment)-[:EMBODIES]->(pri:TacticalPrinciple)-[:PRACTISED_BY]->(d:Drill)
```

### Architectural Role of Relate
- **Source of Truth for Graph Evidence:** All tactical diagnoses must originate from deterministic Cypher queries evaluated against real graph data. The system explicitly forbids mocking graph responses or using an LLM to invent graph relationships or diagnostic evidence.
- **Embedded Operation:** Relate operates locally within the backend without requiring a remote database server or external infrastructure daemon.
- **State Persistence:** All reports, players, and pattern relationships persist on disk across backend restarts.

---

## 2. Official Sources

This reference is compiled and verified from the following official authorities:

1. **Official Relate Documentation:**  
   [https://relatedb.ai/](https://relatedb.ai/)  
   Install & Getting Started: [https://relatedb.ai/docs/get-started/install](https://relatedb.ai/docs/get-started/install)
2. **Official Relate Repository:**  
   [https://github.com/relatedb/relate](https://github.com/relatedb/relate)  
   Python Surface (`surfaces/relate-python`): [https://github.com/relatedb/relate/tree/main/surfaces/relate-python](https://github.com/relatedb/relate/tree/main/surfaces/relate-python)  
   Architectural Limitations (`docs/limitations.md`): [https://github.com/relatedb/relate/blob/main/docs/limitations.md](https://github.com/relatedb/relate/blob/main/docs/limitations.md)  
   Architecture Decision Records: `ADR-0015` (Optimistic WAL Commits), `ADR-0067` (Release Workflow), `ADR-0115` (Signed Releases), `ADR-0482` & `ADR-0520` (Cypher Spec Harness).
3. **Official Hackathon Devpost:**  
   [https://relate.devpost.com/](https://relate.devpost.com/)  
   Rules, judging criteria, and submission specifications.
4. **PyPI Package Index:**  
   [https://pypi.org/project/relate-db/](https://pypi.org/project/relate-db/)

---

## 3. Relate Installation and Prerequisites

### Core Engine
- **Implementation:** Relate is built in Rust as an embedded, native property graph database engine with zero mandatory external daemon dependencies.
- **Static Linkage:** The native binary links the C runtime statically, requiring no separate Visual C++ redistributable on Windows.

### CLI Installation
- **Windows (PowerShell 5.1 / 7+):**
  ```powershell
  irm https://relatedb.ai/install.ps1 | iex
  ```
  Places `relate.exe` in `%LOCALAPPDATA%\Programs\relate` and configures the user `PATH`. Checksums and manifests are cryptographically verified via pinned keys.
- **Linux / macOS:**
  ```bash
  curl -sSfL https://relatedb.ai/install.sh | bash
  ```

### Python Package Installation
- **Package Name:** `relate-db` (PyPI)
- **Import Namespace:** `import relate`
- **Installation Command:**
  ```bash
  pip install relate-db
  ```
- **Prebuilt Binary Wheels:** PyPI provides precompiled wheels for `win_amd64`, `manylinux`, and `macosx`.
- **Runtime Compatibility:** Python 3.9 through Python 3.13 (MeshMat workspace is verified on Python 3.12.10).
- **Source Compilation Fallback:** If compiling from source checkout:
  ```bash
  pip install maturin
  cd surfaces/relate-python
  maturin develop --release
  ```

---

## 4. Supported Operating Modes

Relate supports multiple deployment patterns and execution models:

1. **Embedded In-Process (Python / Rust):** Runs directly inside the application process as a shared library extension (PyO3). Zero network latency, no IPC overhead, and no separate service process.
2. **In-Memory Storage (`:memory:`):** Graph exists strictly in memory; all state is discarded when the process terminates. Useful for ephemeral test runs.
3. **Single Local File (`.rl`):** Single-file transactional database storage (e.g., `data/graph.rl`), structured similarly to SQLite.
4. **Directory Storage with Write-Ahead Log (WAL):** Directory-backed transactional storage with a WAL and Parquet checkpoints for durability and fast snapshot recovery.
5. **Agent Skill / CLI (MCP Server):** Operates as an interactive command-line interface or stdio-based Model Context Protocol server for AI coding agents.
6. **Server / Network Transports:** Supports standalone networking via Bolt and HTTP protocol surfaces when multi-client network access is needed.
7. **Browser / WebAssembly (WASM):** Client-side graph execution in browser tabs without a backend server.

---

## 5. Hackathon-Required Relate Mode

### Hackathon Specification (Devpost Verification)
From the official *Relate by Neo4j Hackathon* specification (`relate.devpost.com`):
- **Core Requirement:** Submissions must demonstrate functional code making meaningful use of **Relate** as the graph engine.
- **Inspection Requirement:** "Persistent Relate Store: A directory or single file that judges can inspect."
- **Execution Authenticity:** Relate must run genuinely; mocked responses, simulated graphs, or fallback in-memory dictionaries violate judging rules.
- **Repository Requirement:** Public repository containing setup documentation and tagged with the GitHub topic `relate` (and `relate-neo4j-hackathon`).
- **Mode Restrictions:** The hackathon **does not mandate a single exclusive transport**. Devpost explicitly acknowledges multiple supported modes: in-process library (Python/Rust), CLI, WebAssembly, or Bolt/HTTP/MCP.

### Decision for MeshMat
- **Selected Mode:** **Embedded Local Mode with Persistent Storage** (`relate-db` in Python targeting `data/graph.rl`).
- **Rationale:** Aligns with `BLUEPRINT.md` Section 4B and Section 12. Eliminates network hops, minimizes operational complexity, enables instant FastAPI startup, and generates a concrete, inspectable `.rl` file that satisfies Devpost submission rules.

---

## 6. Python and Backend Integration

The Python package `relate-db` provides a native C-extension interface modeled after Python's `sqlite3` DB-API.

### Connecting
```python
import relate

# Connect to a persistent local store (creates file if not present)
conn = relate.connect("data/graph.rl")

# Ephemeral in-memory connection (for unit tests)
mem_conn = relate.connect(":memory:")
```

### Execution API
```python
# Executing parameterized queries
cursor = conn.execute(
    "CREATE (p:Player {id: $id, name: $name, position: $position})",
    {"id": "ply_01", "name": "Marcus", "position": "CM"}
)

# Iterating over query results
cursor = conn.execute(
    "MATCH (p:Player) WHERE p.position = $pos RETURN p.name AS name, p.id AS id",
    {"pos": "CM"}
)

for row in cursor:
    player_name = row["name"]
    player_id = row["id"]
```

### Row Data Representation
- **Dict Key Lookup:** `row["alias"]` allows direct field extraction by Cypher return alias.
- **`row.data()`:** Converts nodes, relationships, and paths into plain Python dictionaries and lists (compatible with the standard Neo4j driver).
- **`row.to_dict()`:** Returns a lossless, JSON-serializable representation including internal IDs, labels, relationship types, and node endpoints.
- **Apache Arrow Stream:** The underlying `Database` object provides `execute_arrow()` for zero-copy transfers to Arrow/Polars if bulk analytics are required.

---

## 7. Initialization, Lifecycle, and Shutdown

Relate runs in-process. Its lifecycle must tie directly into FastAPI's lifespan events.

### Lifecycle Implementation Pattern
```python
from contextlib import asynccontextmanager
from fastapi import FastAPI
import relate

class RelateGraphService:
    def __init__(self, db_path: str = "data/graph.rl"):
        self.db_path = db_path
        self._conn = None

    def connect(self):
        if self._conn is None:
            self._conn = relate.connect(self.db_path)
        return self._conn

    def close(self):
        if self._conn is not None:
            self._conn.close()
            self._conn = None

    def execute(self, query: str, params: dict = None):
        return self._conn.execute(query, params or {})

graph_service = RelateGraphService()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: initialize connection and verify store integrity
    graph_service.connect()
    yield
    # Shutdown: cleanly flush write-ahead log and close store
    graph_service.close()

app = FastAPI(lifespan=lifespan)
```

### Process Management
- **Single-Worker Enforcement:** Relate is a single-process engine. FastAPI / Uvicorn must run with `--workers 1` to prevent multiple OS processes from competing for write locks on the same `.rl` database file.

---

## 8. Query Execution and Cypher Compatibility

Relate implements **Cypher 25** compliance against openCypher standards and is continuously validated against the openCypher Technology Compatibility Kit (TCK).

### Supported Query Clauses
- **Data Reading:** `MATCH`, `OPTIONAL MATCH`, `WHERE`, `WITH`, `RETURN`, `ORDER BY`, `SKIP`, `LIMIT`, `DISTINCT`.
- **Data Mutation:** `CREATE`, `MERGE`, `SET`, `REMOVE`, `DELETE`, `DETACH DELETE`.
- **Aggregations:** `count()`, `count(DISTINCT ...)`, `collect()`, `collect(DISTINCT ...)`, `sum()`, `avg()`, `min()`, `max()`.
- **Path Traversal:** Directional hops `(a)-[:REL]->(b)`, multi-hop paths `(a)-[:REL1]->(b)-[:REL2]->(c)`, and variable-length traversals within configured admission limits.

### Limitations in Cypher
- **Single Namespace:** Queries execute within a single graph namespace (default `neo4j`). Cross-database routing commands (`USE graphName`) or session switching commands (`.open`, `.attach`) are not supported.
- **Multi-Tenancy Scoping:** Scoping across teams must be achieved by qualifying queries with node/relationship properties (e.g. `WHERE r.teamId = $teamId`), as mandated in `BLUEPRINT.md` Section 4A.

---

## 9. Parameterized Queries

Relate strictly requires `$parameter` syntax for dynamic values. String concatenation of Cypher queries is strictly prohibited to prevent injection vulnerabilities and allow query plan reuse.

### Parameter Syntax & Types
- **Syntax:** `$param_name`
- **Supported Python Types:** `str`, `int`, `float`, `bool`, `list`, `dict`, and `None`.

```python
query = """
MATCH (r:StruggleReport {teamId: $teamId})
WHERE r.visibility IN $allowed_visibilities
RETURN r.id AS report_id, r.symptomId AS symptom
"""

params = {
    "teamId": "team_7k9pq2",
    "allowed_visibilities": ["Leaders", "Team"]
}

cursor = conn.execute(query, params)
```

---

## 10. Graph Operations and CRUD for MeshMat

### 1. Node Creation (Player & Roster)
```cypher
CREATE (p:Player {
    id: $id,
    teamId: $teamId,
    name: $name,
    number: $number,
    position: $position,
    status: $status,
    playing: $playing
})
```

### 2. Submitting a Struggle Report
```cypher
MATCH (p:Player {id: $playerId, teamId: $teamId})
MATCH (s:Symptom {id: $symptomId})
CREATE (r:StruggleReport {
    id: $reportId,
    teamId: $teamId,
    situation: $situation,
    comment: $comment,
    visibility: $visibility,
    createdAt: $createdAt
})
CREATE (p)-[:SUBMITTED]->(r)
CREATE (r)-[:EXHIBITS]->(s)
```

### 3. Core Pattern Detection Query
Per `BLUEPRINT.md` Section 4B, a valid shared pattern requires:
- At least 3 distinct players submitting reports.
- At least 2 distinct symptoms exhibited.
- Visibility restricted to `Leaders` or `Team` (excluding `Private`).
- Distinct player count calculation to prevent report spam from inflating evidence strength.

```cypher
MATCH (p:Player)-[:SUBMITTED]->(r:StruggleReport)-[:EXHIBITS]->(s:Symptom)-[:INDICATES]->(pat:TeamPattern)
WHERE r.teamId = $teamId AND r.visibility IN ['Leaders', 'Team']
WITH pat, 
     count(DISTINCT p.id) AS distinct_player_count,
     collect(DISTINCT p.id) AS player_ids,
     collect(DISTINCT s.name) AS symptoms,
     collect(DISTINCT r.id) AS report_ids
WHERE distinct_player_count >= 3 AND size(symptoms) >= 2
MATCH (pat)-[:REQUIRES_FIX]->(adj:TacticalAdjustment)-[:EMBODIES]->(pri:TacticalPrinciple)-[:PRACTISED_BY]->(d:Drill)
RETURN pat.id AS pattern_id,
       pat.name AS pattern_name,
       distinct_player_count,
       player_ids,
       symptoms,
       report_ids,
       adj.id AS adjustment_id,
       adj.title AS adjustment_title,
       pri.title AS principle_title,
       d.id AS drill_id,
       d.title AS drill_title
ORDER BY distinct_player_count DESC
```

### 4. Action Fragment Assignment & Persistence
```cypher
MATCH (adj:TacticalAdjustment {id: $adjustmentId})
MATCH (p:Player {id: $playerId, teamId: $teamId})
CREATE (f:ActionFragment {
    id: $fragmentId,
    teamId: $teamId,
    task: $task,
    status: $status,
    feedback: $feedback,
    updatedAt: $updatedAt
})
CREATE (adj)-[:GENERATES]->(f)
CREATE (p)-[:OWNS_TASK]->(f)
```

---

## 11. Persistence and Storage Configuration

### Storage Engine Architecture
- **Format:** Transactional file or directory database (`.rl`).
- **Durability:** Relate utilizes Write-Ahead Logging (WAL) and periodic Parquet checkpoints. Every committed transaction appends a record to the WAL before returning success.
- **Storage Location:** `data/graph.rl` (MeshMat root data directory).
- **Persistence Verification:** A write followed by connection termination and reconnection immediately recovers the committed graph state from the WAL and checkpoint store.
- **Git Hygiene:** As specified in `.gitignore`, the persistent file `data/graph.rl` is committed as sample data only during Phase 13 submission if requested, but local dynamic state remains local.

---

## 12. Transactions and Concurrency

### Concurrency Model
1. **Multi-Version Concurrency Control (MVCC):**
   - Readers pin snapshots using a lock-free slot table.
   - Concurrent reader threads never block other readers and do not acquire global database locks.
2. **Optimistic Concurrency Control (OCC) for Writes (ADR-0015):**
   - A writer takes a private snapshot of the committed state and applies Cypher mutations in private execution memory.
   - The global commit mutex is only acquired at the moment of WAL append.
   - If an overlapping write commits while a transaction executes, a write-write conflict is triggered (fail-fast without silent overwrites).
3. **Transaction Boundaries:**
   - Single-level transactions: `conn.begin()`, `conn.commit()`, `conn.rollback()`.
   - Autocommit is active by default for single statement executions.
   - Nested transactions are explicitly unsupported (`docs/limitations.md`).

---

## 13. Configuration and Environment Variables

The backend Relate configuration is controlled through standard environment variables managed via Pydantic Settings in `backend/app/config.py`:

| Variable | Default Value | Description |
|---|---|---|
| `RELATE_GRAPH_PATH` | `data/graph.rl` | Path to persistent Relate graph store file |
| `RELATE_IN_MEMORY` | `false` | When true, forces `:memory:` mode for test isolation |
| `RELATE_QUERY_TIMEOUT_MS` | `5000` | Safety timeout for complex traversals |

---

## 14. Limitations and Known Caveats

1. **Single-Process Constraint:** A single file/directory store must not be opened by multiple OS processes concurrently. Multiple Uvicorn worker processes (`--workers > 1`) will cause lock contention. Single worker with asynchronous request handling is required.
2. **Memory Working Set:** Relate assumes the active graph working set fits in RAM. While adequate for MeshMat (rosters up to 40 players, hundreds of struggle reports and drills), it is not intended for multi-terabyte data warehousing.
3. **No Dynamic Graph Switching:** Queries cannot execute `USE database`. Multi-tenant scoping across teams relies on `WHERE node.teamId = $teamId`.
4. **Nested Transactions Unsupported:** Application services must not open a transaction inside an existing active transaction context.

---

## 15. Integration with the MeshMat Architecture

The architecture enforces strict separation of concerns across three layers:
`Routes -> Services -> Queries / Relate Client`

```
┌────────────────────────────────────────────────────────┐
│                      FastAPI Routes                    │
│      (Validate HTTP request, extract session teamId)   │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│                    Access & Services                   │
│   (Enforce team permissions in services/access.py)     │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│                  Relate Client & Queries               │
│   relate_client.py  ◄───►  queries.py (Cypher strings) │
│   (Manages connection, executes parameterized Cypher)  │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│                 Relate Embedded Database               │
│                (File store: data/graph.rl)             │
└────────────────────────────────────────────────────────┘
```

- **`backend/app/relate_client.py`:** Holds the single Relate connection, manages startup/shutdown lifespan, executes queries with parameters, and catches/normalizes Relate errors into standard application exceptions.
- **`backend/app/queries.py`:** Contains all Cypher query strings as constants or template builders. No Cypher text may exist in routes, UI components, or general services.
- **`backend/app/schema.py`:** Defines Pydantic data schemas representing graph entities (Player, StruggleReport, Symptom, TeamPattern, TacticalAdjustment, TacticalPrinciple, Drill, ActionFragment).
- **Backend Access Scoping:** Every query executed through `relate_client.py` takes `teamId` supplied by the verified session in `services/access.py`.

---

## 16. Phase 1 Implementation Implications

When Phase 1 begins, the coding agent must execute the following sequence:

1. **Dependency Addition:** Add `relate-db` to `backend/requirements.txt`.
2. **Verification Script:** Build a standalone test script `backend/tests/verify_relate.py` that:
   - Connects to `data/graph.rl`.
   - Creates test nodes and relationships.
   - Executes a multi-hop traversal.
   - Closes the connection.
   - Reconnects and verifies that created entities persist.
3. **Module Implementation:**
   - Create `backend/app/relate_client.py` with singleton lifecycle support and error handling.
   - Create `backend/app/schema.py` covering all graph entity types.
   - Create `backend/app/queries.py` with initial CRUD and traversal queries.
4. **Automated Test Suite:** Add `backend/tests/test_relate_foundation.py` to `pytest` asserting persistence, parameterized queries, and multi-hop Cypher traversal.

---

## 17. Technical Risks and Mitigation

| Risk | Impact | Mitigation Strategy |
|---|---|---|
| **Windows binary wheel resolution on Python 3.12** | Installation failure | Verified that `relate-db` publishes pre-compiled `win_amd64` wheels on PyPI; `maturin` fallback documented. |
| **Multi-worker file lock conflicts** | Database corruption or write refusal | Configure Uvicorn to run with a single worker (`workers=1`). In-process concurrency is safely managed by Relate's MVCC lock-free slot table. |
| **Write-write conflicts under concurrent requests** | Unhandled OCC exceptions | Wrap write executions in `relate_client.py` with an automatic exponential backoff retry mechanism (max 3 retries). |
| **Cypher dialect divergences** | Query syntax errors | Use openCypher standard clauses verified by Relate's openCypher TCK harness; avoid vendor-specific APOC procedures. |

---

## 18. Unresolved Questions and Required User Input

- **Hackathon Mode Requirement:** **FULLY RESOLVED.** The official Devpost specification confirms that Relate is designed to operate without a server, explicitly permits in-process library execution (Python/Rust), and requires a persistent, inspectable database store on disk. Embedded mode with storage at `data/graph.rl` completely fulfills this mandate.
- **Blocking Requirements:** None. All technical prerequisites, APIs, and integration boundaries have been verified against official documentation, the PyPI repository, and hackathon rules.
- **Phase 1 Readiness:** **READY.** Phase 1 implementation can begin immediately upon user `next` instruction.
