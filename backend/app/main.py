from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="MeshMat API",
    description="Football Intelligence Graph API",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    return {"status": "ok", "app": "MeshMat API", "version": "0.1.0"}


@app.get("/api/health")
def api_health_check():
    return {"status": "ok", "app": "MeshMat API", "version": "0.1.0"}
