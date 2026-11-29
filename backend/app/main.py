"""
AI Content Studio — FastAPI Main Application
Local-only, zero-cost, Saudi Arabic voice cloning video production platform.
"""

from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from loguru import logger
import sqlalchemy as sa
from sqlalchemy import create_engine, text

# ---------------------------------------------------------------------------
# Database setup (SQLite — local, zero-cost)
# ---------------------------------------------------------------------------

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:////app/data/ai_content_studio.db")
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})

CREATE_TABLES_SQL = """
CREATE TABLE IF NOT EXISTS channels (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    niche           TEXT,
    language        TEXT DEFAULT 'ar',
    youtube_channel_id TEXT,
    youtube_credentials TEXT,
    voice_model_path TEXT,
    voice_sample_path TEXT,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS jobs (
    id              TEXT PRIMARY KEY,
    channel_id      TEXT NOT NULL,
    topic           TEXT NOT NULL,
    keywords        TEXT DEFAULT '[]',
    target_duration_minutes INTEGER DEFAULT 10,
    generate_shorts  INTEGER DEFAULT 1,
    generate_teaser  INTEGER DEFAULT 1,
    status          TEXT DEFAULT 'pending',
    progress        REAL DEFAULT 0.0,
    current_step    TEXT DEFAULT 'Queued',
    main_video_path TEXT,
    shorts_paths    TEXT DEFAULT '[]',
    teaser_path     TEXT,
    youtube_video_id TEXT,
    error_message   TEXT,
    script_data     TEXT,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (channel_id) REFERENCES channels(id)
);

CREATE TABLE IF NOT EXISTS voice_models (
    id              TEXT PRIMARY KEY,
    channel_id      TEXT NOT NULL UNIQUE,
    source_url      TEXT,
    reference_audio_path TEXT,
    model_path      TEXT,
    status          TEXT DEFAULT 'pending',
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (channel_id) REFERENCES channels(id)
);
"""


# Idempotent column additions for databases created by an older schema.
# CREATE TABLE IF NOT EXISTS won't alter an existing table, so add any newly
# expected columns here; each ALTER is ignored if the column already exists.
MIGRATIONS_SQL = [
    "ALTER TABLE channels ADD COLUMN voice_sample_path TEXT",
]


def init_db() -> None:
    """Create all tables if they don't exist, then apply column migrations."""
    with engine.connect() as conn:
        for statement in CREATE_TABLES_SQL.strip().split(";"):
            stmt = statement.strip()
            if stmt:
                conn.execute(text(stmt))
        conn.commit()
        for stmt in MIGRATIONS_SQL:
            try:
                conn.execute(text(stmt))
                conn.commit()
            except Exception:
                conn.rollback()  # column already exists — safe to skip
    logger.info("Database initialized (SQLite)")


# ---------------------------------------------------------------------------
# App lifespan
# ---------------------------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting AI Content Studio backend…")
    init_db()
    yield
    logger.info("Shutting down AI Content Studio backend…")


# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------

app = FastAPI(
    title="AI Content Studio",
    description="Local zero-cost automated YouTube video production — Saudi Arabic dialect",
    version="1.0.0",
    lifespan=lifespan,
)

# ---------------------------------------------------------------------------
# CORS — allow frontend (Railway + local dev)
# ---------------------------------------------------------------------------

# Always allow local dev; extend with ALLOWED_ORIGINS (comma-separated) and the
# legacy FRONTEND_URL so the deployed frontend's exact origin can reach the API.
ALLOWED_ORIGINS = ["http://localhost:3000", "http://localhost:3001"]
for _val in (os.getenv("ALLOWED_ORIGINS", ""), os.getenv("FRONTEND_URL", "")):
    ALLOWED_ORIGINS += [o.strip() for o in _val.split(",") if o.strip()]
# de-dup while preserving order
ALLOWED_ORIGINS = list(dict.fromkeys(ALLOWED_ORIGINS))

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    # allow any *.trycloudflare.com / *.up.railway.app origin too, so rotating
    # quick-tunnel and Railway preview URLs keep working without a code change
    allow_origin_regex=r"https://.*\.(trycloudflare\.com|up\.railway\.app)$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------

from app.api import channels, jobs, settings, voice, youtube  # noqa: E402  (after app creation)

app.include_router(channels.router, prefix="/api/channels", tags=["channels"])
app.include_router(jobs.router,     prefix="/api/jobs",     tags=["jobs"])
app.include_router(voice.router,    prefix="/api/voice",    tags=["voice"])
app.include_router(youtube.router,  prefix="/api/youtube",  tags=["youtube"])
app.include_router(settings.router, prefix="/api/settings", tags=["settings"])

# ---------------------------------------------------------------------------
# Health / root
# ---------------------------------------------------------------------------

@app.get("/", include_in_schema=False)
async def root():
    return {"status": "ok", "app": "AI Content Studio", "version": "1.0.0"}


@app.get("/health", tags=["system"])
async def health():
    """Health check — returns DB status and Celery/Redis reachability."""
    db_ok = False
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_ok = True
    except Exception as exc:
        logger.warning(f"DB health check failed: {exc}")

    redis_ok = False
    try:
        import redis as redis_lib
        r = redis_lib.Redis.from_url(
            os.getenv("REDIS_URL", "redis://redis:6379/0"), socket_timeout=2
        )
        r.ping()
        redis_ok = True
    except Exception as exc:
        logger.warning(f"Redis health check failed: {exc}")

    ollama_ok = False
    try:
        import httpx
        resp = httpx.get(
            os.getenv("OLLAMA_URL", "http://ollama:11434") + "/api/tags",
            timeout=3,
        )
        ollama_ok = resp.status_code == 200
    except Exception as exc:
        logger.warning(f"Ollama health check failed: {exc}")

    # TTS (Coqui) runs in-process in the worker; the package being importable
    # is a good lightweight signal that TTS capability is available.
    tts_ok = False
    try:
        import importlib.util
        tts_ok = importlib.util.find_spec("TTS") is not None
    except Exception as exc:
        logger.warning(f"TTS health check failed: {exc}")

    # Celery: any worker answering a ping over the Redis broker
    celery_ok = False
    try:
        from app.celery_app import celery_app
        celery_ok = bool(celery_app.control.inspect(timeout=2).ping())
    except Exception as exc:
        logger.warning(f"Celery health check failed: {exc}")

    services = {
        "ollama": ollama_ok,
        "tts": tts_ok,
        "redis": redis_ok,
        "celery": celery_ok,
    }
    overall = "healthy" if (db_ok and redis_ok and ollama_ok) else "degraded"
    # Always 200 so the frontend can read per-service booleans instead of
    # treating a single degraded service as a total failure.
    return JSONResponse(
        status_code=200,
        content={
            "status": overall,
            "db": db_ok,
            "services": services,
            # flat keys kept for backward compatibility
            **services,
        },
    )
