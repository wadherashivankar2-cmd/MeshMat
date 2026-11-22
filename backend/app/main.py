from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from app.relate_client import get_relate_client
from app.routes import auth, fragments, intelligence, simulate, squad, struggles, training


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

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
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
app.include_router(simulate.router)


@app.get("/health")
def health_check():
    client = get_relate_client()
    if not client.is_connected:
        client.connect()
    return {
        "status": "ok",
        "app": "MeshMat API",
        "version": "0.1.0",
        "graph_connected": client.is_connected,
    }


@app.get("/api/health")
def api_health_check():
    client = get_relate_client()
    if not client.is_connected:
        client.connect()
    return {
        "status": "ok",
        "app": "MeshMat API",
        "version": "0.1.0",
        "graph_connected": client.is_connected,
    }
