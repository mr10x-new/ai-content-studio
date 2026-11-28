"""
YouTube API Endpoints
=====================
Handles OAuth2 credentials and manual video publishing flow.

SECURITY:
- Videos are ALWAYS uploaded as PRIVATE by the Celery task.
- Publishing (making public) requires explicit user action via POST /api/youtube/publish/{job_id}.
- OAuth credentials are stored encrypted in the DB (base64 of JSON for now;
  rotate to proper secret manager in production).
"""

import base64
import json
import os
import uuid
from datetime import datetime

from fastapi import APIRouter, HTTPException
from loguru import logger
from sqlalchemy import create_engine, text

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./ai_content_studio.db")
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})

router = APIRouter()

GOOGLE_CLIENT_ID     = os.getenv("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "")
SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube",
]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _encode_credentials(creds_dict: dict) -> str:
    return base64.b64encode(json.dumps(creds_dict).encode()).decode()


def _decode_credentials(raw: str) -> dict:
    return json.loads(base64.b64decode(raw.encode()).decode())


def _build_youtube_client(credentials_raw: str):
    """Build authenticated YouTube Data API v3 client."""
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build

    creds_dict = _decode_credentials(credentials_raw)
    creds = Credentials(
        token=creds_dict.get("token"),
        refresh_token=creds_dict.get("refresh_token"),
        token_uri="https://oauth2.googleapis.com/token",
        client_id=creds_dict.get("client_id", GOOGLE_CLIENT_ID),
        client_secret=creds_dict.get("client_secret", GOOGLE_CLIENT_SECRET),
        scopes=SCOPES,
    )
    return build("youtube", "v3", credentials=creds)


# ---------------------------------------------------------------------------
# OAuth2 flow
# ---------------------------------------------------------------------------

@router.get("/auth/url")
def get_auth_url(channel_id: str):
    """
    Generate a Google OAuth2 authorization URL for a channel.
    The user opens this URL in their browser to grant YouTube access.
    """
    if not GOOGLE_CLIENT_ID or not GOOGLE_CLIENT_SECRET:
        raise HTTPException(
            status_code=503,
            detail=(
                "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables are not set. "
                "Add them to your .env file — see README for setup instructions."
            ),
        )

    # Verify channel exists
    with engine.connect() as conn:
        channel = conn.execute(
            text("SELECT id FROM channels WHERE id = :id"),
            {"id": channel_id},
        ).mappings().first()
    if not channel:
        raise HTTPException(status_code=404, detail="Channel not found")

    from google_auth_oauthlib.flow import Flow

    redirect_uri = os.getenv(
        "GOOGLE_OAUTH_REDIRECT_URI",
        "http://localhost:8000/api/youtube/auth/callback",
    )
    flow = Flow.from_client_config(
        {
            "web": {
                "client_id": GOOGLE_CLIENT_ID,
                "client_secret": GOOGLE_CLIENT_SECRET,
                "redirect_uris": [redirect_uri],
                "auth_uri": "https://accounts.google.com/o/oauth2/auth",
                "token_uri": "https://oauth2.googleapis.com/token",
            }
        },
        scopes=SCOPES,
        redirect_uri=redirect_uri,
    )
    # Store channel_id in state so callback knows which channel to update
    authorization_url, state = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        state=channel_id,
        prompt="consent",
    )
    return {"authorization_url": authorization_url, "state": state}


@router.get("/auth/callback")
def oauth_callback(code: str, state: str):
    """
    Google redirects here after user grants permission.
    Exchanges the code for tokens and stores them for the channel.
    state = channel_id
    """
    if not GOOGLE_CLIENT_ID or not GOOGLE_CLIENT_SECRET:
        raise HTTPException(status_code=503, detail="OAuth not configured")

    channel_id = state  # we stored channel_id in state
    redirect_uri = os.getenv(
        "GOOGLE_OAUTH_REDIRECT_URI",
        "http://localhost:8000/api/youtube/auth/callback",
    )

    from google_auth_oauthlib.flow import Flow

    flow = Flow.from_client_config(
        {
            "web": {
                "client_id": GOOGLE_CLIENT_ID,
                "client_secret": GOOGLE_CLIENT_SECRET,
                "redirect_uris": [redirect_uri],
                "auth_uri": "https://accounts.google.com/o/oauth2/auth",
                "token_uri": "https://oauth2.googleapis.com/token",
            }
        },
        scopes=SCOPES,
        redirect_uri=redirect_uri,
        state=channel_id,
    )
    flow.fetch_token(code=code)
    creds = flow.credentials

    creds_dict = {
        "token":          creds.token,
        "refresh_token":  creds.refresh_token,
        "client_id":      GOOGLE_CLIENT_ID,
        "client_secret":  GOOGLE_CLIENT_SECRET,
        "scopes":         list(creds.scopes or SCOPES),
    }
    encoded = _encode_credentials(creds_dict)

    with engine.connect() as conn:
        conn.execute(
            text(
                "UPDATE channels SET youtube_credentials = :creds, updated_at = :now "
                "WHERE id = :cid"
            ),
            {"creds": encoded, "cid": channel_id, "now": datetime.utcnow().isoformat()},
        )
        conn.commit()

    logger.info(f"YouTube credentials saved for channel: {channel_id}")
    return {
        "message": "YouTube connected successfully. You can close this tab.",
        "channel_id": channel_id,
    }


@router.get("/status/{channel_id}")
def youtube_status(channel_id: str):
    """Check if a channel has connected YouTube credentials."""
    with engine.connect() as conn:
        row = conn.execute(
            text("SELECT youtube_credentials, youtube_channel_id FROM channels WHERE id = :id"),
            {"id": channel_id},
        ).mappings().first()

    if not row:
        raise HTTPException(status_code=404, detail="Channel not found")

    return {
        "channel_id": channel_id,
        "has_credentials": bool(row["youtube_credentials"]),
        "youtube_channel_id": row["youtube_channel_id"],
    }


@router.delete("/auth/{channel_id}", status_code=204)
def disconnect_youtube(channel_id: str):
    """Remove YouTube credentials from a channel."""
    with engine.connect() as conn:
        result = conn.execute(
            text(
                "UPDATE channels SET youtube_credentials = NULL, youtube_channel_id = NULL, "
                "updated_at = :now WHERE id = :id"
            ),
            {"id": channel_id, "now": datetime.utcnow().isoformat()},
        )
        conn.commit()
        if result.rowcount == 0:
            raise HTTPException(status_code=404, detail="Channel not found")

    logger.info(f"YouTube credentials removed for channel: {channel_id}")


# ---------------------------------------------------------------------------
# Manual publishing (NEVER automatic)
# ---------------------------------------------------------------------------

@router.post("/publish/{job_id}")
def publish_video(job_id: str):
    """
    Make a completed private video public on YouTube.

    THIS IS THE ONLY WAY A VIDEO BECOMES PUBLIC.
    The user must call this endpoint explicitly after reviewing the video.
    The Celery task ALWAYS uploads as PRIVATE — this endpoint changes privacy.
    """
    # Get job
    with engine.connect() as conn:
        job = conn.execute(
            text("SELECT * FROM jobs WHERE id = :id"),
            {"id": job_id},
        ).mappings().first()

    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    if not job["youtube_video_id"]:
        raise HTTPException(
            status_code=400,
            detail="Video has not been uploaded to YouTube yet. Wait for the job to complete.",
        )

    # Get channel credentials
    with engine.connect() as conn:
        channel = conn.execute(
            text("SELECT youtube_credentials FROM channels WHERE id = :id"),
            {"id": job["channel_id"]},
        ).mappings().first()

    if not channel or not channel["youtube_credentials"]:
        raise HTTPException(
            status_code=400,
            detail="Channel does not have YouTube credentials connected.",
        )

    # Update privacy to public
    try:
        youtube = _build_youtube_client(channel["youtube_credentials"])
        youtube.videos().update(
            part="status",
            body={
                "id": job["youtube_video_id"],
                "status": {"privacyStatus": "public"},
            },
        ).execute()
        logger.info(
            f"Video published to public — job: {job_id}, "
            f"youtube_id: {job['youtube_video_id']}"
        )
    except Exception as exc:
        logger.error(f"Failed to publish video {job_id}: {exc}")
        raise HTTPException(
            status_code=502,
            detail=f"YouTube API error: {exc}",
        )

    return {
        "job_id": job_id,
        "youtube_video_id": job["youtube_video_id"],
        "youtube_url": f"https://www.youtube.com/watch?v={job['youtube_video_id']}",
        "status": "public",
        "message": "Video is now public on YouTube.",
    }


@router.get("/video/{job_id}")
def get_video_info(job_id: str):
    """Get YouTube video details for a completed job."""
    with engine.connect() as conn:
        job = conn.execute(
            text("SELECT channel_id, youtube_video_id, status FROM jobs WHERE id = :id"),
            {"id": job_id},
        ).mappings().first()

    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    if not job["youtube_video_id"]:
        return {
            "job_id": job_id,
            "uploaded": False,
            "youtube_video_id": None,
        }

    with engine.connect() as conn:
        channel = conn.execute(
            text("SELECT youtube_credentials FROM channels WHERE id = :id"),
            {"id": job["channel_id"]},
        ).mappings().first()

    if not channel or not channel["youtube_credentials"]:
        return {
            "job_id": job_id,
            "uploaded": True,
            "youtube_video_id": job["youtube_video_id"],
            "youtube_url": f"https://www.youtube.com/watch?v={job['youtube_video_id']}",
            "details": None,
        }

    try:
        youtube = _build_youtube_client(channel["youtube_credentials"])
        response = youtube.videos().list(
            part="snippet,status,statistics",
            id=job["youtube_video_id"],
        ).execute()

        items = response.get("items", [])
        video_info = items[0] if items else None
    except Exception as exc:
        logger.warning(f"Could not fetch YouTube video info: {exc}")
        video_info = None

    return {
        "job_id": job_id,
        "uploaded": True,
        "youtube_video_id": job["youtube_video_id"],
        "youtube_url": f"https://www.youtube.com/watch?v={job['youtube_video_id']}",
        "details": video_info,
    }
