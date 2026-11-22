# MeshMat — Football Intelligence Graph

Players on a coachless team each report a different struggle. MeshMat connects those reports into shared team patterns using Neo4j Relate, turning disconnected player complaints into visual pitch adjustments, actionable owned tasks (fragments), and drills.

## Architecture

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Framer Motion
- **Backend:** FastAPI, Python
- **Graph Database:** Neo4j Relate (Cypher-driven pattern detection)
- **Access Store:** SQLite (`data/access.db`)

## Project Structure

```
backend/
  app/
    main.py
    relate_client.py
    schema.py
    queries.py
    routes/
    services/
  seed/
    seed_graph.py
    data/
  tests/
frontend/
  app/
  components/
data/
docs/
```

## Setup & Development

### Backend
```bash
cd backend
python -m uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm run dev
```

### Tests
```bash
# Backend tests
pytest backend/tests

# Frontend build & typecheck
cd frontend
npx tsc --noEmit
npm run build
```
