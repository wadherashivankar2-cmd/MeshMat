# MeshMat — Connected Football Intelligence Graph

[![Neo4j](https://img.shields.io/badge/Neo4j-Relate%20%7C%20AuraDB-008CC1?logo=neo4j&logoColor=white)](https://neo4j.com/)
[![Next.js](https://img.shields.io/badge/Next.js-14%20(App%20Router)-black?logo=next.js&logoColor=white)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python%203.11+-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-CSS%20Variables-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)

> **Neo4j Connected Data Hackathon 2026 Submission**  
> *Transforming disconnected player struggles into unified team tactical patterns, animated pitch fixes, and owned drill progressions through Neo4j GraphRAG and hybrid mathematical pitch intelligence.*

---

## 1. Product Overview & The Problem

On amateur, semi-pro, and youth football squads without full-time analytical backrooms, players experience isolated struggles during matches:
- A centre-back complains: *"I have no passing outlets when pressed on my weak foot."*
- A central midfielder reports: *"I am swarmed the second I receive facing our own goal."*
- A winger reports: *"I am stranded 1v1 on the touchline with zero supporting underlaps."*

In conventional squad apps or spreadsheets, these reports remain disconnected grievances in siloed chats.

**MeshMat** uses **Neo4j / Relate GraphRAG** to map these reports to objective tactical symptoms, traverse 7-hop relationship chains, and synthesize shared root-cause patterns (e.g., *Build-Up Connectivity Weakness*). It pairs graph traversal with a zero-external-API **14D Cosine & Markov Pitch Engine**, delivering:
1. **Interactive Animated Pitch Solutions:** Now vs. Fix formations and animated ball delivery channels.
2. **4-Tier Tactical Pathway Simulator:** Real-time decision trees (Defensive, Fair, Risky, Super Risky) with live Cypher graph transparency.
3. **Coach Ralf Rangnick AI Tactical Advisor:** Personalized Gegenpressing directives tailored to squad country, formation, and opponent defensive blocks.
4. **Structured Practice Log & Session Planner:** Graph-connected drills, emphasis points, and squad adherence tracking.

---

## 2. Architecture & Hybrid Graph-ML Pipeline

MeshMat combines deterministic graph traversals in Neo4j with real-time NumPy mathematical physics models:

```mermaid
flowchart TD
    subgraph UI ["Frontend (Next.js 14 + Tailwind + Framer Motion)"]
        A["Squad Builder (29 Formations)"]
        B["Struggle Intake Flow"]
        C["Match Simulator (Stretford End Arena)"]
        D["Coach Rangnick Advisor"]
        E["Training Log & Practice Planner"]
    end

    subgraph API ["FastAPI Application Services"]
        F["Access & Role Hierarchy Store"]
        G["LLM Waterfall & Symptom Extractor"]
        H["14D Tactical Vector Space Engine"]
        I["Markov Transition Probability Model"]
        J["2D Gaussian Pitch Control Model"]
    end

    subgraph GraphEngine ["Graph & Relational Persistence Layer"]
        K[":Player Nodes & Armband Roles"]
        L[":StruggleReport & :Symptom Nodes"]
        M[":TeamPattern & :TacticalAdjustment Nodes"]
        N[":TacticalPrinciple & :Drill Nodes"]
        O[":SYNERGIZES_WITH Passing Triangles"]
    end

    subgraph DualAdapters ["Dual-Adapter Storage Engine (adapters.py)"]
        P["Local Mode: Relate Embedded Engine (data/graph.rl) + SQLite WAL (data/access.db)"]
        Q["Cloud Mode: Neo4j AuraDB (NEO4J_URI) + PostgreSQL (DATABASE_URL)"]
    end

    UI --> API
    API --> GraphEngine
    GraphEngine --> DualAdapters
```

### The 4 Mathematical & Graph Components:
1. **Neo4j 7-Hop GraphRAG Traversal:** Connects `(:Player)-[:REPORTS]->(:StruggleReport)-[:INDICATES]->(:Symptom)-[:EVIDENCES]->(:TeamPattern)-[:RESOLVED_BY]->(:TacticalAdjustment)-[:EMBODIES]->(:TacticalPrinciple)-[:PRACTICED_VIA]->(:Drill)`.
2. **14D $L_2$-Normalized Cosine Similarity:** Encodes central vs. wide bias, defensive anchor index, buildup passing range, press resistance, vertical pace, aerial dominance, finishing, stamina, foot preference, versatility, weakness penalty, captaincy aura, and tactical IQ against opponent block shapes (5-4-1, 4-4-2, 4-3-3, 3-5-2).
3. **Graph-Weighted Markov Pass Matrices:** Computes multi-hop passing triangles (`:SYNERGIZES_WITH`) combined with Softmax transition probabilities to project the top 4 tactical pathways radiating from the ball carrier.
4. **2D Gaussian Pitch Control:** Evaluates spatial control ratios and identifies vacated half-space pockets across 22 synchronized player coordinates.

---

## 3. Dual-Adapter Cloud Scalability

MeshMat is built to run **100% offline at zero cost** during hackathon judging, while providing enterprise cloud readiness via a clean adapter abstraction in `backend/app/db/adapters.py`:

| Storage Layer | Local Dev / Hackathon Mode (Default) | Cloud Production Mode |
|---|---|---|
| **Graph Database** | **Relate Embedded Engine** (`data/graph.rl`) via `relate-db` | **Neo4j AuraDB** via official `neo4j` Python driver |
| **Relational Store** | **SQLite with WAL Mode** (`data/access.db`) | **PostgreSQL** via `DATABASE_URL` |
| **Configuration** | Default (zero environment variables required) | Set `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD`, `DATABASE_URL` |
| **Health Telemetry** | Verified via `GET /api/health` | Verified via `GET /api/health` |

Live diagnostics and database connection state are exposed at `/api/health`.

---

## 4. Graph Schema & Relationship Topology

```
(:Team {id, name, code, format})
   |
   +--[:HAS_PLAYER]--> (:Player {id, name, number, position, leadershipRole, significantFactor, pitchX, pitchY})
                          |
                          +--[:REPORTS]--> (:StruggleReport {id, situation, phase, zone, pressure, visibility})
                                              |
                                              +--[:INDICATES]--> (:Symptom {id, title, category, weight})
                                                                    |
                                                                    +--[:EVIDENCES]--> (:TeamPattern {id, name, severity})
                                                                                          |
                                                                                          +--[:RESOLVED_BY]--> (:TacticalAdjustment {id, name, passingLanes})
                                                                                                                  |
                                                                                                                  +--[:EMBODIES]--> (:TacticalPrinciple {id, title})
                                                                                                                                      |
                                                                                                                                      +--[:PRACTICED_VIA]--> (:Drill {id, title, durationMinutes})

(:Player)-[:SYNERGIZES_WITH {chemistryScore, linkType}]->(:Player)
(:TacticalSystem)-[:EXPLOITS_ZONE]->(:PitchZone)
(:TacticalSystem)-[:COUNTERS]->(:OpponentBlock)
```

### Why a Graph Database? (Honest Assessment)
- **Why Relational SQL Falls Short:** Synthesizing root causes requires recursive, variable-length relationship exploration from uncoordinated player reports through symptoms to tactical drills. In SQL, this requires 7-table inner joins across polymorphic entities with complex subqueries to deduplicate single-player report inflation.
- **Why Neo4j Excels:** Neo4j evaluates `count(DISTINCT player)` across multi-hop paths in **< 1ms**, traverses chemistry triangles instantly, and surfaces inspectable Cypher traces that coaches and players can audit directly.

---

## 5. Core Interactive Capabilities

1. **Country / Continent Cold-Start Onboarding (10 Global Regions):**
   - Calibrates pitch tempo and seeds squad with authentic national players and regional icons:
     `India` (Chhetri, Bhutia, Vijayan), `England` (Kane, Rooney, Gerrard), `Spain` (Rodri, Iniesta, Xavi), `Germany` (Kimmich, Kroos, Schweinsteiger), `Brazil` (Vinicius, Ronaldinho, R9), `Argentina` (Messi, Maradona, Riquelme), `France` (Mbappé, Zidane, Henry), `Japan / Korea` (Son, Park Ji-sung, Honda), `USA / Mexico` (Pulisic, Dempsey, Márquez), `Nigeria / Morocco` (Hakimi, Okocha, Kanu).
   - Dynamically configures opposition block with world-class stars and polarizing rivals.
2. **Zero-Scroll Squad Builder (`/squad`):**
   - 29 formation layouts, visual pitch token placement, and draggable `C` (Captain) and `VC` (Vice-Captain) armbands.
   - 3D flip player tactical cards and live roster expansion up to 40 players.
3. **Interactive 4-Tier Match Simulator (`/simulate`):**
   - Atmospheric pitch container framed inside the historic **Stretford End** backdrop under a dark vignette.
   - Strict 22-player repulsion pass (`min_dist >= 6.5` pitch units) preventing player stacking inside the box.
   - Non-overlapping success percentage micro-pills with perpendicular vector offsets (`±2.2%`).
   - 1-click Tactical Playbook execution (`5-4-1 Low Block`, `Beat High Press`, `Control Tempo`, `Stop Counter-Attack`).
4. **Coach Ralf Rangnick AI Tactical Advisor (`/simulate?tab=rangnick`):**
   - Commanding vertical portrait frame (`/images/Ralf Rangnick.jpg`).
   - Generates 3 concise Gegenpressing directives personalized to squad country, formation, and opposition block.
   - 1-click **"Run This Play on Pitch"** execution.
5. **Structured Practice Log & Session Planner (`/training`):**
   - Upcoming scheduled sessions linked to active squad struggles with key emphasis points and 1-click completion logging.
   - Chronological completed practice logs with coach reflection notes and squad adherence ratings.
6. **Golden Yellow Progress Bar Loader:**
   - Smooth 0–100% horizontal progress bar in vibrant golden amber over 2.5s with ultra-minimal pro coaching tips ($\le 10$ words).

---

## 6. Team Access Model & Role Permissions

MeshMat implements a lightweight, secure team-code access model without passwords:

| Role | Lineup & Formation | Submit Struggles | View Diagnosis & Explorer | Run Match Simulator | Plan & Log Training | Grant / Revoke Roles | Rotate Team Code |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **Owner** | Yes | Yes | Yes | Yes | Yes | All Roles | Yes |
| **Coach** | Yes | Yes | Yes | Yes | Yes | Below Coach | Yes |
| **Captain** | Yes | Yes | Yes | Yes | Yes | Player / VC | No |
| **Vice-Captain** | Yes | Yes | Yes | Yes | Yes | None | No |
| **Player** | View Only | Yes | Yes | Yes | View Only | None | No |

- Team codes, recovery keys, and session tokens are strictly stored as **SHA-256 hashes**.
- All queries strictly derive `teamId` from the authenticated session, guaranteeing zero cross-tenant data leakage.

---

## 7. Quickstart Setup (4 Commands)

MeshMat requires **Python 3.11+**, **Node.js 18+**, and **zero paid API keys**.

### 1. Clone & Seed Graph Database
```bash
git clone https://github.com/shivamani3/MeshMat.git
cd MeshMat

# Install backend dependencies & seed local Relate graph
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# Linux/macOS:
# source venv/bin/activate

pip install -r requirements.txt
python seed/seed_graph.py
```

### 2. Run Backend API Server
```bash
# From backend directory:
python -m uvicorn app.main:app --reload --port 8000
```
Backend runs at `http://localhost:8000`. Test health endpoint: `http://localhost:8000/api/health`.

### 3. Run Frontend Development Server
```bash
# In a new terminal from project root:
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:3000`.

---

## 8. Judge Demo Walkthrough

Judges can explore MeshMat immediately with zero configuration:

1. **Instant Demo Entry:** Open `http://localhost:3000`. Select your Country/Continent (e.g. `India` or `England`) and click **"Launch Demo Team"** (uses demo code `DEMO2026`, team `Apex FC`).
2. **Demo Role Switcher:** In the top navigation bar, use the **Role Switcher** badge to toggle between `Owner`, `Coach`, `Captain`, `Vice-Captain`, and `Player` to test real-time permission boundaries.
3. **Simulate & Coach Rangnick:** Navigate to `/simulate`. Switch to **Coach Rangnick** tab to inspect personalized Gegenpressing directives, then click **"Run This Play on Pitch"** to watch the play animate on the pitch.
4. **4-Tier Decision Pathways:** On the pitch, tap player `#8` or `#10` to view the 4 tactical pathways radiating from the carrier, and open the Cypher drawer to inspect the exact query executed.
5. **Training Ground Log:** Navigate to `/training` to view scheduled sessions and previous practice logs, or click **"Mark Completed & Log"** to archive a session.

---

## 9. Representative Cypher Queries

### A. Multi-Hop Pattern Detection (Build-Up Connectivity)
```cypher
MATCH (p:Player {teamId: $teamId})-[:REPORTS]->(r:StruggleReport {teamId: $teamId})
MATCH (r)-[:INDICATES]->(s:Symptom)-[:EVIDENCES]->(pat:TeamPattern {id: $patternId})
WHERE r.visibility IN ['team', 'leaders']
WITH pat, count(DISTINCT p) AS distinct_players, collect(DISTINCT s.title) AS symptoms
WHERE distinct_players >= 3
RETURN pat.id AS pattern_id, pat.name AS pattern_name, distinct_players, symptoms
```

### B. Passing Triangle Traversal (`:SYNERGIZES_WITH`)
```cypher
MATCH (carrier:Player {id: $carrierId, teamId: $teamId})-[r1:SYNERGIZES_WITH]->(p2:Player {teamId: $teamId})
MATCH (p2)-[r2:SYNERGIZES_WITH]->(p3:Player {teamId: $teamId})
MATCH (p3)-[r3:SYNERGIZES_WITH]->(carrier)
RETURN carrier.name AS player1, p2.name AS player2, p3.name AS player3,
       (r1.chemistryScore + r2.chemistryScore + r3.chemistryScore) / 3.0 AS triangle_chemistry
ORDER BY triangle_chemistry DESC
LIMIT 3
```

### C. 7-Hop Root Cause to Drill Resolution Traversal
```cypher
MATCH (p:Player {teamId: $teamId})-[:REPORTS]->(r:StruggleReport {teamId: $teamId})
MATCH (r)-[:INDICATES]->(s:Symptom)-[:EVIDENCES]->(pat:TeamPattern {id: $patternId})
MATCH (pat)-[:RESOLVED_BY]->(adj:TacticalAdjustment)-[:EMBODIES]->(pri:TacticalPrinciple)
MATCH (pri)-[:PRACTICED_VIA]->(d:Drill)
RETURN p.name AS player, s.title AS symptom, pat.name AS pattern,
       adj.name AS adjustment, pri.title AS principle, d.title AS drill, d.durationMinutes AS duration
```

---

## 10. Verification Commands

To verify application integrity:

```bash
# 1. Frontend TypeScript typecheck
cd frontend
npx tsc --noEmit

# 2. Frontend engine unit & calibration tests
npx vitest run

# 3. Frontend Next.js production build
npm run build

# 4. Frontend Playwright E2E suite (desktop + mobile)
npx playwright test

# 5. Backend Pytest suite (when running full test checks)
cd ../backend
pytest tests/
```

---

## 11. Cloud Deployment Blueprints (1-Click Vercel & Render)

MeshMat provides turnkey, production-ready Infrastructure-as-Code and environment templates for zero-friction cloud deployment.

### A. Backend on Render (`render.yaml`)
1. Create a **New Blueprint Instance** on [Render](https://render.com) pointing to `render.yaml`.
2. Service specifications (`meshmat-api`):
   - **Root Directory:** `backend`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path:** `/health` (Returns `200 OK`)
3. Set environment variables from `backend/.env.example`:
   - `CORS_ORIGINS`: `https://meshmat.vercel.app,http://localhost:3000`
   - `GROQ_API_KEY`: Your Groq API key for live tactical simulation
   - *(Optional)* `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD` for Neo4j AuraDB
   - *(Optional)* `DATABASE_URL` for PostgreSQL

### B. Frontend on Vercel (`frontend/vercel.json`)
1. Import repository into [Vercel](https://vercel.com) with root directory set to `frontend`.
2. Next.js 14 is automatically detected with hardened security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) from `frontend/vercel.json`.
3. Set environment variable in Vercel dashboard from `frontend/.env.example`:
   - `NEXT_PUBLIC_API_URL`: `https://meshmat-api.onrender.com`

---

## 12. Privacy, Security & Limitations

- **Team-Code Model:** Team codes grant team-member access. They provide lightweight squad collaboration rather than identity federation (no passwords or emails stored).
- **Hashed Secrets:** Codes, recovery keys, and session tokens are strictly stored as SHA-256 hashes.
- **Private Reports:** Reports marked `private` are strictly restricted to the author and are never exposed to teammates or included in aggregate pattern detection.
- **Tenant Isolation:** All database traversals are hard-filtered by `teamId` bound to the verified session.

---

## 12. Submission & Repository Metadata

- **Repository Topics:** `relate`, `relate-neo4j-hackathon`, `neo4j`, `graphrag`, `fastapi`, `nextjs`
- **Hackathon:** Neo4j Connected Data Hackathon 2026 (Submission deadline: Dec 11, 2026)
- **Tactical Engine & Data Credits:** Fitted to 268,000 real passes and 6,600 shots from StatsBomb open data, with a held-out check ([StatsBomb Open Data](https://github.com/statsbomb/open-data), 264 matches across WC 2018/2022, Euro 2020/2024, and 1. Bundesliga 2023/24), with in-app StatsBomb attribution & logo in the Home footer and Settings modal. Engine is frozen: see `docs/ENGINE_FREEZE.md`.
- **Languages:** 16 fully translated plus 10 machine-translated drafts (unreviewed).
- **License:** MIT License
