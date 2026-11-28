"""
TTS Service — Coqui XTTS v2 client
Handles Arabic voice synthesis with Saudi dialect cloning
"""
import httpx
import logging
from pathlib import Path
from app.config import settings

logger = logging.getLogger(__name__)


class TTSService:
    def __init__(self):
        self.base_url = settings.tts_url

    async def is_available(self) -> bool:
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                r = await client.get(f"{self.base_url}/health")
                return r.status_code == 200 and r.json().get("status") == "ready"
        except Exception:
            return False

    async def synthesize(
        self,
        text: str,
        output_path: str,
        language: str = "ar",
        speed: float = 1.0,
        voice_sample: str | None = None,
    ) -> str:
        """
        Synthesize text to speech.
        Returns the path to the generated audio file.
        """
        payload = {
            "text": text,
            "language": language,
            "speed": speed,
            "output_format": "wav",
        }
        if voice_sample:
            payload["voice_sample"] = voice_sample

        async with httpx.AsyncClient(timeout=120.0) as client:
            r = await client.post(f"{self.base_url}/tts", json=payload)
            r.raise_for_status()
            data = r.json()
            file_id = data["file_id"]

            # Download the audio
            audio_r = await client.get(f"{self.base_url}/audio/{file_id}")
            audio_r.raise_for_status()

            Path(output_path).parent.mkdir(parents=True, exist_ok=True)
            with open(output_path, "wb") as f:
                f.write(audio_r.content)

        logger.info(f"✅ Audio saved: {output_path} ({len(audio_r.content) // 1024}KB)")
        return output_path

    async def synthesize_script(
        self,
        sections: list[dict],
        output_dir: str,
        job_id: str,
    ) -> list[dict]:
        """
        Synthesize all script sections.
        Returns list of {section_index, audio_path, duration_seconds}
        """
        results = []
        output_base = Path(output_dir) / job_id / "audio"
        output_base.mkdir(parents=True, exist_ok=True)

        for i, section in enumerate(sections):
            text = section.get("content", "")
            if not text.strip():
                continue

            audio_path = str(output_base / f"section_{i:02d}.wav")
            await self.synthesize(text, audio_path)

            results.append({
                "section_index": i,
                "section_type": section.get("type", "main"),
                "heading": section.get("heading", ""),
                "audio_path": audio_path,
            })
            logger.info(f"Section {i+1}/{len(sections)} synthesized")

        return results

    async def get_audio_duration(self, audio_path: str) -> float:
        """Get duration of audio file in seconds using ffprobe"""
        import subprocess
        try:
            result = subprocess.run(
                [
                    "ffprobe", "-v", "quiet",
                    "-show_entries", "format=duration",
                    "-of", "default=noprint_wrappers=1:nokey=1",
                    audio_path,
                ],
                capture_output=True, text=True, timeout=10
            )
            return float(result.stdout.strip())
        except Exception:
            return 0.0


tts_service = TTSService()
