# MeshMat

**Turning fragmented player struggle reports into team tactical intelligence, format-calibrated `5v5 / 7v7 / 9v9 / 11v11` pitch simulations, and owned training drills — powered by Relate by Neo4j.**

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
- **Probes:** `/healthz` (liveness), `/readyz` (readiness with `db_mode` and Relate status), and `/api/health`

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
| `/` | Top-center interactive `MeshMat` crest with hover floodlight flicker and keepy-uppy juggling physics (`KeepyUppyOverlay`); explicit **Select Team for Your Session** modal (`TokenTeamPickerModal`) for indexed `2-Hour` (`2h`) vs. `30-Day` (`30d`) session tokens; `Launch Demo XI`, `Create Team` (with `5v5 / 7v7 / 9v9 / 11v11` format selector), and `Join with Code`. |
| `/squad` | `Seed XI` / format-exact seeding, attribute-weighted `Auto-build`, mobile **tap-to-select + tap-to-swap** and drag-and-drop position swapping preserving Captain (`C`) and Vice-Captain (`VC`) armbands, Attribute-Driven Formation Recommender across all formats, 3D player flip cards, and Team Chat & Weekly Log drawer. |
| `/simulate` | Format-calibrated `5v5 / 7v7 / 9v9 / 11v11` pass/shot engine fitted to Hudl StatsBomb Open Data, tap-to-pass & Swap Mode position swapping, `Pass Risk`, `Tactical Style`, `Tempo`, `Pass Delivery`, and player attributes; crimson-to-amber precision needle shot vector, `10px` goal-mouth target reticle, `Shoot X%` pill, and `>= 40%` shot-on-target `GOAL!` conversion. |
| `/improve` | Persistent **Logged Weaknesses** ledger (`Player -[:EXHIBITS]-> Symptom -[:IMPROVED_BY]-> Drill`), debounced keyboard autocomplete search (`SearchAutocomplete`), 3-step animated drill visualizer, 10-topic / 60+ Q&A tactical library, and structured coaching assistant. |
| `/training` | Scheduled drill plan & session logs connected to diagnosed graph principles, format-tagged drill search, and Captain (`C`) / Vice-Captain (`VC`) role-gated edit and delete permissions. |
| `/intelligence` | Live multi-hop Relate graph explorer (`Live graph` via FastAPI with automatic `Offline snapshot` fallback), `All / 5v5 / 7v7 / 9v9 / 11v11` format filters, node/edge inspector, exploded 3D layer view, and transparent Cypher inspection drawer. |

---

## Multi-Format Support, Physics, Load Balancing & Persistence

### 1. Multi-Format Squads (`5v5`, `7v7`, `9v9`, `11v11`)
Teams choose their match format during creation or directly on `/squad` and `/simulate` via `>= 44px` mobile format pills (`frontend/lib/formats.ts` and `backend/app/formats.py`):
- **`5v5` (`4 + 1 GK`):** `25×40m` pitch, formations `1-2-1 Diamond`, `2-2 Box`, `3-1 Low Block`, no offside, GK sweeper-pivot build-up outlet enabled.
- **`7v7` (`6 + 1 GK`):** `40×60m` pitch, formations `2-3-1 Standard`, `3-2-1 Compact`, `2-1-2-1 Diamond`, retreat-line rules, GK CB distribution enabled.
- **`9v9` (`8 + 1 GK`):** `55×75m` pitch, formations `3-2-3`, `3-3-2 Control`, `2-4-2 High Press`, final-third offside active.
- **`11v11` (`10 + 1 GK`):** `68×105m` FIFA pitch with 29 tactical formations and full offside rules.

### 2. Format-Calibrated Simulation Physics
[`frontend/lib/simulate/format-engine.ts`](frontend/lib/simulate/format-engine.ts) calibrates the core engine for smaller pitches while keeping `11v11` identical to the baseline:
- **Pass corridor & press scaling:** Scales interception corridor widths (`1.45×` in `5v5`, `1.25×` in `7v7`, `1.12×` in `9v9`), press-turnover decay, and format-specific offside rules (`applyFormatPassCalibration`), plus GK back-pass outlets in `5v5`/`7v7`.
- **Shot xG distance decay:** Calibrates effective shooting range (`16m` in `5v5`, `22m` in `7v7`, `26m` in `9v9`, `30m` in `11v11`) via `applyFormatShotCalibration`.
- **Format-matched opponents:** `getFormatOpponents` renders `5`, `7`, `9`, or `11` defenders in matching shapes.

### 3. Multi-Origin Load Balancing & Peak-Hour Warmup
- **Frontend (`frontend/lib/api.ts`):** Reads comma-separated `NEXT_PUBLIC_API_URLS` (falling back to `NEXT_PUBLIC_API_BASE_URL` / `NEXT_PUBLIC_API_URL`) and routes requests with EWMA latency health-weighted round-robin, automatic 5xx/network failover, a 30-second circuit breaker per origin, and in-flight `GET` request coalescing.
- **Backend (`backend/app/main.py`):** Protects embedded Relate calls with `asyncio.Semaphore(8)` and a bounded 60-second `TTLCache` (invalidated on writes), while keeping `/health`, `/healthz`, `/readyz`, and `/api/health` unqueued.
- **Keep-Alive (`.github/workflows/keep-alive.yml`):** Pings `/healthz` every 14 minutes during peak match hours (`16:00–23:30 IST` / `10:30–18:00 UTC` daily) so free-tier Render containers stay warm before evening kickoffs.

### 4. Turso / libSQL Shared Persistence + SQLite Fallback
- **Dual-driver relational store (`backend/app/db/adapters.py`, `backend/app/services/access.py`):** When `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are set, connects to Turso over the Hrana v2 HTTP pipeline (`libsql://` normalized to `https://.../v2/pipeline`) so teams (including `format`), 30-day tokens, team chat logs, weekly logs, training sessions, and logged weaknesses persist across Render redeploys and replicas.
- **Zero-config local fallback:** When Turso env vars are unset, automatically falls back to local SQLite at `data/runtime/access.db`. Both `/health` and `/readyz` expose `db_mode` (`"turso"` or `"local_sqlite"`).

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
- **Zero API keys required** — deterministic tactical reasoning, Relate Cypher queries, SQLite fallback, and the simulation engine run completely offline/locally. Copy [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example) for production Turso or multi-origin deployments.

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
| `data/runtime/access.db` | Gitignored | Local SQLite fallback relational store used when `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` are unset. |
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
