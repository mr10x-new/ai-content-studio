"""
Channels API — CRUD for YouTube channels.
Each channel has its own voice model, niche, and YouTube credentials.
"""

import json
import uuid
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, HTTPException
from loguru import logger
from sqlalchemy import create_engine, text
import os

from app.models.schemas import ChannelCreate, ChannelResponse

router = APIRouter()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:////app/data/ai_content_studio.db")
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})


def _row_to_channel(row) -> ChannelResponse:
    return ChannelResponse(
        id=row["id"],
        name=row["name"],
        niche=row["niche"],
        language=row["language"],
        youtube_channel_id=row["youtube_channel_id"],
        voice_model_path=row["voice_model_path"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.get("/", response_model=List[ChannelResponse])
def list_channels():
    """Return all channels."""
    with engine.connect() as conn:
        rows = conn.execute(
            text("SELECT * FROM channels ORDER BY created_at DESC")
        ).mappings().all()
    return [_row_to_channel(r) for r in rows]


@router.post("/", response_model=ChannelResponse, status_code=201)
def create_channel(payload: ChannelCreate):
    """Create a new channel."""
    channel_id = str(uuid.uuid4())
    now = datetime.utcnow().isoformat()
    with engine.connect() as conn:
        conn.execute(
            text("""
                INSERT INTO channels
                    (id, name, niche, language, youtube_channel_id, created_at, updated_at)
                VALUES
                    (:id, :name, :niche, :language, :yt_id, :now, :now)
            """),
            {
                "id": channel_id,
                "name": payload.name,
                "niche": payload.niche,
                "language": payload.language,
                "yt_id": payload.youtube_channel_id,
                "now": now,
            },
        )
        conn.commit()
        row = conn.execute(
            text("SELECT * FROM channels WHERE id = :id"), {"id": channel_id}
        ).mappings().one()
    logger.info(f"Channel created: {channel_id} — {payload.name}")
    return _row_to_channel(row)


@router.get("/{channel_id}", response_model=ChannelResponse)
def get_channel(channel_id: str):
    """Get a single channel by ID."""
    with engine.connect() as conn:
        row = conn.execute(
            text("SELECT * FROM channels WHERE id = :id"), {"id": channel_id}
        ).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Channel not found")
    return _row_to_channel(row)


@router.patch("/{channel_id}", response_model=ChannelResponse)
def update_channel(channel_id: str, payload: dict):
    """Patch allowed channel fields (name, niche, youtube_channel_id)."""
    allowed = {"name", "niche", "youtube_channel_id", "language"}
    updates = {k: v for k, v in payload.items() if k in allowed}
    if not updates:
        raise HTTPException(status_code=400, detail="No valid fields to update")

    updates["updated_at"] = datetime.utcnow().isoformat()
    set_clause = ", ".join(f"{k} = :{k}" for k in updates)
    updates["channel_id"] = channel_id

    with engine.connect() as conn:
        result = conn.execute(
            text(f"UPDATE channels SET {set_clause} WHERE id = :channel_id"),
            updates,
        )
        conn.commit()
        if result.rowcount == 0:
            raise HTTPException(status_code=404, detail="Channel not found")
        row = conn.execute(
            text("SELECT * FROM channels WHERE id = :id"), {"id": channel_id}
        ).mappings().one()
    return _row_to_channel(row)


@router.delete("/{channel_id}", status_code=204)
def delete_channel(channel_id: str):
    """Delete a channel (does NOT delete associated files or jobs)."""
    with engine.connect() as conn:
        result = conn.execute(
            text("DELETE FROM channels WHERE id = :id"), {"id": channel_id}
        )
        conn.commit()
        if result.rowcount == 0:
            raise HTTPException(status_code=404, detail="Channel not found")
    logger.info(f"Channel deleted: {channel_id}")
