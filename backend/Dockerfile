# ============================================================
# AI Content Studio — Backend Dockerfile
# Base: nvidia/cuda for RTX 5060 GPU acceleration (h264_nvenc)
# Falls back to libx264 CPU automatically if GPU unavailable
# ============================================================

FROM nvidia/cuda:12.4.1-cudnn-runtime-ubuntu22.04

# Avoid interactive prompts during package install
ENV DEBIAN_FRONTEND=noninteractive
ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1

# ---------------------------------------------------------------------------
# System dependencies
# ---------------------------------------------------------------------------
RUN apt-get update && apt-get install -y --no-install-recommends \
    # Python
    python3.11 \
    python3.11-dev \
    python3-pip \
    python3.11-venv \
    # FFmpeg with NVENC support
    ffmpeg \
    # Audio processing
    libsndfile1 \
    libsndfile1-dev \
    # yt-dlp runtime deps
    wget \
    curl \
    # Build tools (some Python packages need gcc)
    build-essential \
    pkg-config \
    # SQLite
    libsqlite3-dev \
    # Espeak for TTS fallback
    espeak-ng \
    espeak-ng-data \
    # Clean up
    && rm -rf /var/lib/apt/lists/*

# Make python3.11 the default
RUN update-alternatives --install /usr/bin/python3 python3 /usr/bin/python3.11 1 \
    && update-alternatives --install /usr/bin/python python /usr/bin/python3.11 1

# Upgrade pip
RUN python3 -m pip install --no-cache-dir --upgrade pip setuptools wheel

# ---------------------------------------------------------------------------
# Install yt-dlp (kept separate to update independently)
# ---------------------------------------------------------------------------
RUN curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp \
    -o /usr/local/bin/yt-dlp \
    && chmod a+rx /usr/local/bin/yt-dlp

# ---------------------------------------------------------------------------
# Install Python dependencies
# ---------------------------------------------------------------------------
WORKDIR /app

COPY requirements.txt .

# openai-whisper==20240930 imports pkg_resources, which setuptools>=81 removed.
# Pin setuptools<81 and pass it to the isolated build env via PIP_CONSTRAINT so
# the wheel build for whisper/TTS can still import pkg_resources.
# TTS (Coqui) pulls in torch — do it in one pip call to share the wheel cache
RUN echo "setuptools<81" > /tmp/pip-constraints.txt
RUN python3 -m pip install --no-cache-dir --upgrade pip wheel "setuptools<81" \
    && PIP_CONSTRAINT=/tmp/pip-constraints.txt \
       python3 -m pip install --no-cache-dir -r requirements.txt

# ---------------------------------------------------------------------------
# Application code
# ---------------------------------------------------------------------------
COPY . .

# ---------------------------------------------------------------------------
# Runtime directories
# ---------------------------------------------------------------------------
RUN mkdir -p \
    /app/data/voices \
    /app/data/videos \
    /app/data/shorts \
    /app/data/teasers \
    /app/data/scripts \
    /app/data/temp

# ---------------------------------------------------------------------------
# Health check (FastAPI /health endpoint)
# ---------------------------------------------------------------------------
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:8000/health || exit 1

# ---------------------------------------------------------------------------
# Default command — overridden per service in docker-compose.yml
# ---------------------------------------------------------------------------
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
