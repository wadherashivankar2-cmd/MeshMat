# MeshMat
Tactical intelligence and deterministic match simulation for football squads, powered by a persistent Relate knowledge graph.

## Use case

Amateur, semi-pro, and youth squads discuss match issues in disconnected chats where recurring tactical problems get lost. MeshMat turns individual player match symptoms into concrete formation adjustments, coaching principles, and training drills by connecting squad evidence in a single persistent knowledge graph.

The core 7-hop graph chain links:

`Player -> Report (StruggleReport) -> Symptom -> Pattern (TeamPattern) -> Adjustment (TacticalAdjustment) -> Principle (TacticalPrinciple) -> Drill`

Alongside **Squad** (`teamId`-scoped roster, roles, and Action Board `ActionFragment` ownership) and **Match** simulation (`/simulate` deterministic passing/shot evaluation fitted to StatsBomb open data), coaches can trace every diagnosed team pattern back to distinct player reports and forward to pitch fixes and drills.

## How it uses Relate

- **Mode:** `single file` — an embedded local Relate graph database (`data/seed/graph.rl`) copied on first backend startup to `data/runtime/graph.rl` (via `ensure_runtime_graph()` in `backend/app/relate_client.py`) so the committed seed store stays immutable while live mutations persist across sessions. In addition, `frontend/lib/graph/snapshot.json` provides a pre-serialized offline graph snapshot exported from `relate_local` so judges can inspect `/intelligence` even without running the backend or external cloud services.
- **Why this mode:** Persistent local file storage enables deterministic multi-hop Cypher traversal across sessions without external database servers, gives judges zero-setup clone-and-run reproducibility, and keeps the entire graph state directly inspectable on disk.
- **What the graph models:**
  - **Node labels & key properties:**
    - `:Player` (`id`, `teamId`, `memberId`, `name`, `number`, `position`, `status`, `playing`)
    - `:StruggleReport` (`id`, `teamId`, `situation`, `comment`, `visibility`, `createdAt`)
    - `:Symptom` (`id`, `name`, `category`)
    - `:TeamPattern` (`id`, `teamId`, `name`, `description`)
    - `:TacticalAdjustment` (`id`, `title`, `description`, `formationBefore`, `formationAfter`)
    - `:TacticalPrinciple` (`id`, `title`, `description`)
    - `:Drill` (`id`, `title`, `setup`, `coachingPoints`, `durationMinutes`)
    - `:ActionFragment` (`id`, `teamId`, `playerId`, `task`, `status`, `feedback`, `updatedAt`)
  - **Relationship types (verified in `backend/app/queries.py` & [docs/GRAPH_MODEL.md](docs/GRAPH_MODEL.md)):**
    - `(:Player)-[:SUBMITTED]->(:StruggleReport)`
    - `(:StruggleReport)-[:MAPS_TO]->(:Symptom)`
    - `(:Symptom)-[:MAY_INDICATE]->(:TeamPattern)`
    - `(:TeamPattern)-[:SUGGESTS]->(:TacticalAdjustment)`
    - `(:TacticalAdjustment)-[:ADDRESSES]->(:TacticalPrinciple)`
    - `(:TacticalPrinciple)-[:IMPROVED_BY]->(:Drill)`
    - `(:TacticalAdjustment)-[:BROKEN_INTO / :GENERATES]->(:ActionFragment)`
    - `(:ActionFragment)-[:ASSIGNED_TO]->(:Player)` and `(:Player)-[:OWNS_TASK]->(:ActionFragment)`

## Setup and run

**Prerequisites:** Python 3.11+, Node.js 20+

1. **Backend setup & running:**

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

2. **Frontend setup & running:**

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` (and `/intelligence` — the badge shows `Live graph` when connected to the backend, or `Offline snapshot` when the backend is stopped; `/simulate?demo=1` works standalone without the backend).

3. **Verification tests:**

```bash
# Backend (from backend/)
pytest

# Frontend unit & E2E tests (from frontend/)
npm test
npx playwright test
```

## Where the data lives

- **`data/seed/graph.rl`** — committed persistent Relate single-file store with seeded players, reports, symptoms, patterns, adjustments, principles, drills, and action fragments.
- **`data/runtime/graph.rl`** — runtime working copy created automatically from `data/seed/graph.rl` on backend startup (gitignored so local edits never dirty the committed seed).
- **`frontend/lib/graph/snapshot.json`** — committed serialized Relate graph snapshot (`source: "relate_local, root data/graph.rl"`) used by `/intelligence` in offline mode.

## Honest limits

- Rule-based engine fitted to **StatsBomb Open Data** (credit: StatsBomb); held-out fit is partial (15/24 and 8/24).
- Newer tactical effects and **Manager Fit** are design assumptions, not empirically fitted.
- Locales include 16 translated languages plus 10 machine-translated drafts.
- `/intelligence` falls back to an `Offline snapshot` when the backend is unavailable.
- Seed XI uses real player names (for hackathon demonstration only).
- **Assets:** All avatars, covers, and pitch visuals are generated in code except the StatsBomb logo and the home hero photo; see [docs/ASSETS.md](docs/ASSETS.md).
- **Home hero photo (`frontend/public/media/home-hero.webp`):** Photo by Connor Coyne (`@concoyne`) on Unsplash, licensed under the Unsplash License (free for commercial and non-commercial use); converted to WebP (800x1066).

## License

- Code is under the MIT License (see [LICENSE](LICENSE)).
- Match data comes from StatsBomb Open Data and remains under StatsBomb's own terms (see the in-app credits).
- Generated avatars and backgrounds are part of the project code.
