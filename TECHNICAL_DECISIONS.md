# Technical Decisions

## LLM: Qwen2.5-14B (not 72B)
**Why 14B instead of 72B:**
- RTX 5060 likely has 8-16GB VRAM
- 72B needs 48GB+ — not feasible without quantization
- 14B Q4 fits in ~8GB VRAM, runs at good speed
- 14B quality is excellent for Arabic script writing
- Can upgrade to 32B if RAM allows (runs CPU-offloaded)

## TTS: Coqui XTTS v2
**Why XTTS over alternatives:**
- Best Arabic support in open-source TTS
- Supports zero-shot voice cloning (6-30 sec sample)
- MPL 2.0 license = commercial use OK
- Fine-tunable with 30-60 min recordings
- MMS (Meta) excluded: CC-BY-NC = no commercial use

## Video Assembly: FFmpeg + MoviePy
**Why not Remotion:**
- Remotion requires commercial license for production use
- FFmpeg: LGPL, completely free for commercial use
- MoviePy: MIT, Python-native, easy to integrate

## Animation: Hybrid Approach
- AnimateDiff: short clips (2-4 seconds)
- Deforum: camera motion on stills
- Ken Burns effect: for static images
- Manim: educational/data visualizations
**Honest limitation:** Quality below RunwayML/Pika. Acceptable for content creation.

## Database: SQLite → PostgreSQL
- Start with SQLite (zero config)
- Migrate to PostgreSQL when needed
- SQLAlchemy ORM abstracts the difference

## Task Queue: Celery + Redis
- Async video generation (takes hours)
- Real-time progress via WebSocket
- Job persistence across restarts

## Character Consistency: IP-Adapter + ControlNet
- IP-Adapter: maintains character face/style across frames
- ControlNet: pose control
- Both run inside ComfyUI
- Character Library: JSON + reference images per character

## YouTube Publishing: Manual Approval Only
- YouTube Data API v3: 10,000 units/day free
- 1 upload = ~1,600 units → max ~6 videos/day
- ALL uploads require human review + click to approve
- Never auto-publish

## Voice Cloning Ethics
- Reference audio: https://youtu.be/WR3fzphWFuE
- Using for internal production only
- Voice cloning for personal platform use
- Not distributing cloned voice as a product
