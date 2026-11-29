"""
Database models using SQLAlchemy
"""
from contextlib import contextmanager
from datetime import datetime
from enum import Enum as PyEnum
from sqlalchemy import (
    Column, Integer, String, Text, DateTime, Float, Boolean,
    ForeignKey, Enum, JSON, create_engine
)
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship, sessionmaker
from app.config import settings

Base = declarative_base()

engine = create_engine(
    settings.database_url,
    connect_args={"check_same_thread": False}  # SQLite only
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@contextmanager
def get_db_connection():
    """Yield a raw SQLAlchemy Connection (commit-as-you-go) for endpoints that
    run text() SQL directly rather than through the ORM session."""
    conn = engine.connect()
    try:
        yield conn
    finally:
        conn.close()


def init_db():
    Base.metadata.create_all(bind=engine)


class JobStatus(str, PyEnum):
    PENDING = "pending"
    RESEARCHING = "researching"
    SCRIPTING = "scripting"
    GENERATING_AUDIO = "generating_audio"
    GENERATING_IMAGES = "generating_images"
    ASSEMBLING = "assembling"
    REVIEW = "review"          # Waiting for human approval
    PUBLISHING = "publishing"
    PUBLISHED = "published"
    FAILED = "failed"
    CANCELLED = "cancelled"


class ContentType(str, PyEnum):
    LONG_VIDEO = "long_video"
    SHORT_INDEPENDENT = "short_independent"
    SHORT_TEASER = "short_teaser"


class Channel(Base):
    __tablename__ = "channels"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    youtube_channel_id = Column(String(50), unique=True)
    description = Column(Text)
    niche = Column(String(50))  # tech, education, stories, etc.
    language = Column(String(10), default="ar")
    dialect = Column(String(20), default="saudi")
    voice_sample_path = Column(String(500))
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    jobs = relationship("VideoJob", back_populates="channel")


class VideoJob(Base):
    __tablename__ = "video_jobs"

    id = Column(Integer, primary_key=True, index=True)
    channel_id = Column(Integer, ForeignKey("channels.id"))

    # Content info
    topic = Column(String(500), nullable=False)
    content_type = Column(Enum(ContentType), default=ContentType.LONG_VIDEO)
    language = Column(String(10), default="ar")

    # Status tracking
    status = Column(Enum(JobStatus), default=JobStatus.PENDING)
    progress = Column(Float, default=0.0)  # 0-100
    current_step = Column(String(200))
    error_message = Column(Text)

    # Generated content
    research_data = Column(JSON)
    script = Column(JSON)           # {title, sections: [{heading, content, duration}]}
    script_text = Column(Text)      # Full script as plain text

    # File paths
    audio_path = Column(String(500))
    video_path = Column(String(500))
    main_video_path = Column(String(500))   # Final assembled main video
    shorts_paths = Column(JSON)             # List of short video file paths
    teaser_path = Column(String(500))       # Teaser video path
    thumbnail_path = Column(String(500))
    subtitle_path = Column(String(500))

    # Shorts (for long videos)
    shorts_job_ids = Column(JSON)   # List of job IDs for related shorts
    parent_job_id = Column(Integer, ForeignKey("video_jobs.id"), nullable=True)

    # YouTube
    youtube_video_id = Column(String(50))
    youtube_url = Column(String(200))

    # Timing
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    started_at = Column(DateTime)
    completed_at = Column(DateTime)
    published_at = Column(DateTime)

    # Relationships
    channel = relationship("Channel", back_populates="jobs")
    shorts = relationship("VideoJob", foreign_keys=[parent_job_id])


class Character(Base):
    __tablename__ = "characters"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    description = Column(Text)
    reference_image_path = Column(String(500))
    style_prompt = Column(Text)       # Positive prompt for consistency
    negative_prompt = Column(Text)
    channel_id = Column(Integer, ForeignKey("channels.id"), nullable=True)
    is_global = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
