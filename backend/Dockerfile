# syntax=docker/dockerfile:1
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
    # Arabic-capable font for ffmpeg drawtext title overlays
    fonts-noto-core \
    fontconfig \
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

# openai-whisper==20240930 and TTS==0.22.0 run a setup.py that imports
# pkg_resources at build time. pip's isolated build env kept pulling a
# setuptools without pkg_resources regardless of constraints, so disable build
# isolation and build against the main env, where we install the classic build
# toolchain (setuptools 69.5.1 still ships pkg_resources; Cython + numpy cover
# TTS). A pip cache mount keeps torch (~2GB) and friends across rebuilds.
RUN --mount=type=cache,target=/root/.cache/pip \
    python3 -m pip install --upgrade pip wheel "setuptools==69.5.1" \
      "setuptools_scm<9" Cython "numpy<2"

# TTS (Coqui) pulls in torch — one pip call to share the wheel cache
RUN --mount=type=cache,target=/root/.cache/pip \
    python3 -m pip install --no-build-isolation -r requirements.txt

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
