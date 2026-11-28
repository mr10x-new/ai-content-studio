# AI Content Studio — Project Plan

## Vision
منصة إنتاج فيديو يوتيوب مستقلة بالكامل، تعمل محلياً على جهازك بدون أي تكاليف شهرية.

## Hardware
- GPU: RTX 5060 (Blackwell, ~8-16GB VRAM)
- OS: Windows 11 (target) / Linux compatible

## Architecture
```
[Next.js Frontend] ←→ [FastAPI Backend] ←→ [Celery + Redis Queue]
                                ↓
              ┌─────────────────────────────────────┐
              │  Ollama (Qwen2.5)   ComfyUI (SDXL)  │
              │  Coqui XTTS v2      faster-whisper   │
              │  FFmpeg             MoviePy           │
              └─────────────────────────────────────┘
```

## Tech Stack (100% Free/Open Source)
| Component | Tool | License |
|-----------|------|---------|
| LLM | Ollama + Qwen2.5-14B | Apache 2.0 |
| Image Gen | ComfyUI + SDXL | Apache 2.0 |
| Animation | AnimateDiff + Deforum | MIT |
| TTS / Voice | Coqui XTTS v2 | MPL 2.0 |
| Video Assembly | FFmpeg + MoviePy | LGPL + MIT |
| Subtitles | faster-whisper | MIT |
| Search | DuckDuckGo API | Free |
| YouTube API | YouTube Data API v3 | Free (10k units/day) |
| Task Queue | Celery + Redis | MIT |
| Database | SQLite → PostgreSQL | MIT |
| Frontend | Next.js + TypeScript | MIT |
| Backend | FastAPI Python 3.11 | MIT |

## Voice Cloning
- Reference: https://youtu.be/WR3fzphWFuE?si=QIHMVPihy2VLluJg
- Method: Coqui XTTS v2 zero-shot cloning (needs 6-30 seconds clean audio)
- Fallback: OpenVoice v2
- Stored at: voice-samples/saudi-reference/

## Content Types
1. Long videos: 8-12 minutes (educational, tech, stories)
2. YouTube Shorts: 5 independent + 1 teaser per topic
3. Languages: Arabic (Saudi dialect primary)

## Phases
### Phase 0 — Infrastructure (NOW)
- [x] Project structure created
- [ ] Docker + Docker Compose installed
- [ ] Voice sample downloaded + prepared
- [ ] docker-compose.yml with all services

### Phase 1 — MVP
- [ ] FastAPI backend with job queue
- [ ] Next.js frontend dashboard
- [ ] Script generation (Ollama)
- [ ] TTS with Saudi voice (XTTS)
- [ ] Basic video assembly (FFmpeg)
- [ ] One working video end-to-end

### Phase 2 — Full Pipeline
- [ ] Image generation (ComfyUI + SDXL)
- [ ] Animation (AnimateDiff)
- [ ] Character library system
- [ ] Shorts pipeline
- [ ] YouTube upload (manual approval)

### Phase 3 — Advanced
- [ ] Multi-channel management
- [ ] Analytics dashboard
- [ ] A/B thumbnail testing
- [ ] Voice fine-tuning

## Cost Breakdown
| Service | Cost |
|---------|------|
| All AI models | 0 SAR (run locally) |
| YouTube API | 0 SAR (10k units/day free) |
| Hosting | 0 SAR (runs on your machine) |
| **TOTAL** | **0 SAR/month** |

## Rules (NEVER VIOLATE)
1. NEVER publish a video without manual approval
2. NEVER use paid APIs without user consent
3. NEVER delete project files without approval
4. NEVER depend on Claude subscription to run
5. Voice cloning only with voice owner permission
