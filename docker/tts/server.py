"""
Coqui XTTS v2 TTS Server
Supports Saudi Arabic voice cloning
"""
import os
import uuid
import logging
from pathlib import Path
from typing import Optional

import torch
import soundfile as sf
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.responses import FileResponse
from pydantic import BaseModel
from TTS.api import TTS

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="XTTS v2 TTS Server")

# Paths
VOICE_SAMPLES_DIR = Path("/app/voice_samples")
OUTPUTS_DIR = Path("/app/outputs/tts")
SAUDI_REFERENCE = Path(os.getenv("SAUDI_VOICE_SAMPLE", "/app/voice_samples/saudi-reference/reference.wav"))

OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)

# Global TTS model (loaded once)
tts_model: Optional[TTS] = None


def get_tts():
    global tts_model
    if tts_model is None:
        logger.info("Loading XTTS v2 model...")
        device = "cuda" if torch.cuda.is_available() else "cpu"
        tts_model = TTS("tts_models/multilingual/multi-dataset/xtts_v2").to(device)
        logger.info(f"XTTS v2 loaded on {device}")
    return tts_model


class TTSRequest(BaseModel):
    text: str
    language: str = "ar"  # Arabic default
    voice_sample: Optional[str] = None  # path to reference wav
    speed: float = 1.0
    output_format: str = "wav"


class TTSResponse(BaseModel):
    audio_path: str
    duration: float
    file_id: str


@app.on_event("startup")
async def startup():
    # Pre-load model on startup
    try:
        get_tts()
        logger.info("✅ TTS model ready")
    except Exception as e:
        logger.error(f"Failed to load TTS: {e}")


@app.get("/health")
async def health():
    model_loaded = tts_model is not None
    saudi_voice_available = SAUDI_REFERENCE.exists()
    return {
        "status": "ok",
        "model_loaded": model_loaded,
        "saudi_voice_available": saudi_voice_available,
        "cuda_available": torch.cuda.is_available(),
        "device": "cuda" if torch.cuda.is_available() else "cpu"
    }


@app.get("/voices")
async def list_voices():
    """List available voice samples for cloning"""
    voices = []
    for wav_file in VOICE_SAMPLES_DIR.rglob("*.wav"):
        voices.append({
            "name": wav_file.stem,
            "path": str(wav_file),
            "is_saudi_reference": wav_file == SAUDI_REFERENCE
        })
    return {"voices": voices}


@app.post("/tts", response_model=TTSResponse)
async def synthesize(request: TTSRequest):
    """Generate speech from text using voice cloning"""
    tts = get_tts()

    # Determine reference audio
    if request.voice_sample:
        ref_audio = Path(request.voice_sample)
    elif SAUDI_REFERENCE.exists():
        ref_audio = SAUDI_REFERENCE
    else:
        raise HTTPException(
            status_code=400,
            detail="No voice sample available. Upload a Saudi reference audio first."
        )

    if not ref_audio.exists():
        raise HTTPException(status_code=404, detail=f"Voice sample not found: {ref_audio}")

    # Generate unique output filename
    file_id = str(uuid.uuid4())
    output_path = OUTPUTS_DIR / f"{file_id}.wav"

    try:
        logger.info(f"Generating TTS: {len(request.text)} chars, lang={request.language}")

        tts.tts_to_file(
            text=request.text,
            speaker_wav=str(ref_audio),
            language=request.language,
            file_path=str(output_path),
            speed=request.speed
        )

        # Get audio duration
        audio_data, sample_rate = sf.read(str(output_path))
        duration = len(audio_data) / sample_rate

        logger.info(f"✅ TTS complete: {output_path}, duration={duration:.1f}s")

        return TTSResponse(
            audio_path=str(output_path),
            duration=duration,
            file_id=file_id
        )

    except Exception as e:
        logger.error(f"TTS failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/audio/{file_id}")
async def get_audio(file_id: str):
    """Download generated audio"""
    audio_path = OUTPUTS_DIR / f"{file_id}.wav"
    if not audio_path.exists():
        raise HTTPException(status_code=404, detail="Audio not found")
    return FileResponse(str(audio_path), media_type="audio/wav")


@app.post("/upload-voice")
async def upload_voice_sample(
    file: UploadFile = File(...),
    name: str = "custom"
):
    """Upload a voice sample for cloning"""
    if not file.filename.endswith(".wav"):
        raise HTTPException(status_code=400, detail="Only .wav files accepted")

    save_path = VOICE_SAMPLES_DIR / f"{name}.wav"
    save_path.parent.mkdir(parents=True, exist_ok=True)

    content = await file.read()
    with open(save_path, "wb") as f:
        f.write(content)

    return {"message": "Voice sample uploaded", "path": str(save_path)}


@app.post("/clone-saudi-voice")
async def set_saudi_reference(file: UploadFile = File(...)):
    """Set the Saudi dialect reference voice"""
    content = await file.read()
    SAUDI_REFERENCE.parent.mkdir(parents=True, exist_ok=True)
    with open(SAUDI_REFERENCE, "wb") as f:
        f.write(content)
    return {
        "message": "✅ Saudi reference voice set",
        "path": str(SAUDI_REFERENCE),
        "size_bytes": len(content)
    }
