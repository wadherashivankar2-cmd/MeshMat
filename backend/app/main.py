import asyncio
from collections import OrderedDict
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import hashlib
import json
import logging
import os
import re
import threading
import time
from typing import Any, Dict, Optional, Tuple
import uuid
import weakref

import httpx
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from app.db.adapters import get_db_mode
from app.relate_client import get_relate_client
from app.routes import auth, fragments, improve, intelligence, simulate, squad, struggles, teams, training

logger = logging.getLogger("meshmat")
if not logger.handlers:
    _stream_handler = logging.StreamHandler()
    _stream_handler.setFormatter(logging.Formatter("%(message)s"))
    logger.addHandler(_stream_handler)
if logger.level == logging.NOTSET:
    logger.setLevel(logging.INFO)

READYZ_DB_TIMEOUT_SECONDS = float(os.getenv("READYZ_DB_TIMEOUT_SECONDS", "2.0"))


class TTLCache:
    """Thread-safe bounded in-memory TTL cache for idempotent graph and drill reads."""

    def __init__(self, maxsize: int = 256, ttl: int = 60):
        self.maxsize = maxsize
        self.ttl = ttl
        self._store: "OrderedDict[str, Tuple[float, Any]]" = OrderedDict()
        self._lock = threading.Lock()

    def get(self, key: str) -> Optional[Any]:
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            expires_at, value = entry
            if now >= expires_at:
                del self._store[key]
                return None
            self._store.move_to_end(key)
            return value

    def set(self, key: str, value: Any) -> None:
        now = time.monotonic()
        expires_at = now + self.ttl
        with self._lock:
            if key in self._store:
                del self._store[key]
            elif len(self._store) >= self.maxsize:
                # Evict expired entries first, otherwise oldest LRU entry
                expired_keys = [k for k, (exp, _) in self._store.items() if now >= exp]
                for ek in expired_keys:
                    del self._store[ek]
                while len(self._store) >= self.maxsize:
                    self._store.popitem(last=False)
            self._store[key] = (expires_at, value)

    def clear(self) -> None:
        with self._lock:
            self._store.clear()

    def __len__(self) -> int:
        now = time.monotonic()
        with self._lock:
            expired_keys = [k for k, (exp, _) in self._store.items() if now >= exp]
            for ek in expired_keys:
                del self._store[ek]
            return len(self._store)


RELATE_SEMAPHORE = asyncio.Semaphore(8)
_LOOP_SEMAPHORES: "weakref.WeakKeyDictionary[asyncio.AbstractEventLoop, asyncio.Semaphore]" = weakref.WeakKeyDictionary()
GRAPH_TTL_CACHE = TTLCache(maxsize=256, ttl=60)

_CACHEABLE_GET_PREFIXES = (
    "/api/intelligence/patterns",
    "/api/training/drills",
    "/api/training/session",
    "/api/struggles/taxonomy",
)

_INVALIDATING_WRITE_PREFIXES = (
    "/api/struggles",
    "/reports",
    "/api/reports",
    "/api/improve/weaknesses",
    "/weaknesses",
    "/api/fragments",
    "/api/squad",
    "/api/players",
)


def _get_relate_semaphore() -> asyncio.Semaphore:
    """Return an asyncio.Semaphore(8) bound safely to the active running event loop."""
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return RELATE_SEMAPHORE
    sem = _LOOP_SEMAPHORES.get(loop)
    if sem is None:
        sem = asyncio.Semaphore(8)
        _LOOP_SEMAPHORES[loop] = sem
    return sem


def _build_cache_key(request: Request) -> str:
    auth_hdr = request.headers.get("authorization", "")
    cookie_hdr = request.headers.get("cookie", "")
    auth_digest = hashlib.sha256(f"{auth_hdr}|{cookie_hdr}".encode("utf-8")).hexdigest()[:16]
    sorted_query = "&".join(f"{k}={v}" for k, v in sorted(request.query_params.multi_items()))
    return f"{request.method}:{request.url.path}?{sorted_query}:{auth_digest}"


def _should_cache_get(path: str) -> bool:
    if path == "/api/training/sessions":
        return False
    if path.startswith("/api/teams/") and path.endswith("/availability"):
        return True
    return any(path == p or path.startswith(f"{p}/") for p in _CACHEABLE_GET_PREFIXES)


def _should_invalidate_cache(method: str, path: str) -> bool:
    if method not in ("POST", "PUT", "PATCH", "DELETE"):
        return False
    if any(path == p or path.startswith(f"{p}/") for p in _INVALIDATING_WRITE_PREFIXES):
        return True
    if path.startswith("/api/teams/") and (
        "/squad" in path
        or "/players" in path
        or "/reports" in path
        or "/weaknesses" in path
        or "/availability" in path
    ):
        return True
    return False


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Warn if running on Render with ephemeral local SQLite
    render_env = os.getenv("RENDER", "").strip().lower() in ("true", "1", "yes")
    if render_env and get_db_mode() == "local_sqlite":
        logger.warning(
            "RENDER=true detected with db_mode=local_sqlite (ephemeral storage). "
            "Configure TURSO_DATABASE_URL and TURSO_AUTH_TOKEN for persistent shared storage."
        )
    # Startup: Initialize Relate client connection, warm static caches & relational indexes
    GRAPH_TTL_CACHE.clear()
    client = get_relate_client()
    client.connect()
    try:
        from app.ml_trainer import get_ml_trainer
        from app.routes.deps import get_access_service
        from app.tactical_priors import get_regional_profiles

        get_ml_trainer()
        get_access_service()
        get_regional_profiles()
    except Exception:
        pass
    yield
    # Shutdown: Cleanly flush WAL, close Relate connection, and clear cache
    GRAPH_TTL_CACHE.clear()
    client.close()


DEFAULT_CORS_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "https://mesh-mat.vercel.app",
]


def is_production_env() -> bool:
    """Return True when running in production (ENVIRONMENT=production or RENDER=true)."""
    env_name = os.getenv("ENVIRONMENT", "").strip().lower()
    render_flag = os.getenv("RENDER", "").strip().lower()
    return env_name == "production" or render_flag in ("true", "1", "yes")


def get_allowed_cors_origins() -> list[str]:
    """Return explicit allowed CORS origins; never wildcard '*' when credentials are enabled."""
    cors_origins_env = os.getenv("CORS_ORIGINS", "").strip()
    if cors_origins_env and cors_origins_env != "*":
        origins = [
            o.strip().rstrip("/")
            for o in cors_origins_env.split(",")
            if o.strip() and o.strip() != "*"
        ]
        if origins:
            return origins
    origins = list(DEFAULT_CORS_ORIGINS)
    frontend_url = os.getenv("FRONTEND_URL", "").strip().rstrip("/")
    if frontend_url and frontend_url != "*" and frontend_url not in origins:
        origins.append(frontend_url)
    return origins


def _extract_or_generate_request_id(request: Request) -> str:
    raw = request.headers.get("x-request-id", "")
    cleaned = raw.replace("\r", "").replace("\n", "").strip()
    if cleaned:
        return cleaned[:64]
    return uuid.uuid4().hex[:12]


def _sanitize_db_error(exc: Exception) -> str:
    if isinstance(exc, (TimeoutError, asyncio.TimeoutError, httpx.TimeoutException)):
        return "Database health check timed out"
    if isinstance(exc, httpx.HTTPStatusError):
        return f"Database HTTP error ({exc.response.status_code})"
    if isinstance(exc, (httpx.RequestError, ConnectionError, OSError)):
        return "Database connection failed"
    raw = str(exc).replace("\r", " ").replace("\n", " ").strip()
    sanitized = re.sub(
        r"(?:https?|libsql|wss?|postgres(?:ql)?)://\S+|Bearer\s+\S+",
        "[redacted]",
        raw,
        flags=re.IGNORECASE,
    )
    return sanitized[:120] if sanitized else "Database unavailable"


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    prod = is_production_env()
    application = FastAPI(
        title="MeshMat API",
        description="Football Intelligence Graph API",
        version="0.1.0",
        lifespan=lifespan,
        docs_url=None if prod else "/docs",
        redoc_url=None if prod else "/redoc",
        openapi_url=None if prod else "/openapi.json",
    )

    @application.middleware("http")
    async def relate_concurrency_and_cache_middleware(request: Request, call_next):
        path = request.url.path
        method = request.method.upper()

        # Keep liveness/readiness/health probes unqueued and uncached
        if path in ("/health", "/healthz", "/readyz", "/api/health"):
            return await call_next(request)

        is_cacheable = method == "GET" and _should_cache_get(path)
        cache_key = _build_cache_key(request) if is_cacheable else ""

        if is_cacheable:
            cached = GRAPH_TTL_CACHE.get(cache_key)
            if cached is not None:
                status_code, media_type, body_bytes, cached_cache_control = cached
                hit_headers = {"X-Cache": "HIT"}
                if cached_cache_control:
                    hit_headers["Cache-Control"] = cached_cache_control
                return Response(
                    content=body_bytes,
                    status_code=status_code,
                    media_type=media_type,
                    headers=hit_headers,
                )

        semaphore = _get_relate_semaphore()
        async with semaphore:
            response = await call_next(request)

        if _should_invalidate_cache(method, path) and response.status_code < 400:
            GRAPH_TTL_CACHE.clear()

        if method in ("POST", "PUT", "PATCH", "DELETE") and "cache-control" not in response.headers:
            response.headers["Cache-Control"] = "no-store"

        if is_cacheable and response.status_code == 200:
            chunks = []
            async for chunk in response.body_iterator:
                chunks.append(chunk)
            body_bytes = b"".join(chunks)
            media_type = response.media_type or "application/json"
            cached_cache_control = response.headers.get("cache-control")
            GRAPH_TTL_CACHE.set(cache_key, (response.status_code, media_type, body_bytes, cached_cache_control))
            passthrough_headers = {
                k: v
                for k, v in response.headers.items()
                if k.lower() not in ("content-length", "content-encoding", "x-cache")
            }
            passthrough_headers["X-Cache"] = "MISS"
            return Response(
                content=body_bytes,
                status_code=response.status_code,
                media_type=media_type,
                headers=passthrough_headers,
            )

        return response

    @application.middleware("http")
    async def request_logging_and_id_middleware(request: Request, call_next):
        request_id = _extract_or_generate_request_id(request)
        request.state.request_id = request_id
        start = time.perf_counter()
        status_code = 500

        try:
            response = await call_next(request)
            status_code = response.status_code
            response.headers["X-Request-ID"] = request_id
            return response
        except Exception:
            logger.exception(
                "Unhandled exception request_id=%s method=%s path=%s",
                request_id,
                request.method,
                request.url.path,
            )
            return JSONResponse(
                status_code=500,
                content={"error": "Internal server error", "request_id": request_id},
                headers={"X-Request-ID": request_id},
            )
        finally:
            latency_ms = round((time.perf_counter() - start) * 1000, 2)
            level = "ERROR" if status_code >= 500 else "INFO"
            record = {
                "ts": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
                "level": level,
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status": status_code,
                "latency_ms": latency_ms,
            }
            log_fn = logger.error if status_code >= 500 else logger.info
            log_fn(json.dumps(record, separators=(",", ":")))

    # Added after @application.middleware("http") so GZip and CORS wrap outermost
    application.add_middleware(GZipMiddleware, minimum_size=500)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=get_allowed_cors_origins(),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Session-Token", "X-Request-ID"],
    )

    # Register API routes
    application.include_router(auth.router)
    application.include_router(squad.router)
    application.include_router(squad.team_compat_router)
    application.include_router(struggles.router)
    application.include_router(intelligence.router)
    application.include_router(fragments.router)
    application.include_router(training.router)
    application.include_router(improve.router)
    application.include_router(simulate.router)
    application.include_router(teams.router)

    @application.get("/healthz", status_code=200)
    def liveness_probe(response: Response):
        response.headers["Cache-Control"] = "no-store"
        return {"status": "ok"}

    @application.get("/readyz", status_code=200)
    async def readiness_probe(response: Response):
        from app.db.adapters import get_db_adapter, get_db_mode

        response.headers["Cache-Control"] = "no-store"
        start = time.perf_counter()
        try:
            adapter = get_db_adapter()
            await asyncio.wait_for(
                asyncio.to_thread(adapter.execute, "SELECT 1"),
                timeout=READYZ_DB_TIMEOUT_SECONDS,
            )
            latency_ms = round((time.perf_counter() - start) * 1000, 2)
            return {
                "status": "ready",
                "db": "ok",
                "db_mode": get_db_mode(),
                "db_latency_ms": latency_ms,
            }
        except Exception as exc:
            return JSONResponse(
                status_code=503,
                content={
                    "status": "degraded",
                    "db": "error",
                    "error": _sanitize_db_error(exc),
                },
                headers={"Cache-Control": "no-store"},
            )

    @application.get("/health", status_code=200)
    def health_check(response: Response):
        from app.db.adapters import get_adapter_health
        response.headers["Cache-Control"] = "no-store"
        try:
            data = get_adapter_health()
            return {"status": "ok", **data}
        except Exception as exc:
            return {"status": "ok", "error": str(exc)}

    @application.get("/api/health", status_code=200)
    def api_health_check(response: Response):
        from app.db.adapters import get_adapter_health
        response.headers["Cache-Control"] = "no-store"
        try:
            data = get_adapter_health()
            return {"status": "ok", **data}
        except Exception as exc:
            return {"status": "ok", "error": str(exc)}

    return application


app = create_app()
