from pydantic import BaseModel, Field
from typing import Optional, List, Any, Dict
from enum import Enum
from datetime import datetime


class JobStatus(str, Enum):
    PENDING = "pending"
    RESEARCHING = "researching"
    SCRIPTING = "scripting"
    GENERATING_AUDIO = "generating_audio"
    GENERATING_IMAGES = "generating_images"
    ASSEMBLING = "assembling"
    REVIEW = "review"           # Waiting for human approval
    PUBLISHING = "publishing"
    PUBLISHED = "published"
    FAILED = "failed"
    CANCELLED = "cancelled"


class VideoType(str, Enum):
    LONG = "long"           # 8-12 min main video
    SHORT = "short"         # YouTube Short ~60s
    TEASER = "teaser"       # 30-60s teaser


class ChannelCreate(BaseModel):
    name: str
    youtube_channel_id: Optional[str] = None
    voice_model_path: Optional[str] = None  # path to reference voice audio / model
    niche: Optional[str] = None              # e.g. "tech", "finance", "comedy"
    language: str = "ar-SA"                  # Saudi Arabic default


class ChannelResponse(BaseModel):
    id: str                                  # TEXT UUID primary key
    name: str
    youtube_channel_id: Optional[str] = None
    niche: Optional[str] = None
    language: str
    voice_model_path: Optional[str] = None  # matches DB column name
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class JobStep(BaseModel):
    name: str
    status: str  # "pending" | "in_progress" | "completed" | "failed"
    progress: Optional[float] = None


class JobCreate(BaseModel):
    channel_id: str                           # TEXT UUID
    topic: str                               # video topic / title idea
    keywords: Optional[List[str]] = []
    target_duration_minutes: int = Field(default=10, ge=5, le=15)
    generate_shorts: bool = True             # generate 5 Shorts
    generate_teaser: bool = True             # generate 1 teaser
    upload_as_private: bool = True           # always private first


class JobResponse(BaseModel):
    id: str                                  # TEXT UUID
    channel_id: str                          # TEXT UUID
    channel_name: Optional[str] = None
    topic: str
    title: Optional[str] = None             # alias for topic or script title
    status: JobStatus
    progress: float = 0.0                   # 0-100
    current_step: Optional[str] = None
    steps: List[JobStep] = []
    celery_task_id: Optional[str] = None
    main_video_path: Optional[str] = None
    shorts_paths: Optional[List[str]] = []
    teaser_path: Optional[str] = None
    youtube_video_id: Optional[str] = None
    error_message: Optional[str] = None
    duration: Optional[float] = None        # video duration in seconds
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class JobStatsResponse(BaseModel):
    total: int = 0
    completed: int = 0
    processing: int = 0
    queued: int = 0
    failed: int = 0
    pending_approval: int = 0


class VoiceCloneRequest(BaseModel):
    channel_id: str                           # TEXT UUID
    audio_url: str                           # YouTube URL to clone voice from
    confirm_permission: bool                 # must be True — user confirms they have permission


class VoiceCloneResponse(BaseModel):
    channel_id: str                          # TEXT UUID
    model_path: Optional[str] = None
    duration_seconds: Optional[float] = None
    status: str
    message: Optional[str] = None


class VoiceSampleResponse(BaseModel):
    channel_id: str                          # TEXT UUID
    channel_name: str
    voice_model_path: Optional[str] = None  # matches DB column name
    has_voice_model: bool = False


class JobProgressUpdate(BaseModel):
    job_id: str                              # TEXT UUID
    status: JobStatus
    progress: float
    current_step: str
    error_message: Optional[str] = None


class ScriptRequest(BaseModel):
    topic: str
    keywords: List[str] = []
    duration_minutes: int = 10
    language: str = "ar-SA"
    niche: Optional[str] = None


class ScriptResponse(BaseModel):
    title: str
    script: str
    sections: List[dict]
    estimated_duration_minutes: float
    short_scripts: List[str]      # 5 short scripts
    teaser_script: str


class SettingsUpdate(BaseModel):
    ollama_url: Optional[str] = None
    ollama_model: Optional[str] = None
    tts_model: Optional[str] = None
    output_dir: Optional[str] = None
    comfyui_url: Optional[str] = None
    max_concurrent_jobs: Optional[int] = None


class SettingsResponse(BaseModel):
    ollama_url: str
    ollama_model: str
    tts_model: str
    output_dir: str
    comfyui_url: str
    max_concurrent_jobs: int
    database_url: str
    redis_url: str
