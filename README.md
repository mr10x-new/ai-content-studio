# AI Content Studio — منصة إنتاج المحتوى بالذكاء الاصطناعي

> Fully local, zero-cost automated YouTube video production platform with Arabic voice cloning.  
> منصة إنتاج فيديو يوتيوب آلية بالكامل، محلية، بدون تكلفة شهرية.

---

## ما هذا؟ / What is this?

AI Content Studio is a self-hosted platform that generates full Arabic YouTube videos:

- **Script** — Generated locally by Ollama (llama3.1:8b) in Saudi dialect
- **Voice** — Cloned from a reference audio sample using Coqui TTS XTTS v2
- **Video** — Assembled by ffmpeg with RTX GPU acceleration (h264_nvenc)
- **Formats** — Main video (1920×1080, 8–12 min) + 5 Shorts (1080×1920) + 1 teaser
- **Upload** — Always uploaded as **private** on YouTube. You manually publish.

**Monthly cost: 0 SAR** — Everything runs locally on your machine.

---

## Requirements

| Component | Minimum |
|-----------|---------|
| OS | Ubuntu 24.04 LTS (or Windows 11 with WSL2) |
| GPU | NVIDIA RTX (5060 or better recommended) |
| RAM | 16 GB |
| Disk | 50 GB free |
| Docker | Docker Engine 24+ or Docker Desktop 4.25+ |
| NVIDIA Driver | 525+ (for CUDA 12.4) |

---

## Quick Start (Ubuntu / Linux)

### 1. Install Docker + NVIDIA Container Toolkit

```bash
# Docker Engine
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER && newgrp docker

# NVIDIA Container Toolkit
curl -fsSL https://nvidia.github.io/libnvidia-container/gpgkey | sudo gpg --dearmor -o /usr/share/keyrings/nvidia-container-toolkit-keyring.gpg
curl -s -L https://nvidia.github.io/libnvidia-container/stable/deb/nvidia-container-toolkit.list | \
  sed 's#deb https://#deb [signed-by=/usr/share/keyrings/nvidia-container-toolkit-keyring.gpg] https://#g' | \
  sudo tee /etc/apt/sources.list.d/nvidia-container-toolkit.list
sudo apt update && sudo apt install -y nvidia-container-toolkit
sudo nvidia-ctk runtime configure --runtime=docker
sudo systemctl restart docker
```

Verify GPU passthrough:
```bash
docker run --rm --gpus all nvidia/cuda:12.4.1-cudnn-runtime-ubuntu22.04 nvidia-smi
```

### 2. Clone and configure

```bash
git clone <your-repo-url> ai-content-studio
cd ai-content-studio

# Copy environment template
cp .env.example .env
# Edit .env — add your Google OAuth2 credentials (see below)
nano .env
```

### 3. Build and start

```bash
docker compose build
docker compose up -d
```

### 4. Download the AI model

```bash
# ~4.7 GB — only needed once
docker compose exec ollama ollama pull llama3.1:8b
```

### 5. Open the dashboard

- **Backend API**: http://localhost:8000
- **API Docs**: http://localhost:8000/docs

---

## Quick Start (Windows)

Run the automated setup script as Administrator:

```powershell
# In PowerShell (Run as Administrator)
.\scripts\install-windows.ps1

# To also pull the Ollama model automatically:
.\scripts\install-windows.ps1 -PullOllamaModel
```

The script checks for WSL2, Docker Desktop, NVIDIA GPU, creates `.env`, builds images, and starts all services.

---

## Google OAuth2 Setup (YouTube)

You need a Google Cloud project to upload videos to YouTube.

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project → Enable **YouTube Data API v3**
3. Create **OAuth 2.0 Client ID** (Application type: Web application)
4. Add redirect URI: `http://localhost:8000/api/youtube/auth/callback`
5. Copy **Client ID** and **Client Secret** into your `.env`:

```bash
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
```

---

## First Run Guide

### Step 1: Connect a YouTube Channel

```
GET http://localhost:8000/api/youtube/auth/url?channel_id=YOUR_CHANNEL_ID
```

Open the returned URL in your browser → Authorize → Done.

### Step 2: Upload Voice Reference (with owner permission)

```bash
# Upload a WAV file for voice cloning
curl -X POST http://localhost:8000/api/voice/clone \
  -F "audio=@/path/to/voice_sample.wav" \
  -F "name=my_voice" \
  -F "permission_confirmed=true"
```

> ⚠️ Only upload audio you have explicit permission to clone.  
> صوت صاحب الصوت يجب أن يوافق صراحةً قبل الرفع.

### Step 3: Create a Video Job

```bash
curl -X POST http://localhost:8000/api/jobs/ \
  -H "Content-Type: application/json" \
  -d '{
    "channel_id": "YOUR_CHANNEL_ID",
    "topic": "أفضل 10 نصائح للإنتاجية في العمل",
    "voice_id": "my_voice",
    "target_duration_minutes": 10
  }'
```

The job runs in the background. Check status:

```bash
curl http://localhost:8000/api/jobs/{job_id}
```

### Step 4: Review and Publish

Videos are uploaded to YouTube as **private** automatically.  
When you're ready to publish:

```bash
curl -X POST http://localhost:8000/api/youtube/publish/{job_id}
```

---

## Architecture

```
┌─────────────────────────────────────────────────┐
│                  Your Machine                    │
│                                                  │
│  ┌──────────┐  ┌──────────┐  ┌───────────────┐  │
│  │  FastAPI │  │  Celery  │  │    Ollama     │  │
│  │  :8000   │  │  Worker  │  │  llama3.1:8b  │  │
│  │ (no GPU) │  │  (GPU ✓) │  │   (GPU ✓)    │  │
│  └────┬─────┘  └────┬─────┘  └───────────────┘  │
│       │             │                            │
│  ┌────▼─────────────▼─────┐  ┌───────────────┐  │
│  │         Redis           │  │  Coqui TTS    │  │
│  │   (Celery broker/cache) │  │   XTTS v2     │  │
│  └─────────────────────────┘  └───────────────┘  │
│                                                  │
│  ┌─────────────────────────────────────────────┐  │
│  │    /app/data/   (SQLite + media files)      │  │
│  │    voices/ scripts/ videos/ shorts/ teasers/│  │
│  └─────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────┘
              │ YouTube Data API v3
              ▼
         YouTube (Private uploads only)
```

**Pipeline per job:**
1. **Script** — Ollama generates structured JSON (hook, sections, outro) in Saudi dialect
2. **Voice** — Coqui TTS XTTS v2 synthesizes each section with cloned voice
3. **Video** — ffmpeg assembles audio + background + subtitles → main video
4. **Shorts** — 5 × vertical clips extracted from best moments
5. **Teaser** — 60-second highlight reel
6. **Upload** — All files uploaded to YouTube as private
7. **Notify** — Job status updated; you review and publish when ready

---

## Docker Services

| Service | Purpose | GPU | Port |
|---------|---------|-----|------|
| `redis` | Celery broker & cache | ✗ | 6379 |
| `ollama` | Local LLM (llama3.1:8b) | ✓ | 11434 |
| `api` | FastAPI backend | ✗ | 8000 |
| `worker` | Celery GPU worker (TTS + ffmpeg) | ✓ | — |
| `flower` | Task monitor (dev only) | ✗ | 5555 |

Start Flower (dev mode):
```bash
docker compose --profile dev up -d
# Then open http://localhost:5555
```

---

## Common Commands

```bash
# Start all services
docker compose up -d

# Stop all services
docker compose down

# View logs
docker compose logs -f api
docker compose logs -f worker

# Restart a single service
docker compose restart worker

# Check GPU usage
docker compose exec worker nvidia-smi

# Access SQLite database
docker compose exec api sqlite3 /app/data/ai_content_studio.db

# Run a one-off command
docker compose run --rm api python -m app.some_script

# Update images after code change
docker compose build && docker compose up -d
```

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GOOGLE_CLIENT_ID` | ✓ | Google OAuth2 client ID |
| `GOOGLE_CLIENT_SECRET` | ✓ | Google OAuth2 client secret |
| `GOOGLE_REDIRECT_URI` | ✓ | OAuth2 callback URL |
| `SECRET_KEY` | ✓ | 32-char random string for token signing |
| `ALLOWED_ORIGINS` | ✓ | CORS origins (comma-separated) |
| `OLLAMA_MODEL` | ✗ | LLM model name (default: llama3.1:8b) |
| `DATABASE_URL` | ✗ | SQLite path (default: /app/data/...) |
| `DATA_DIR` | ✗ | Media files root (default: /app/data) |

Generate a secure SECRET_KEY:
```bash
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

---

## Security & Privacy Rules

- ❌ **No paid APIs** are used or required. Everything runs locally.
- ❌ **No Claude subscription** needed to generate videos after setup.
- 🔒 **Videos are ALWAYS uploaded as private.** You must manually publish.
- 🔒 **Voice cloning requires explicit permission** from the voice owner.
- 🔒 **No automatic publishing.** The publish endpoint requires manual action.

---

## Troubleshooting

**GPU not detected in worker:**
```bash
# Check NVIDIA runtime is configured
docker info | grep -i runtime
# Should show: nvidia

# Test GPU access
docker compose exec worker nvidia-smi
```

**Ollama model not responding:**
```bash
docker compose logs ollama
# If model not downloaded:
docker compose exec ollama ollama pull llama3.1:8b
```

**API won't start:**
```bash
docker compose logs api
# Common: missing .env variables — check GOOGLE_CLIENT_ID etc.
```

**ffmpeg falls back to CPU:**
```bash
docker compose logs worker | grep nvenc
# If h264_nvenc fails, it auto-falls back to libx264 (CPU, slower but works)
```

**Reset everything (data preserved):**
```bash
docker compose down
docker compose up -d
```

**Full reset (WARNING: deletes all data):**
```bash
docker compose down -v
docker volume rm $(docker volume ls -q | grep studio)
docker compose up -d
```

---

## Project Structure

```
ai-content-studio/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── channels.py    # Channel CRUD
│   │   │   ├── jobs.py        # Job creation & status
│   │   │   ├── voice.py       # Voice cloning API
│   │   │   └── youtube.py     # OAuth2 + publish
│   │   ├── models/
│   │   │   └── schemas.py     # Pydantic v2 models
│   │   ├── tasks/
│   │   │   ├── script_tasks.py  # Ollama LLM integration
│   │   │   └── video_tasks.py   # Celery pipeline
│   │   └── main.py            # FastAPI app + DB init
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/                  # Next.js 14 (deployed on Railway)
├── scripts/
│   └── install-windows.ps1   # Windows setup script
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## License

Private project. All rights reserved.

---

*Built with: FastAPI · Celery · Redis · Ollama · Coqui TTS XTTS v2 · ffmpeg · Next.js · Railway*
