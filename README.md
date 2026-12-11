# MeshMat

**Turning fragmented player struggle reports into team tactical intelligence, interactive 11v11 pitch simulations, and owned training drills — powered by Relate by Neo4j.**

![Relate Single-File Store](https://img.shields.io/badge/Relate-Single--File%20Store-10B981?style=flat-square)
![Graph Size](https://img.shields.io/badge/Graph-214%20Nodes%20%7C%20360%20Relationships-059669?style=flat-square)
![Frontend](https://img.shields.io/badge/Frontend-Next.js%20%2B%20TypeScript-0F172A?style=flat-square)
![Backend](https://img.shields.io/badge/Backend-FastAPI%20%2B%20Python%203.11%2B-1E293B?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-334155?style=flat-square)

---

## Live Deployment

- **Web App (Vercel):** https://mesh-mat.vercel.app
- **API & Relate Graph Service (Render):** https://meshmat-api.onrender.com
- **API Health & Graph Check:** https://meshmat-api.onrender.com/health

---

## Use case

Amateur, academy, and semi-pro football squads routinely lose tactical feedback between matchday and midweek training. Individual players notice recurring breakdowns—receiving back-to-goal under pressure, isolated wingers, late counter-press triggers—yet those signals stay trapped in scattered chats or subjective post-match impressions. Coaches lack a structured way to verify whether an issue is isolated to one player or shared across the squad, and captains lack concrete pitch adjustments and owned training tasks to fix it.

**Who benefits:**
- **Players** log match-phase struggle reports (with privacy controls: `Private`, `Leaders`, or `Team`) and track personal weaknesses and assigned tasks.
- **Captains & Vice-Captains** manage scheduled training sessions (`Edit` / `Delete` role-gated) and coordinate squad readiness via Team Chat & Weekly Logs.
- **Coaches & Owners** query shared squad patterns in Cypher, test tactical shape changes on an interactive 11v11 pitch simulator, and assign drills directly to the players involved.

### 7-Hop Tactical Reasoning Chain

```mermaid
flowchart LR
    P[":Player"] -->|":SUBMITTED"| R[":StruggleReport"]
    R -->|":MAPS_TO"| S[":Symptom"]
    S -->|":MAY_INDICATE"| TP[":TeamPattern"]
    TP -->|":SUGGESTS"| TA[":TacticalAdjustment"]
    TA -->|":ADDRESSES"| PRI[":TacticalPrinciple"]
    PRI -->|":IMPROVED_BY"| D[":Drill"]
    TA -->|":BROKEN_INTO"| AF[":ActionFragment"]
    AF -->|":ASSIGNED_TO"| P
    P -->|":OWNS_TASK"| AF
```

Pattern detection requires at least **3 distinct players** (`count(DISTINCT p.id) >= 3`) and **2 distinct symptoms** (`size(symptoms) >= 2`) before promoting a recurring `:TeamPattern`, preventing repeated reports from one player from inflating team-level evidence.

### Feature & Graph Integration Table

| Route | Capabilities & Implementation Highlights |
|---|---|
| `/` | Top-center interactive `MeshMat` crest with hover floodlight flicker and keepy-uppy juggling physics (`KeepyUppyOverlay`); explicit **Select Team for Your Session** modal (`TokenTeamPickerModal`) for indexed `2-Hour` (`2h`) vs. `30-Day` (`30d`) session tokens; `Launch Demo XI`, `Create Team`, and `Join with Code`. |
| `/squad` | `Seed XI` and attribute-weighted `Auto-build`, smooth drag-and-drop position swapping preserving Captain (`C`) and Vice-Captain (`VC`) armbands, Attribute-Driven Formation Recommender, 3D player flip cards, and Team Chat & Weekly Log drawer backed by Relate. |
| `/simulate` | Deterministic 11v11 pass/shot engine fitted to Hudl StatsBomb Open Data, integrating `Pass Risk`, `Tactical Style`, `Tempo`, `Pass Delivery`, and player attributes; crimson-to-amber precision needle shot vector, `10px` goal-mouth target reticle, `Shoot X%` dark-glass pill, `GOAL!` emerald border pulse, and `>= 40%` shot-on-target `GOAL!` conversion (`resolveShotAttemptWithConversion`). |
| `/improve` | Persistent **Logged Weaknesses** ledger (`Player -[:EXHIBITS]-> Symptom -[:IMPROVED_BY]-> Drill`), 3-step animated drill visualizer, 10-topic / 60+ Q&A tactical library, and structured coaching assistant across multiple languages (including Deutsch, English, Español, Français, العربية, and more). |
| `/training` | Scheduled drill plan connected to diagnosed graph principles, with Captain (`C`) and Vice-Captain (`VC`) role-gated edit and delete permissions and read-only lock badges for standard players. |
| `/intelligence` | Live multi-hop Relate graph explorer (`Live graph` via FastAPI with automatic `Offline snapshot` fallback), interactive node/edge inspector, exploded 3D layer view, and transparent Cypher inspection drawer. |

---

## How it uses Relate

- **Mode:** `single file` — embedded Relate (`relate_local`) graph database stored at `data/seed/graph.rl` (214 seeded tactical nodes and 360 relationships) and copied automatically on startup to `data/runtime/graph.rl` via `ensure_runtime_graph()` in [`backend/app/relate_client.py`](backend/app/relate_client.py), paired with [`frontend/lib/graph/snapshot.json`](frontend/lib/graph/snapshot.json) for zero-backend offline inspection. All Relate connections run through `RelateClient` on a dedicated single-worker thread executor, and all Cypher queries are centralized in [`backend/app/queries.py`](backend/app/queries.py) to execute multi-hop traversals from player match reports to actionable training drills.
- **Why this mode:** Local single-file storage delivers deterministic multi-hop Cypher traversal across sessions without external database credentials, ensuring zero-config clone-and-run reproducibility and direct on-disk inspection by judges.
- **What the graph models:**
  - **Core 7-hop & Action nodes:**
    - `:Player` (`id`, `teamId`, `memberId`, `name`, `number`, `position`, `status`, `playing`, `preferredFoot`, `canAlsoPlay`, `strengths`, `weaknesses`, `leadershipRole`, `significantFactor`, `pitchX`, `pitchY`, `slotId`, `slotLabel`)
    - `:StruggleReport` (`id`, `teamId`, `situation`, `comment`, `visibility`, `createdAt`, `isSpare`)
    - `:Symptom` (`id`, `name`, `category`)
    - `:TeamPattern` (`id`, `teamId`, `name`, `description`)
    - `:TacticalAdjustment` (`id`, `title`, `description`, `formationBefore`, `formationAfter`, `lanes`, `moves`)
    - `:TacticalPrinciple` (`id`, `title`, `description`)
    - `:Drill` (`id`, `title`, `setup`, `coachingPoints`, `durationMinutes`)
    - `:ActionFragment` (`id`, `teamId`, `task`, `kind`, `status`, `feedback`, `updatedAt`)
  - **Supporting team & collaboration nodes:** `:Team`, `:TacticalSystem`, `:OpponentBlock`, `:SessionWindow`, `:PlayerWeakness`, `:TeamMessage`, `:WeeklyLog`.
  - **Cypher relationship types:** `SUBMITTED`, `MAPS_TO`, `MAY_INDICATE`, `SUGGESTS`, `ADDRESSES`, `IMPROVED_BY`, `BROKEN_INTO`, `GENERATES`, `ASSIGNED_TO`, `OWNS_TASK`, `HAS_PLAYER`, `EXHIBITS`, `INDICATES`, `REQUIRES_FIX`, `EMBODIES`, `PRACTISED_BY`, `SYNERGIZES_WITH`, `COUNTERS`, `EXPLOITS_ZONE`, `HAS_SESSION_WINDOW`, `HAS_MESSAGE`, `HAS_WEEKLY_LOG`.
  - See [`docs/GRAPH_MODEL.md`](docs/GRAPH_MODEL.md) for the full edge breakdown and verification notes.

---

## Setup and run

### Prerequisites
- **Python 3.11+** (with `pip`)
- **Node.js 20+** (with `npm`)
- **Zero API keys required** — deterministic tactical reasoning, Relate Cypher queries, and the simulation engine run completely offline/locally.

### 1. Start the Backend (FastAPI + Relate)

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

On startup, `RelateClient` automatically copies `data/seed/graph.rl` to `data/runtime/graph.rl` if missing and exposes `/health` and `/api/*`.

### 2. Start the Frontend (Next.js)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. (Note: the frontend also runs standalone with full tactical simulation, local team persistence, and `Offline snapshot` graph exploration if the backend is not running.)

### 3. Verification Commands

```bash
# Backend tests (stop any running uvicorn process first so data/runtime/graph.rl is not file-locked)
cd backend
pytest

# Frontend unit & statistical calibration tests (Vitest)
cd frontend
npm test -- --run

# Frontend TypeScript & production build
cd frontend
npx tsc --noEmit && npm run build

# End-to-end browser verification (Playwright)
cd frontend
npx playwright test
```

---

## Where the data lives

| Path | Tracking | Purpose |
|---|---|---|
| [`data/seed/graph.rl`](data/seed/graph.rl) | Committed & tracked | Canonical seeded Relate single-file graph store (**214 nodes**, **360 relationships**). |
| `data/runtime/graph.rl` | Gitignored | Active writable runtime copy created automatically from `data/seed/graph.rl` via `ensure_runtime_graph()`. |
| [`frontend/lib/graph/snapshot.json`](frontend/lib/graph/snapshot.json) | Committed & tracked | Captured JSON snapshot of the Relate multi-hop graph enabling zero-backend `Offline snapshot` inspection on `/intelligence`. |

---

## AI & Third-Party Tools Disclosure

In accordance with the **Relate by Neo4j Hackathon Official Rules (Sections 3, 4 & 8)**:

- **Graph Database & Query Engine:** `Relate by Neo4j` (`relate-db` / `relate_local`), executing embedded Cypher queries over a single-file `.rl` store.
- **Hosting & Infrastructure:** Hosted on **Vercel** (frontend) and **Render** (backend API & Relate graph service).
- **Open-Source Frameworks & Libraries:**
  - **Frontend:** Next.js 14, React 18, TypeScript, Tailwind CSS, Framer Motion, Lucide React, Zod, Vitest, Playwright.
  - **Backend:** FastAPI, Uvicorn, Pydantic, NumPy, SQLite, HTTPX, Pytest.
- **Open Match Data Attribution:** Tactical pass/shot probability models in `/simulate` are fitted to **Hudl StatsBomb Open Data** (264 matches across FIFA World Cup 2022 & 2018, UEFA Euro 2024 & 2020, and 1. Bundesliga 2023/24).
- **Visual Assets:** Hero photography on `/` by Connor Coyne (`@concoyne`) via Unsplash License (see [`docs/ASSETS.md`](docs/ASSETS.md)). All player avatars, pitch graphics, crests, and icons are generated locally in code via inline SVG/Canvas.
- **AI-Assisted Development Tools:** Parts of codebase scaffolding, refactoring, UI styling, Playwright E2E test scaffolding, and documentation were assisted using **Gemini** in **Antigravity IDE** and **GitHub Copilot**. All tactical graph schemas, Cypher queries, physics simulations, and seed datasets were reviewed, tested, and verified by the author.
- **Branding & Affiliation Disclaimer (Section 8):** MeshMat is an independent hackathon submission created for the Relate by Neo4j Hackathon and is not officially affiliated with, endorsed by, or sponsored by Neo4j, Inc.

---

## Honest limits

- **Synthetic squad & fitted priors:** The seeded squad (`Demo XI`), struggle reports, and drills are synthetic coaching fixtures. Simulation probabilities are fitted to aggregate Hudl StatsBomb Open Data event distributions rather than live optical tracking feeds.
- **Single-writer file lock on Relate runtime store:** Embedded Relate opens `data/runtime/graph.rl` with an exclusive write lock, so stop any running `uvicorn` instance before executing `pytest` against the shared runtime store.
- **Local device persistence in offline mode:** When running the frontend without the FastAPI server, team codes (`Join with Code`), `2h`/`30d` session tokens, and squad edits persist locally in browser storage (`localStorage`) on the current device.

---

## License

Licensed under the [MIT License](LICENSE).
