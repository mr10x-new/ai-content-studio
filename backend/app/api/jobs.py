"""
Jobs API — create/list/get/cancel/retry video generation jobs.
Videos are ALWAYS uploaded as private — user must manually publish.
"""

import json
import uuid
from datetime import datetime
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from loguru import logger
from sqlalchemy import create_engine, text
import os

from app.models.schemas import (
    JobCreate,
    JobResponse,
    JobStatus,
    JobStatsResponse,
    JobStep,
)

router = APIRouter()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:////app/data/ai_content_studio.db")
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})

# Where the worker writes generated videos (same volume the api can read).
OUTPUT_DIR = Path(os.getenv("OUTPUT_DIR", "/app/data/outputs"))


def _serve_video(job_id: str, filename: str) -> FileResponse:
    """Stream a generated video file back to the browser (supports seeking)."""
    path = OUTPUT_DIR / f"job_{job_id}" / filename
    if not path.exists():
        raise HTTPException(status_code=404, detail="Video not found")
    return FileResponse(str(path), media_type="video/mp4", filename=filename)


# Lazy Celery import — avoids circular import at startup
def _get_celery():
    from app.tasks.video_tasks import celery_app, generate_video_task
    return celery_app, generate_video_task


# ---------------------------------------------------------------------------
# Row mapper
# ---------------------------------------------------------------------------

def _row_to_job(row, channel_name: Optional[str] = None) -> JobResponse:
    """Convert a SQLAlchemy row-mapping to a JobResponse."""
    shorts_raw = row.get("shorts_paths") or "[]"
    if isinstance(shorts_raw, str):
        try:
            shorts_list = json.loads(shorts_raw)
        except (json.JSONDecodeError, TypeError):
            shorts_list = []
    else:
        shorts_list = shorts_raw

    return JobResponse(
        id=str(row["id"]),
        channel_id=str(row["channel_id"]),
        channel_name=channel_name,
        topic=row["topic"],
        title=row.get("topic"),          # topic doubles as title until script sets it
        status=JobStatus(row["status"]),
        progress=float(row.get("progress") or 0.0),
        current_step=row.get("current_step"),
        steps=[],                        # live step list managed by Celery worker
        celery_task_id=row.get("celery_task_id"),
        main_video_path=row.get("main_video_path"),
        shorts_paths=shorts_list,
        teaser_path=row.get("teaser_path"),
        youtube_video_id=row.get("youtube_video_id"),
        error_message=row.get("error_message"),
        duration=None,                   # populated once video is assembled
        created_at=row["created_at"],
        updated_at=row.get("updated_at"),
    )


def _fetch_job_with_channel(conn, job_id: str) -> Optional[tuple]:
    """Return (job_row, channel_name) or None if not found."""
    row = conn.execute(
        text("""
            SELECT j.*, ch.name AS channel_name
            FROM jobs j
            LEFT JOIN channels ch ON ch.id = j.channel_id
            WHERE j.id = :id
        """),
        {"id": job_id},
    ).mappings().first()
    if row is None:
        return None, None
    return row, row.get("channel_name")


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.get("/stats", response_model=JobStatsResponse)
def get_stats():
    """Aggregate job counts grouped by lifecycle stage."""
    with engine.connect() as conn:
        rows = conn.execute(
            text("SELECT status, COUNT(*) AS cnt FROM jobs GROUP BY status")
        ).mappings().all()

    counts: dict = {r["status"]: r["cnt"] for r in rows}

    processing_statuses = {
        "researching", "scripting", "generating_audio",
        "generating_images", "assembling", "publishing",
    }

    return JobStatsResponse(
        total=sum(counts.values()),
        completed=counts.get("published", 0),
        processing=sum(counts.get(s, 0) for s in processing_statuses),
        queued=counts.get("pending", 0),
        failed=counts.get("failed", 0),
        pending_approval=counts.get("review", 0),
    )


@router.get("/", response_model=List[JobResponse])
def list_jobs(channel_id: Optional[str] = None, limit: int = 50):
    """List jobs (most recent first), optionally filtered by channel."""
    with engine.connect() as conn:
        if channel_id is not None:
            rows = conn.execute(
                text("""
                    SELECT j.*, ch.name AS channel_name
                    FROM jobs j
                    LEFT JOIN channels ch ON ch.id = j.channel_id
                    WHERE j.channel_id = :cid
                    ORDER BY j.created_at DESC
                    LIMIT :lim
                """),
                {"cid": channel_id, "lim": limit},
            ).mappings().all()
        else:
            rows = conn.execute(
                text("""
                    SELECT j.*, ch.name AS channel_name
                    FROM jobs j
                    LEFT JOIN channels ch ON ch.id = j.channel_id
                    ORDER BY j.created_at DESC
                    LIMIT :lim
                """),
                {"lim": limit},
            ).mappings().all()

    return [_row_to_job(r, r.get("channel_name")) for r in rows]


@router.post("/", response_model=JobResponse, status_code=201)
def create_job(payload: JobCreate):
    """
    Queue a new video generation job.
    The resulting video will be uploaded to YouTube as PRIVATE.
    The user must manually publish it in YouTube Studio after review.
    """
    with engine.connect() as conn:
        channel = conn.execute(
            text("SELECT * FROM channels WHERE id = :id"),
            {"id": payload.channel_id},
        ).mappings().first()

    if not channel:
        raise HTTPException(status_code=404, detail="Channel not found")

    # Generate UUID before INSERT — id column is TEXT, not integer autoincrement
    job_id: str = str(uuid.uuid4())
    now = datetime.utcnow().isoformat()

    with engine.connect() as conn:
        conn.execute(
            text("""
                INSERT INTO jobs (
                    id, channel_id, topic, keywords, target_duration_minutes,
                    generate_shorts, generate_teaser, status, progress,
                    current_step, created_at, updated_at
                ) VALUES (
                    :id, :cid, :topic, :keywords, :dur,
                    :shorts, :teaser, 'pending', 0.0,
                    'Queued', :now, :now
                )
            """),
            {
                "id": job_id,
                "cid": payload.channel_id,
                "topic": payload.topic,
                "keywords": json.dumps(payload.keywords or [], ensure_ascii=False),
                "dur": payload.target_duration_minutes,
                "shorts": int(payload.generate_shorts),
                "teaser": int(payload.generate_teaser),
                "now": now,
            },
        )
        conn.commit()

        row, channel_name = _fetch_job_with_channel(conn, job_id)

    # Dispatch Celery task
    try:
        _, generate_video_task = _get_celery()
        generate_video_task.apply_async(
            kwargs={
                "job_id": job_id,
                "channel_id": payload.channel_id,
                "topic": payload.topic,
                "keywords": payload.keywords or [],
                "target_duration_minutes": payload.target_duration_minutes,
                "generate_shorts": payload.generate_shorts,
                "generate_teaser": payload.generate_teaser,
                "voice_model_path": channel.get("voice_sample_path") or channel.get("voice_model_path"),
                "youtube_credentials_exist": bool(channel.get("youtube_credentials")),
            },
            task_id=job_id,
        )
        logger.info(f"Job queued: {job_id} — topic: {payload.topic}")
    except Exception as exc:
        logger.error(f"Failed to dispatch Celery task for job {job_id}: {exc}")
        with engine.connect() as conn:
            conn.execute(
                text("""
                    UPDATE jobs
                    SET status = 'failed',
                        error_message = :err,
                        updated_at = :now
                    WHERE id = :id
                """),
                {"err": f"Celery unavailable: {exc}", "now": now, "id": job_id},
            )
            conn.commit()
            row, channel_name = _fetch_job_with_channel(conn, job_id)

    return _row_to_job(row, channel_name)


@router.get("/{job_id}", response_model=JobResponse)
def get_job(job_id: str):
    """Get current status and progress of a job."""
    with engine.connect() as conn:
        row, channel_name = _fetch_job_with_channel(conn, job_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Job not found")
    return _row_to_job(row, channel_name)


@router.post("/{job_id}/cancel", response_model=JobResponse)
def cancel_job(job_id: str):
    """
    Attempt to cancel a pending or running job.
    Celery tasks in-progress may not stop immediately.
    """
    with engine.connect() as conn:
        row, channel_name = _fetch_job_with_channel(conn, job_id)

    if row is None:
        raise HTTPException(status_code=404, detail="Job not found")

    terminal_statuses = {"published", "failed", "cancelled"}
    if row["status"] in terminal_statuses:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot cancel job with status '{row['status']}'",
        )

    # Revoke Celery task (best-effort)
    try:
        celery_app, _ = _get_celery()
        celery_app.control.revoke(job_id, terminate=True, signal="SIGTERM")
    except Exception as exc:
        logger.warning(f"Could not revoke Celery task {job_id}: {exc}")

    now = datetime.utcnow().isoformat()
    with engine.connect() as conn:
        conn.execute(
            text("""
                UPDATE jobs
                SET status = 'cancelled',
                    current_step = 'Cancelled by user',
                    updated_at = :now
                WHERE id = :id
            """),
            {"now": now, "id": job_id},
        )
        conn.commit()
        row, channel_name = _fetch_job_with_channel(conn, job_id)

    logger.info(f"Job cancelled: {job_id}")
    return _row_to_job(row, channel_name)


@router.post("/{job_id}/retry", response_model=JobResponse)
def retry_job(job_id: str):
    """
    Retry a failed or cancelled job from the beginning.
    Resets status to pending and re-queues the Celery task.
    """
    with engine.connect() as conn:
        row, channel_name = _fetch_job_with_channel(conn, job_id)

    if row is None:
        raise HTTPException(status_code=404, detail="Job not found")

    retryable_statuses = {"failed", "cancelled"}
    if row["status"] not in retryable_statuses:
        raise HTTPException(
            status_code=400,
            detail=f"Can only retry jobs with status 'failed' or 'cancelled', "
                   f"current status is '{row['status']}'",
        )

    # Fetch channel for voice_model_path
    with engine.connect() as conn:
        channel = conn.execute(
            text("SELECT * FROM channels WHERE id = :id"),
            {"id": row["channel_id"]},
        ).mappings().first()

    if not channel:
        raise HTTPException(status_code=404, detail="Channel not found")

    now = datetime.utcnow().isoformat()
    with engine.connect() as conn:
        conn.execute(
            text("""
                UPDATE jobs
                SET status = 'pending',
                    progress = 0.0,
                    current_step = 'Queued (retry)',
                    error_message = NULL,
                    main_video_path = NULL,
                    shorts_paths = NULL,
                    teaser_path = NULL,
                    youtube_video_id = NULL,
                    updated_at = :now
                WHERE id = :id
            """),
            {"now": now, "id": job_id},
        )
        conn.commit()

    # Re-dispatch Celery task
    try:
        _, generate_video_task = _get_celery()
        keywords_raw = row.get("keywords") or "[]"
        keywords = json.loads(keywords_raw) if isinstance(keywords_raw, str) else keywords_raw

        generate_video_task.apply_async(
            kwargs={
                "job_id": job_id,
                "channel_id": str(row["channel_id"]),
                "topic": row["topic"],
                "keywords": keywords,
                "target_duration_minutes": row.get("target_duration_minutes", 10),
                "generate_shorts": bool(row.get("generate_shorts", True)),
                "generate_teaser": bool(row.get("generate_teaser", True)),
                "voice_model_path": channel.get("voice_sample_path") or channel.get("voice_model_path"),
            },
            task_id=job_id,
        )
        logger.info(f"Job re-queued (retry): {job_id}")
    except Exception as exc:
        logger.error(f"Failed to dispatch retry for job {job_id}: {exc}")
        with engine.connect() as conn:
            conn.execute(
                text("""
                    UPDATE jobs
                    SET status = 'failed',
                        error_message = :err,
                        updated_at = :now
                    WHERE id = :id
                """),
                {"err": f"Celery unavailable on retry: {exc}", "now": now, "id": job_id},
            )
            conn.commit()

    with engine.connect() as conn:
        row, channel_name = _fetch_job_with_channel(conn, job_id)

    return _row_to_job(row, channel_name)


@router.delete("/{job_id}", status_code=204)
def delete_job(job_id: str):
    """Delete a job record (does NOT delete output video files)."""
    with engine.connect() as conn:
        result = conn.execute(
            text("DELETE FROM jobs WHERE id = :id"),
            {"id": job_id},
        )
        conn.commit()
        if result.rowcount == 0:
            raise HTTPException(status_code=404, detail="Job not found")
    logger.info(f"Job record deleted: {job_id}")


# ---------------------------------------------------------------------------
# Video streaming — lets the frontend play generated videos inline (review).
# ---------------------------------------------------------------------------

@router.get("/{job_id}/video")
def get_main_video(job_id: str):
    """Stream the main generated video."""
    return _serve_video(job_id, "main_video.mp4")


@router.get("/{job_id}/teaser")
def get_teaser_video(job_id: str):
    """Stream the teaser video."""
    return _serve_video(job_id, "teaser.mp4")


@router.get("/{job_id}/shorts/{index}")
def get_short_video(job_id: str, index: int):
    """Stream a short video by its 1-based index."""
    return _serve_video(job_id, f"short_{index}.mp4")
