"""
System settings API.

Settings are persisted as JSON in ``DATA_DIR/settings.json`` (a Docker volume,
so they survive restarts). Values not yet saved fall back to sensible defaults
derived from environment variables. The frontend reads GET /api/settings/ and
saves changes with PATCH /api/settings/.
"""
import json
import logging
import os
from pathlib import Path
from typing import Any, Dict

from fastapi import APIRouter

logger = logging.getLogger(__name__)

# prefix is applied in main.py (include_router prefix="/api/settings")
router = APIRouter(tags=["settings"])

DATA_DIR = os.getenv("DATA_DIR", "/app/data")
SETTINGS_PATH = Path(DATA_DIR) / "settings.json"


def _defaults() -> Dict[str, Any]:
    return {
        "ollama_url": os.getenv("OLLAMA_URL", "http://ollama:11434"),
        "tts_url": os.getenv("TTS_URL", ""),
        "comfy_url": os.getenv("COMFY_URL", ""),
        "default_model": os.getenv("OLLAMA_MODEL", "llama3.1:8b"),
        "max_concurrent_jobs": 1,
        "storage_path": DATA_DIR,
        "output_path": os.getenv("OUTPUT_DIR", f"{DATA_DIR}/videos"),
        "gpu_acceleration": True,
        "auto_cleanup": False,
        "default_category": "",
        "default_language": "ar",
        "youtube_api_key": "",
        "youtube_client_id": os.getenv("GOOGLE_CLIENT_ID", ""),
        "youtube_client_secret": os.getenv("GOOGLE_CLIENT_SECRET", ""),
        "notify_on_ready": True,
        "webhook_url": "",
    }


def _load() -> Dict[str, Any]:
    data = _defaults()
    try:
        if SETTINGS_PATH.exists():
            stored = json.loads(SETTINGS_PATH.read_text(encoding="utf-8"))
            if isinstance(stored, dict):
                data.update(stored)
    except Exception as exc:  # noqa: BLE001
        logger.warning(f"Failed to read settings file: {exc}")
    return data


def _save(data: Dict[str, Any]) -> None:
    SETTINGS_PATH.parent.mkdir(parents=True, exist_ok=True)
    SETTINGS_PATH.write_text(
        json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8"
    )


@router.get("/")
async def get_settings() -> Dict[str, Any]:
    """Return the current system settings (defaults merged with saved values)."""
    return _load()


@router.patch("/")
async def update_settings(patch: Dict[str, Any]) -> Dict[str, Any]:
    """Merge the provided keys into the saved settings and return the result."""
    allowed = set(_defaults().keys())
    data = _load()
    for key, value in (patch or {}).items():
        if key in allowed:
            data[key] = value
    _save(data)
    return data
