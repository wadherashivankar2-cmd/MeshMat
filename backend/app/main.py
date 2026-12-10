import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from app.relate_client import get_relate_client
from app.routes import auth, fragments, improve, intelligence, simulate, squad, struggles, teams, training


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialize Relate client connection
    client = get_relate_client()
    client.connect()
    yield
    # Shutdown: Cleanly flush WAL and close Relate connection
    client.close()


app = FastAPI(
    title="MeshMat API",
    description="Football Intelligence Graph API",
    version="0.1.0",
    lifespan=lifespan,
)

# Configurable CORS origins supporting local development, staging, and production domains
cors_origins_env = os.getenv("CORS_ORIGINS", "").strip()
if not cors_origins_env or cors_origins_env == "*":
    allow_origins = ["*"]
    allow_origin_regex = r"^https?://.*"
else:
    allow_origins = [o.strip() for o in cors_origins_env.split(",") if o.strip()]
    allow_origin_regex = None

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins if not allow_origin_regex else [],
    allow_origin_regex=allow_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)

# Register API routes
app.include_router(auth.router)
app.include_router(squad.router)
app.include_router(squad.team_compat_router)
app.include_router(struggles.router)
app.include_router(intelligence.router)
app.include_router(fragments.router)
app.include_router(training.router)
app.include_router(improve.router)
app.include_router(simulate.router)
app.include_router(teams.router)


@app.get("/health", status_code=200)
def health_check():
    from app.db.adapters import get_adapter_health
    try:
        data = get_adapter_health()
        return {"status": "ok", **data}
    except Exception as exc:
        return {"status": "ok", "error": str(exc)}


@app.get("/api/health", status_code=200)
def api_health_check():
    from app.db.adapters import get_adapter_health
    try:
        data = get_adapter_health()
        return {"status": "ok", **data}
    except Exception as exc:
        return {"status": "ok", "error": str(exc)}

