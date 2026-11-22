# Relate Syntax & Engineering Notes

**Project:** MeshMat — Football Intelligence Graph  
**Engine:** Relate (`relate-db` v1.2.0)  
**Host Environment:** Windows x64, Python 3.12.10

---

## 1. Verified Connection Syntax

```python
import relate

# 1. In-memory mode (ephemeral for unit tests)
conn = relate.connect(":memory:")

# 2. File persistence mode (persists on disk in transactional single-file/WAL store)
conn = relate.connect("data/graph.rl")

# Clean shutdown (flushes write-ahead log)
conn.close()
```

- When given a relative file path (e.g. `data/graph.rl`), Relate creates the file and parent directory automatically if they do not exist.
- Connection objects are thread-safe for reads (using lock-free MVCC snapshot pins).
- Single-process engine: only one OS process should open a file store at a time. Multi-worker Uvicorn configurations will conflict on WAL commit locks. Run FastAPI with `--workers 1`.

---

## 2. Parameterized Cypher Syntax

- **Parameters use `$param` syntax.** String interpolation must NEVER be used for parameter values.
- In PowerShell, beware that `$var` inside double quotes is evaluated by PowerShell. In Python scripts or raw strings, `$param` works seamlessly.
- Query parameters are passed as a standard Python dictionary:

```python
conn.execute(
    "CREATE (p:Player {id: $id, name: $name, position: $position})",
    {"id": "p1", "name": "Marcus", "position": "CM"}
)
```

Supported parameter types: `str`, `int`, `float`, `bool`, `list`, `dict`, `None`.

---

## 3. Query Execution & Row Access

The `conn.execute()` method returns a `Cursor` object that is directly iterable:

```python
cursor = conn.execute("MATCH (p:Player) RETURN p.name AS name, p.position AS pos")

for row in cursor:
    # 1. Column alias access (dict style)
    name = row["name"]
    pos = row["pos"]
    
    # 2. Plain dictionary of all returned columns
    data_dict = row.data()  # e.g. {'name': 'Marcus', 'pos': 'CM'}
    
    # 3. Lossless JSON-serializable representation
    json_dict = row.to_dict()
```

---

## 4. Multi-Hop Graph Traversal & Aggregations

Relate fully supports Cypher 25 pattern matching, multi-hop path traversals, `WITH` pipelining, and aggregations:

```cypher
MATCH (p:Player)-[:SUBMITTED]->(r:StruggleReport)-[:EXHIBITS]->(s:Symptom)-[:INDICATES]->(pat:TeamPattern)
WHERE r.teamId = $teamId AND r.visibility IN ['Leaders', 'Team']
WITH pat, 
     count(DISTINCT p.id) AS distinct_players,
     collect(DISTINCT s.name) AS symptoms,
     collect(DISTINCT r.id) AS report_ids
WHERE distinct_players >= 3 AND size(symptoms) >= 2
MATCH (pat)-[:REQUIRES_FIX]->(adj:TacticalAdjustment)-[:EMBODIES]->(pri:TacticalPrinciple)-[:PRACTISED_BY]->(d:Drill)
RETURN pat.name AS pattern, distinct_players, symptoms, report_ids,
       adj.title AS adjustment, pri.title AS principle, d.title AS drill
ORDER BY distinct_players DESC
```

- `count(DISTINCT expr)`: Verified working correctly. Prevents repeated reports from a single player from inflating evidence strength.
- `collect(DISTINCT expr)`: Verified working correctly. Gathers unique symptom names and report IDs into a Python list.
- `size(list)`: Verified working correctly in `WHERE` filters.
- `ORDER BY`: Verified working correctly on aggregated metrics.

---

## 5. Persistence & Restart Verification

- Writes committed to a `.rl` file are flushed to disk.
- Closing the connection and opening a new connection to the same path cleanly recovers all nodes, relationships, and property data.
- Durability was tested and verified with nodes and relationships surviving process and connection restarts.

---

## 6. Error Handling

- Relate surfaces structured exceptions derived from `relate.Error`:
  - `relate.exceptions.ProgrammingError`: Cypher syntax errors, invalid tokens, unclosed clauses.
  - `relate.exceptions.IntegrityError`: Constraint violations.
  - `relate.exceptions.OperationalError`: I/O, storage, or locking conflicts.
- Always catch `relate.Error` in the client abstraction layer and map to domain exceptions so higher layers (services/routes) never leak internal database details.

---

## 7. Thread Affinity & Multi-Threaded Server Model (FastAPI / Uvicorn)

- **Finding:** Relate connections are strictly thread-affine (`threadsafety = 1`). A connection opened on thread A cannot be used on thread B (`ProgrammingError: Relate connection used from a thread other than the one that opened it`).
- **File Lock Constraint:** Relate file storage acquires an exclusive OS lock (`OperationalError: storage locked`). Opening multiple connections to the same file from different threads fails with `storage locked`.
- **Architectural Solution:** `RelateClient` uses a single dedicated worker thread (`concurrent.futures.ThreadPoolExecutor(max_workers=1, thread_name_prefix="relate_worker")`).
- **Benefits:**
  - 100% of Relate calls happen on the single thread that opened the connection.
  - Zero thread-affinity violations across FastAPI lifespan, async/sync worker threads, and TestClient threads.
  - Exactly one connection exists per database file, eliminating `storage locked` errors while preserving single-process MVCC integrity.
