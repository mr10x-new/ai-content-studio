"""
Voice management API — upload samples, clone voice from URL, list samples, delete.
All DB operations use the shared SQLite at /app/data/ai_content_studio.db.
"""

import os
import logging
import aiofiles
from pathlib import Path
from typing import List

from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from sqlalchemy import text

from app.models.database import get_db_connection
from app.models.schemas import (
    VoiceCloneRequest,
    VoiceCloneResponse,
    VoiceSampleResponse,
)

logger = logging.getLogger(__name__)

# prefix is applied in main.py (include_router prefix="/api/voice"); setting it
# here too would double it to /api/voice/api/voice/...
router = APIRouter(tags=["voice"])

DB_URL = "sqlite:////app/data/ai_content_studio.db"
VOICE_DIR = Path("/app/data/voices")
ALLOWED_AUDIO_EXTENSIONS = {".wav", ".mp3", ".m4a", ".ogg", ".flac"}

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _db_path() -> str:
    """Return the raw SQLite file path (without the sqlite:/// prefix)."""
    return "/app/data/ai_content_studio.db"


def _ensure_voice_models_table(conn) -> None:
    """Create voice_models table if it doesn't exist yet."""
    conn.execute(text("""
        CREATE TABLE IF NOT EXISTS voice_models (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            channel_id  INTEGER NOT NULL UNIQUE,
            model_path  TEXT    NOT NULL,
            duration_seconds REAL,
            created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (channel_id) REFERENCES channels(id)
        )
    """))
    conn.commit()


def _get_channel(conn, channel_id: int) -> dict:
    """Fetch channel row or raise 404."""
    row = conn.execute(
        text("SELECT id, name, voice_sample_path FROM channels WHERE id = :cid"),
        {"cid": channel_id},
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail=f"Channel {channel_id} not found")
    return dict(row._mapping)


# ---------------------------------------------------------------------------
# GET /api/voice/samples  — list all channels with their voice sample status
# ---------------------------------------------------------------------------

@router.get("/samples", response_model=List[VoiceSampleResponse])
async def list_voice_samples():
    """Return voice sample status for every channel."""
    try:
        with get_db_connection() as conn:
            _ensure_voice_models_table(conn)
            rows = conn.execute(text("""
                SELECT
                    c.id            AS channel_id,
                    c.name          AS channel_name,
                    c.voice_sample_path,
                    CASE WHEN vm.id IS NOT NULL THEN 1 ELSE 0 END AS has_voice_model
                FROM channels c
                LEFT JOIN voice_models vm ON vm.channel_id = c.id
                ORDER BY c.id
            """)).fetchall()

        return [
            VoiceSampleResponse(
                channel_id=row.channel_id,
                channel_name=row.channel_name,
                voice_sample_path=row.voice_sample_path,
                has_voice_model=bool(row.has_voice_model),
            )
            for row in rows
        ]
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Error listing voice samples")
        raise HTTPException(status_code=500, detail=str(exc))


# ---------------------------------------------------------------------------
# POST /api/voice/upload  — upload a WAV/MP3 reference file
# ---------------------------------------------------------------------------

@router.post("/upload", response_model=VoiceSampleResponse)
async def upload_voice_sample(
    channel_id: int = Form(...),
    permission_confirmed: str = Form(...),   # "true" string from FormData
    file: UploadFile = File(...),
):
    """Upload an audio file as the reference voice sample for a channel."""
    if permission_confirmed.lower() != "true":
        raise HTTPException(
            status_code=400,
            detail="You must confirm you have permission to use this voice sample.",
        )

    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_AUDIO_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {ALLOWED_AUDIO_EXTENSIONS}",
        )

    try:
        with get_db_connection() as conn:
            _ensure_voice_models_table(conn)
            channel = _get_channel(conn, channel_id)

        # Save file
        dest_dir = VOICE_DIR / str(channel_id)
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest_path = dest_dir / f"reference{ext}"

        async with aiofiles.open(dest_path, "wb") as out_file:
            content = await file.read()
            await out_file.write(content)

        # Update channels table
        with get_db_connection() as conn:
            conn.execute(
                text("UPDATE channels SET voice_sample_path = :path WHERE id = :cid"),
                {"path": str(dest_path), "cid": channel_id},
            )
            conn.commit()

            # Re-read to confirm
            updated = _get_channel(conn, channel_id)
            has_model_row = conn.execute(
                text("SELECT id FROM voice_models WHERE channel_id = :cid"),
                {"cid": channel_id},
            ).fetchone()

        return VoiceSampleResponse(
            channel_id=channel_id,
            channel_name=updated["name"],
            voice_sample_path=updated["voice_sample_path"],
            has_voice_model=has_model_row is not None,
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Error uploading voice sample for channel %s", channel_id)
        raise HTTPException(status_code=500, detail=str(exc))


# ---------------------------------------------------------------------------
# POST /api/voice/clone  — clone voice from a YouTube URL (async Celery task)
# ---------------------------------------------------------------------------

@router.post("/clone", response_model=VoiceCloneResponse)
async def clone_voice(payload: VoiceCloneRequest):
    """
    Download audio from a YouTube URL, extract a 30-second clip,
    and register it as the channel's reference voice.
    Returns immediately — actual download/extract happens asynchronously.
    """
    if not payload.confirm_permission:
        raise HTTPException(
            status_code=400,
            detail="You must confirm you have permission to clone this voice.",
        )

    try:
        with get_db_connection() as conn:
            _ensure_voice_models_table(conn)
            _get_channel(conn, payload.channel_id)   # validate exists

        # Dispatch Celery task (import here to avoid circular imports)
        try:
            from app.tasks.voice_tasks import clone_voice_task
            clone_voice_task.delay(payload.channel_id, payload.audio_url)
            task_queued = True
        except Exception as task_exc:
            logger.warning("Could not queue clone task: %s", task_exc)
            task_queued = False

        return VoiceCloneResponse(
            channel_id=payload.channel_id,
            status="processing" if task_queued else "queued",
            message=(
                "Voice cloning started. The reference audio will be ready shortly."
                if task_queued
                else "Task queued — worker will process when available."
            ),
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Error initiating voice clone for channel %s", payload.channel_id)
        raise HTTPException(status_code=500, detail=str(exc))


# ---------------------------------------------------------------------------
# GET /api/voice/{channel_id}  — get voice sample info for one channel
# ---------------------------------------------------------------------------

@router.get("/{channel_id}", response_model=VoiceSampleResponse)
async def get_voice_sample(channel_id: int):
    """Return voice sample status for a single channel."""
    try:
        with get_db_connection() as conn:
            _ensure_voice_models_table(conn)
            channel = _get_channel(conn, channel_id)
            has_model_row = conn.execute(
                text("SELECT id FROM voice_models WHERE channel_id = :cid"),
                {"cid": channel_id},
            ).fetchone()

        return VoiceSampleResponse(
            channel_id=channel_id,
            channel_name=channel["name"],
            voice_sample_path=channel["voice_sample_path"],
            has_voice_model=has_model_row is not None,
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Error fetching voice sample for channel %s", channel_id)
        raise HTTPException(status_code=500, detail=str(exc))


# ---------------------------------------------------------------------------
# DELETE /api/voice/{channel_id}  — remove voice sample + model for a channel
# ---------------------------------------------------------------------------

@router.delete("/{channel_id}")
async def delete_voice_sample(channel_id: int):
    """Remove the voice sample file and clear the channel's voice data."""
    try:
        with get_db_connection() as conn:
            _ensure_voice_models_table(conn)
            channel = _get_channel(conn, channel_id)

            sample_path = channel.get("voice_sample_path")

            # Delete file from disk
            if sample_path and os.path.exists(sample_path):
                try:
                    os.remove(sample_path)
                except OSError as e:
                    logger.warning("Could not remove voice file %s: %s", sample_path, e)

            # Clear channels.voice_sample_path
            conn.execute(
                text("UPDATE channels SET voice_sample_path = NULL WHERE id = :cid"),
                {"cid": channel_id},
            )

            # Remove voice_models row if present
            conn.execute(
                text("DELETE FROM voice_models WHERE channel_id = :cid"),
                {"cid": channel_id},
            )
            conn.commit()

        return {"status": "deleted", "channel_id": channel_id}
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Error deleting voice sample for channel %s", channel_id)
        raise HTTPException(status_code=500, detail=str(exc))
