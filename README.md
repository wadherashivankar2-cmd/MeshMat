# MeshMat: A football tactics simulator on a connected graph

Relate-only project using Neo4j-compatible Cypher.

## Use case

Amateur, semi-pro, and youth squads talk about match issues in disconnected chats. MeshMat connects **players**, **struggle reports**, **symptoms**, **team patterns**, **tactical adjustments**, **principles**, and **drills** in a single graph, alongside **passes** and **CAN_ALSO_PLAY** versatility links, so coaches can trace recurring tactical problems from individual reports to pitch fixes and training drills.

## How it uses Relate

- **Mode:** single file
- **Why this mode:** one inspectable file, no server, copied to a runtime folder so the committed store is never modified
- **What the graph models:** `Player-[:REPORTS]->StruggleReport-[:INDICATES]->Symptom-[:EVIDENCES]->TeamPattern-[:RESOLVED_BY]->TacticalAdjustment-[:EMBODIES]->TacticalPrinciple-[:PRACTICED_VIA]->Drill`. Seed: 214 nodes, 3 patterns, 11 drills (checked via `/health` and the API; live Cypher in `backend/app/queries.py` uses `SUBMITTED -> MAPS_TO -> MAY_INDICATE -> SUGGESTS -> ADDRESSES -> IMPROVED_BY` — see [docs/GRAPH_MODEL.md](docs/GRAPH_MODEL.md) for verified vs `NOT VERIFIED` edge labels).

## Setup and run

**Backend** (from `backend/`):

```bash
pip install -r requirements.txt
python -m uvicorn app.main:app --port 8000
```

Authenticate a demo session via `POST /api/auth/demo`.

**Frontend:**

```bash
cd frontend
npm ci
npm run dev
```

- Open `/intelligence` (badge shows `Live graph` when connected to the backend, or `Offline snapshot` when the backend is stopped).
- Demo shortcut (no backend required): `/simulate?demo=1`.

## Where the data lives

- `data/seed/graph.rl` (committed)
- `data/runtime/` (created on first start, gitignored)

## Honest limits

- Rule-based engine fitted to **StatsBomb Open Data** (credit: StatsBomb); held-out fit is partial (15/24 and 8/24).
- Newer tactical effects and **Manager Fit** are design assumptions, not empirically fitted.
- Locales include 16 translated languages plus 10 machine-translated drafts.
- `/intelligence` falls back to an `Offline snapshot` when the backend is unavailable.
- **Tests:** Backend `python -m pytest` (from `backend/`), frontend unit tests `npx vitest run` (from `frontend/`, 29 files / 130 tests), and E2E `npx playwright test` (from `frontend/`, 116 tests).
- Seed XI uses real player names (for hackathon demonstration only).
- **Assets:** All avatars, covers, and pitch visuals are generated in code except the StatsBomb logo and the home hero photo; see [docs/ASSETS.md](docs/ASSETS.md).
- **Home hero photo (`frontend/public/media/home-hero.webp`):** Provided by the project owner, who states it is free of copyright restrictions; the source and licence are not recorded in this repository and are not independently verified; not covered by the MIT licence of the code.

## License

- Code is under the MIT License (see [LICENSE](LICENSE)).
- Match data comes from StatsBomb Open Data and remains under StatsBomb's own terms (see the in-app credits).
- Generated avatars and backgrounds are part of the project code.
