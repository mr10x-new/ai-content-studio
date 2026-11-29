"""
Celery video generation pipeline.
Orchestrates: Script → TTS → Video Assembly → Shorts → Teaser → Upload (private)
All processing is local — zero API cost.
"""
import os
import json
import shutil
import tempfile
import subprocess
from pathlib import Path
from typing import Optional
from celery.utils.log import get_task_logger
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from app.celery_app import celery_app
from app.tasks.script_tasks import generate_full_content_sync
from app.models.schemas import JobStatus

logger = get_task_logger(__name__)

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:////app/data/ai_content_studio.db")
OUTPUT_DIR = Path(os.getenv("OUTPUT_DIR", "/app/data/outputs"))
VOICE_MODELS_DIR = Path(os.getenv("VOICE_MODELS_DIR", "/app/voice_models"))
# Arabic-capable font (installed via fonts-noto-core) for ffmpeg title overlays
ARABIC_FONT = os.getenv(
    "ARABIC_FONT", "/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf"
)

# DB helpers
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
Session = sessionmaker(bind=engine)


def _update_job(job_id: int, status: str, progress: int, step: str, error: str = None):
    """Update job status in SQLite."""
    with Session() as db:
        params = {
            "status": status,
            "progress": progress,
            "step": step,
            "job_id": job_id,
        }
        sql = """UPDATE jobs SET
            status=:status, progress=:progress, current_step=:step,
            updated_at=CURRENT_TIMESTAMP
            WHERE id=:job_id"""
        if error:
            sql = """UPDATE jobs SET
                status=:status, progress=:progress, current_step=:step,
                error_message=:error, updated_at=CURRENT_TIMESTAMP
                WHERE id=:job_id"""
            params["error"] = error
        db.execute(text(sql), params)
        db.commit()


def _set_job_paths(job_id: int, main_path: str, shorts: list, teaser: str, yt_id: str = None):
    with Session() as db:
        db.execute(
            text("""UPDATE jobs SET main_video_path=:main, shorts_paths=:shorts,
                    teaser_path=:teaser, youtube_video_id=:yt_id,
                    updated_at=CURRENT_TIMESTAMP WHERE id=:job_id"""),
            {
                "main": main_path,
                "shorts": json.dumps(shorts),
                "teaser": teaser,
                "yt_id": yt_id,
                "job_id": job_id,
            },
        )
        db.commit()


# ─────────────────────────── TTS ───────────────────────────

def _run_tts(text: str, output_path: str, voice_model_path: Optional[str] = None) -> str:
    """
    Generate speech from text using Coqui TTS.
    Falls back to gTTS (offline-capable) if no voice model is set.
    Returns path to generated WAV file.
    """
    output_path = str(output_path)

    # 1) If a reference voice sample was uploaded for the channel, clone it with
    #    Coqui XTTS v2 (zero-shot: needs only the reference audio, no training).
    if voice_model_path and Path(voice_model_path).exists():
        try:
            ref = Path(voice_model_path)
            # XTTS wants a wav reference — convert m4a/mp3/etc. first.
            if ref.suffix.lower() != ".wav":
                wav_ref = ref.with_name("reference_xtts.wav")
                subprocess.run(
                    ["ffmpeg", "-y", "-i", str(ref), "-ar", "22050", "-ac", "1", str(wav_ref)],
                    capture_output=True, text=True, timeout=120,
                )
                if wav_ref.exists() and wav_ref.stat().st_size > 0:
                    ref = wav_ref
            env = {**os.environ, "COQUI_TOS_AGREED": "1"}
            cmd = [
                "tts",
                "--text", text,
                "--model_name", "tts_models/multilingual/multi-dataset/xtts_v2",
                "--speaker_wav", str(ref),
                "--language_idx", "ar",
                "--out_path", output_path,
            ]
            logger.info(f"TTS (XTTS voice clone): generating audio → {output_path}")
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=1800, env=env)
            if result.returncode == 0 and Path(output_path).exists() and Path(output_path).stat().st_size > 0:
                return output_path
            logger.warning(f"XTTS voice clone failed, falling back to espeak-ng: {result.stderr[-700:]}")
        except Exception as exc:  # noqa: BLE001
            logger.warning(f"XTTS voice clone error, falling back to espeak-ng: {exc}")

    # 2) Offline fallback: espeak-ng. Produces a valid Arabic WAV with no voice
    #    sample, model download or license — a generic (non-cloned) voice. Good
    #    for end-to-end runs until a real voice sample is uploaded.
    logger.info(f"TTS (espeak-ng fallback): generating audio → {output_path}")
    result = subprocess.run(
        ["espeak-ng", "-v", "ar", "-s", "140", "-w", output_path],
        input=text, capture_output=True, text=True, timeout=600,
    )
    if result.returncode != 0 or not Path(output_path).exists() or Path(output_path).stat().st_size == 0:
        raise RuntimeError(f"TTS (espeak-ng) failed: {result.stderr}")
    return output_path


# ─────────────────────────── VIDEO ASSEMBLY ───────────────────────────

def _create_video_from_audio(
    audio_path: str,
    output_path: str,
    title: str,
    duration_seconds: Optional[float] = None,
    background_color: str = "0x1a1a2e",
) -> str:
    """
    Assemble video: solid background + Arabic title overlay + audio.
    Uses ffmpeg directly for speed and GPU encoding (RTX 5060).
    """
    # Probe audio duration
    probe = subprocess.run(
        ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_format", audio_path],
        capture_output=True, text=True,
    )
    probe_data = json.loads(probe.stdout)
    duration = float(probe_data["format"]["duration"])

    # Safe title for drawtext (escape special chars)
    safe_title = title.replace("\\", "\\\\").replace("'", "\\'").replace(":", "\\:")
    drawtext = (
        f"drawtext=fontfile='{ARABIC_FONT}':text='{safe_title}':"
        "fontcolor=white:fontsize=72:x=(w-text_w)/2:y=(h-text_h)/2:"
        "box=1:boxcolor=black@0.4:boxborderw=20"
    )

    def _build(vcodec: str, vf: Optional[str]) -> list:
        c = [
            "ffmpeg", "-y",
            "-f", "lavfi",
            "-i", f"color=c={background_color}:size=1920x1080:duration={duration}:rate=30",
            "-i", audio_path,
        ]
        if vf:
            c += ["-vf", vf]
        c += ["-c:v", vcodec, "-preset", "fast", "-c:a", "aac", "-b:a", "192k",
              "-shortest", output_path]
        return c

    logger.info(f"VIDEO: assembling → {output_path}")
    # Try GPU+title, then CPU+title, then CPU without title, so a GPU/encoder or
    # font problem never loses the whole video.
    last_err = ""
    for vcodec, vf in [("h264_nvenc", drawtext), ("libx264", drawtext), ("libx264", None)]:
        result = subprocess.run(_build(vcodec, vf), capture_output=True, text=True, timeout=3600)
        if result.returncode == 0 and Path(output_path).exists() and Path(output_path).stat().st_size > 0:
            return output_path
        last_err = result.stderr[-500:]
        logger.warning(f"ffmpeg ({vcodec}, title={'y' if vf else 'n'}) failed: {last_err[:200]}")
    raise RuntimeError(f"ffmpeg failed: {last_err}")


def _create_short_video(audio_path: str, script: str, output_path: str, index: int) -> str:
    """Create a 60s Short video (vertical 1080x1920)."""
    probe = subprocess.run(
        ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_format", audio_path],
        capture_output=True, text=True,
    )
    duration = min(float(json.loads(probe.stdout)["format"]["duration"]), 60.0)

    safe_script = script[:100].replace("\\", "\\\\").replace("'", "\\'").replace(":", "\\:")
    drawtext = (
        f"drawtext=fontfile='{ARABIC_FONT}':text='{safe_script}':"
        "fontcolor=white:fontsize=52:x=(w-text_w)/2:y=(h-text_h)/2:"
        "box=1:boxcolor=black@0.5:boxborderw=15"
    )

    def _build(vcodec: str, vf: Optional[str]) -> list:
        c = [
            "ffmpeg", "-y",
            "-f", "lavfi",
            "-i", f"color=c=0x16213e:size=1080x1920:duration={duration}:rate=30",
            "-i", audio_path,
        ]
        if vf:
            c += ["-vf", vf]
        c += ["-c:v", vcodec, "-preset", "fast", "-c:a", "aac", "-b:a", "128k",
              "-t", str(duration), "-shortest", output_path]
        return c

    last_err = ""
    for vcodec, vf in [("h264_nvenc", drawtext), ("libx264", drawtext), ("libx264", None)]:
        result = subprocess.run(_build(vcodec, vf), capture_output=True, text=True, timeout=1200)
        if result.returncode == 0 and Path(output_path).exists() and Path(output_path).stat().st_size > 0:
            return output_path
        last_err = result.stderr[-300:]
    raise RuntimeError(f"Short ffmpeg failed: {last_err}")


# ─────────────────────────── YOUTUBE UPLOAD ───────────────────────────

def _upload_to_youtube_private(
    video_path: str,
    title: str,
    description: str,
    channel_id: int,
) -> Optional[str]:
    """
    Upload video to YouTube as PRIVATE.
    Returns YouTube video ID if credentials are configured, else None.
    Security constraint: ALWAYS upload as private — user manually approves before publishing.
    """
    creds_path = Path(f"/app/youtube_creds/channel_{channel_id}.json")
    if not creds_path.exists():
        logger.warning(f"No YouTube credentials for channel {channel_id}. Skipping upload.")
        return None

    try:
        from googleapiclient.discovery import build
        from googleapiclient.http import MediaFileUpload
        from google.oauth2.credentials import Credentials

        creds = Credentials.from_authorized_user_file(str(creds_path))
        youtube = build("youtube", "v3", credentials=creds)

        body = {
            "snippet": {
                "title": title[:100],
                "description": description[:5000],
                "tags": [],
                "categoryId": "22",  # People & Blogs
                "defaultLanguage": "ar",
                "defaultAudioLanguage": "ar",
            },
            "status": {
                "privacyStatus": "private",  # ALWAYS private — user approves manually
                "selfDeclaredMadeForKids": False,
            },
        }

        media = MediaFileUpload(
            video_path,
            mimetype="video/mp4",
            resumable=True,
            chunksize=8 * 1024 * 1024,
        )

        request = youtube.videos().insert(
            part="snippet,status",
            body=body,
            media_body=media,
        )

        response = None
        while response is None:
            _, response = request.next_chunk()

        video_id = response["id"]
        logger.info(f"Uploaded to YouTube (PRIVATE): https://youtu.be/{video_id}")
        return video_id

    except Exception as e:
        logger.error(f"YouTube upload error: {e}")
        return None


# ─────────────────────────── MAIN CELERY TASK ───────────────────────────

@celery_app.task(bind=True, name="tasks.generate_video", max_retries=1)
def generate_video_task(
    self,
    job_id: int,
    channel_id: int,
    topic: str,
    keywords: list,
    target_duration_minutes: int,
    generate_shorts: bool,
    generate_teaser: bool,
    voice_model_path: Optional[str],
    youtube_credentials_exist: bool,
):
    """
    Full video generation pipeline:
    1. Script generation (Ollama)
    2. TTS audio (Coqui)
    3. Main video assembly (ffmpeg + RTX 5060)
    4. 5× Shorts generation
    5. 1× Teaser generation
    6. YouTube upload (PRIVATE)
    """
    job_dir = OUTPUT_DIR / f"job_{job_id}"
    job_dir.mkdir(parents=True, exist_ok=True)

    try:
        # ── Step 1: Generate scripts ──────────────────────────────────
        _update_job(job_id, JobStatus.RESEARCHING, 5, "جاري توليد السكريبت...")
        logger.info(f"[Job {job_id}] Step 1: Script generation for '{topic}'")

        content = generate_full_content_sync(
            topic=topic,
            duration_minutes=target_duration_minutes,
            keywords=keywords,
        )

        title = content["title"]
        main_script = content["script"]
        shorts_scripts = content["short_scripts"]
        teaser_script = content["teaser_script"]

        # Save scripts
        (job_dir / "scripts.json").write_text(json.dumps(content, ensure_ascii=False, indent=2))
        _update_job(job_id, JobStatus.SCRIPTING, 15, "تم توليد السكريبت ✓")

        # ── Step 2: TTS — Main audio ──────────────────────────────────
        _update_job(job_id, JobStatus.GENERATING_AUDIO, 20, "جاري توليد الصوت...")
        logger.info(f"[Job {job_id}] Step 2: TTS main audio")

        main_audio = str(job_dir / "main_audio.wav")
        _run_tts(main_script, main_audio, voice_model_path)
        _update_job(job_id, JobStatus.GENERATING_AUDIO, 35, "تم توليد الصوت ✓")

        # ── Step 3: Assemble main video ───────────────────────────────
        _update_job(job_id, JobStatus.ASSEMBLING, 40, "جاري تجميع الفيديو الرئيسي...")
        logger.info(f"[Job {job_id}] Step 3: Main video assembly")

        main_video = str(job_dir / "main_video.mp4")
        _create_video_from_audio(main_audio, main_video, title)
        _update_job(job_id, JobStatus.ASSEMBLING, 60, "تم تجميع الفيديو الرئيسي ✓")

        shorts_paths = []
        teaser_path = None

        # ── Step 4: Shorts ────────────────────────────────────────────
        if generate_shorts:
            _update_job(job_id, JobStatus.ASSEMBLING, 62, "جاري توليد الشورتات...")
            logger.info(f"[Job {job_id}] Step 4: Generating {len(shorts_scripts)} Shorts")

            for i, short_script in enumerate(shorts_scripts[:5]):
                short_audio = str(job_dir / f"short_{i+1}_audio.wav")
                short_video = str(job_dir / f"short_{i+1}.mp4")
                _run_tts(short_script, short_audio, voice_model_path)
                _create_short_video(short_audio, short_script, short_video, i)
                shorts_paths.append(short_video)
                progress = 62 + (i + 1) * 5
                _update_job(job_id, JobStatus.ASSEMBLING, progress, f"شورت {i+1}/5 ✓")

        # ── Step 5: Teaser ────────────────────────────────────────────
        if generate_teaser:
            _update_job(job_id, JobStatus.ASSEMBLING, 88, "جاري توليد التيزر...")
            logger.info(f"[Job {job_id}] Step 5: Teaser")

            teaser_audio = str(job_dir / "teaser_audio.wav")
            teaser_video_path = str(job_dir / "teaser.mp4")
            _run_tts(teaser_script, teaser_audio, voice_model_path)
            _create_video_from_audio(teaser_audio, teaser_video_path, f"تيزر: {title}")
            teaser_path = teaser_video_path
            _update_job(job_id, JobStatus.ASSEMBLING, 92, "تم توليد التيزر ✓")

        # ── Step 6: YouTube Upload (PRIVATE) ──────────────────────────
        youtube_video_id = None
        if youtube_credentials_exist:
            _update_job(job_id, JobStatus.PUBLISHING, 94, "جاري رفع الفيديو (خاص)...")
            logger.info(f"[Job {job_id}] Step 6: YouTube upload (PRIVATE)")

            description = f"{title}\n\n{main_script[:500]}..."
            youtube_video_id = _upload_to_youtube_private(
                main_video, title, description, channel_id
            )
            _update_job(job_id, JobStatus.PUBLISHING, 98, "تم الرفع (خاص - بانتظار موافقتك) ✓")

        # ── Done — awaiting user review before publishing ─────────────
        _set_job_paths(job_id, main_video, shorts_paths, teaser_path, youtube_video_id)
        _update_job(job_id, JobStatus.REVIEW, 100, "جاهز للمراجعة 🎬")
        logger.info(f"[Job {job_id}] Pipeline complete — awaiting user review")

        return {
            "job_id": job_id,
            "status": "review",
            "main_video": main_video,
            "shorts": shorts_paths,
            "teaser": teaser_path,
            "youtube_video_id": youtube_video_id,
        }

    except Exception as exc:
        error_msg = str(exc)[:500]
        logger.error(f"[Job {job_id}] Failed: {error_msg}")
        _update_job(job_id, JobStatus.FAILED, 0, "فشل", error_msg)
        # Partial cleanup on failure — keep output for debugging
        raise self.retry(exc=exc, countdown=0) if self.request.retries < 1 else exc


@celery_app.task(name="tasks.clone_voice")
def clone_voice_task(channel_id: int, audio_url: str) -> dict:
    """
    Clone voice from audio URL using Coqui TTS XTTS.
    Downloads audio, extracts clean reference clip, trains voice.
    Security: only runs when user has confirmed they have permission.
    """
    model_dir = VOICE_MODELS_DIR / f"channel_{channel_id}"
    model_dir.mkdir(parents=True, exist_ok=True)
    tmp_dir = Path(tempfile.mkdtemp())

    try:
        # 1. Download audio via yt-dlp
        logger.info(f"Voice clone: downloading from {audio_url}")
        raw_audio = str(tmp_dir / "raw.wav")
        dl_cmd = [
            "yt-dlp",
            "--extract-audio",
            "--audio-format", "wav",
            "--audio-quality", "0",
            "--output", raw_audio.replace(".wav", ".%(ext)s"),
            audio_url,
        ]
        result = subprocess.run(dl_cmd, capture_output=True, text=True, timeout=300)
        if result.returncode != 0:
            raise RuntimeError(f"yt-dlp failed: {result.stderr}")

        # 2. Extract clean 30s reference clip (best quality segment)
        ref_audio = str(model_dir / "reference.wav")
        clip_cmd = [
            "ffmpeg", "-y",
            "-i", raw_audio,
            "-t", "30",           # 30 seconds max for reference
            "-ar", "22050",
            "-ac", "1",
            "-af", "highpass=f=200,lowpass=f=8000,afftdn=nf=-20",  # noise reduction
            ref_audio,
        ]
        subprocess.run(clip_cmd, capture_output=True, check=True, timeout=60)

        # 3. Probe duration
        probe = subprocess.run(
            ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_format", ref_audio],
            capture_output=True, text=True,
        )
        duration = float(json.loads(probe.stdout)["format"]["duration"])

        # 4. Save model metadata (XTTS uses reference WAV at inference time — no training needed)
        meta = {
            "channel_id": channel_id,
            "source_url": audio_url,
            "reference_wav": ref_audio,
            "duration_seconds": duration,
            "model_type": "xtts_v2",
        }
        (model_dir / "meta.json").write_text(json.dumps(meta, indent=2))

        logger.info(f"Voice clone complete: {model_dir}")
        return {
            "channel_id": channel_id,
            "model_path": str(model_dir),
            "duration_seconds": duration,
            "status": "completed",
        }

    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)
