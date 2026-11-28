"""
Video Assembly Service — FFmpeg + MoviePy
Assembles audio + images into final video
"""
import logging
import subprocess
import asyncio
from pathlib import Path
from typing import Optional
from app.config import settings

logger = logging.getLogger(__name__)


class VideoService:

    def __init__(self):
        self.output_dir = Path(settings.output_dir)
        self.fps = settings.video_fps

    async def _run_ffmpeg(self, cmd: list[str], timeout: int = 600) -> bool:
        """Run an FFmpeg command asynchronously"""
        logger.debug(f"FFmpeg: {' '.join(cmd)}")
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        try:
            stdout, stderr = await asyncio.wait_for(proc.communicate(), timeout=timeout)
            if proc.returncode != 0:
                logger.error(f"FFmpeg error: {stderr.decode()[:500]}")
                return False
            return True
        except asyncio.TimeoutError:
            proc.kill()
            logger.error("FFmpeg timed out")
            return False

    async def create_ken_burns(
        self,
        image_path: str,
        output_path: str,
        duration: float = 6.0,
        resolution: tuple = (1920, 1080),
        zoom_direction: str = "in",  # "in" or "out"
    ) -> str:
        """Apply Ken Burns (zoom + pan) effect to a static image"""
        w, h = resolution
        fps = self.fps

        if zoom_direction == "in":
            zoom_expr = f"'1+0.0015*on'"
            x_expr = f"'iw/2-(iw/zoom/2)'"
            y_expr = f"'ih/2-(ih/zoom/2)'"
        else:
            zoom_expr = f"'1.08-0.0015*on'"
            x_expr = f"'iw/2-(iw/zoom/2)'"
            y_expr = f"'ih/2-(ih/zoom/2)'"

        Path(output_path).parent.mkdir(parents=True, exist_ok=True)

        cmd = [
            "ffmpeg", "-y",
            "-loop", "1",
            "-i", image_path,
            "-vf", (
                f"scale={w*2}:{h*2},"
                f"zoompan=z={zoom_expr}:x={x_expr}:y={y_expr}"
                f":d={int(duration*fps)}:fps={fps}:s={w}x{h}"
            ),
            "-t", str(duration),
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            "-preset", "fast",
            output_path,
        ]
        await self._run_ffmpeg(cmd)
        return output_path

    async def merge_audio_video(
        self,
        video_path: str,
        audio_path: str,
        output_path: str,
    ) -> str:
        """Merge audio track into a video"""
        Path(output_path).parent.mkdir(parents=True, exist_ok=True)
        cmd = [
            "ffmpeg", "-y",
            "-i", video_path,
            "-i", audio_path,
            "-c:v", "copy",
            "-c:a", "aac",
            "-shortest",
            output_path,
        ]
        await self._run_ffmpeg(cmd)
        return output_path

    async def concatenate_clips(
        self,
        clip_paths: list[str],
        output_path: str,
    ) -> str:
        """Concatenate multiple video clips into one"""
        # Write concat list file
        list_path = str(Path(output_path).parent / "concat_list.txt")
        with open(list_path, "w") as f:
            for clip in clip_paths:
                f.write(f"file '{clip}'\n")

        Path(output_path).parent.mkdir(parents=True, exist_ok=True)
        cmd = [
            "ffmpeg", "-y",
            "-f", "concat",
            "-safe", "0",
            "-i", list_path,
            "-c", "copy",
            output_path,
        ]
        await self._run_ffmpeg(cmd)
        return output_path

    async def add_subtitles(
        self,
        video_path: str,
        srt_path: str,
        output_path: str,
        font_size: int = 24,
    ) -> str:
        """Burn Arabic subtitles into video"""
        Path(output_path).parent.mkdir(parents=True, exist_ok=True)
        # Use subtitles filter with Arabic font support
        cmd = [
            "ffmpeg", "-y",
            "-i", video_path,
            "-vf", (
                f"subtitles={srt_path}:force_style="
                f"'FontSize={font_size},Alignment=2,"
                f"PrimaryColour=&Hffffff,OutlineColour=&H000000,"
                f"Outline=2,Bold=1'"
            ),
            "-c:a", "copy",
            output_path,
        ]
        await self._run_ffmpeg(cmd)
        return output_path

    async def add_intro_outro(
        self,
        main_video: str,
        output_path: str,
        intro_path: Optional[str] = None,
        outro_path: Optional[str] = None,
    ) -> str:
        """Add intro/outro clips around main video"""
        clips = []
        if intro_path and Path(intro_path).exists():
            clips.append(intro_path)
        clips.append(main_video)
        if outro_path and Path(outro_path).exists():
            clips.append(outro_path)

        if len(clips) == 1:
            return main_video

        return await self.concatenate_clips(clips, output_path)

    async def create_thumbnail(
        self,
        video_path: str,
        output_path: str,
        timestamp: float = 5.0,
    ) -> str:
        """Extract a frame as thumbnail"""
        Path(output_path).parent.mkdir(parents=True, exist_ok=True)
        cmd = [
            "ffmpeg", "-y",
            "-ss", str(timestamp),
            "-i", video_path,
            "-vframes", "1",
            "-q:v", "2",
            output_path,
        ]
        await self._run_ffmpeg(cmd)
        return output_path

    async def assemble_long_video(
        self,
        job_id: str,
        sections: list[dict],
        audio_files: list[dict],
        image_files: list[dict],
        progress_callback=None,
    ) -> str:
        """
        Full pipeline: images + audio → final long video
        1. Apply Ken Burns to each image matching section duration
        2. Merge each clip with its audio
        3. Concatenate all clips
        4. Add subtitles
        Returns path to final video
        """
        job_dir = self.output_dir / job_id
        clips_dir = job_dir / "clips"
        clips_dir.mkdir(parents=True, exist_ok=True)

        final_clips = []

        for i, (audio_info, image_info) in enumerate(zip(audio_files, image_files)):
            if progress_callback:
                pct = int(50 + (i / len(audio_files)) * 40)
                await progress_callback(pct, f"مونتاج القسم {i+1}/{len(audio_files)}")

            audio_path = audio_info["audio_path"]
            image_path = image_info.get("image_path", "")

            if not Path(audio_path).exists():
                logger.warning(f"Audio missing for section {i}: {audio_path}")
                continue

            # Get audio duration
            duration = await self._get_audio_duration(audio_path)
            if duration <= 0:
                duration = sections[i].get("duration_seconds", 60)

            clip_video = str(clips_dir / f"clip_{i:02d}_video.mp4")
            clip_final = str(clips_dir / f"clip_{i:02d}_final.mp4")

            if image_path and Path(image_path).exists():
                await self.create_ken_burns(
                    image_path, clip_video,
                    duration=duration,
                    zoom_direction="in" if i % 2 == 0 else "out",
                )
            else:
                # Fallback: black screen
                await self._create_blank_clip(clip_video, duration)

            await self.merge_audio_video(clip_video, audio_path, clip_final)
            final_clips.append(clip_final)

        if not final_clips:
            raise ValueError("No clips assembled")

        # Concatenate
        output_path = str(job_dir / "final_video.mp4")
        await self.concatenate_clips(final_clips, output_path)

        logger.info(f"✅ Long video assembled: {output_path}")
        return output_path

    async def assemble_short(
        self,
        job_id: str,
        short_index: int,
        audio_path: str,
        image_path: Optional[str],
    ) -> str:
        """Assemble a single YouTube Short (vertical 1080x1920)"""
        job_dir = self.output_dir / job_id / "shorts"
        job_dir.mkdir(parents=True, exist_ok=True)

        duration = await self._get_audio_duration(audio_path)
        if duration <= 0:
            duration = 55.0

        clip_video = str(job_dir / f"short_{short_index}_video.mp4")
        clip_final = str(job_dir / f"short_{short_index}_final.mp4")

        if image_path and Path(image_path).exists():
            await self.create_ken_burns(
                image_path, clip_video,
                duration=duration,
                resolution=(1080, 1920),
            )
        else:
            await self._create_blank_clip(clip_video, duration, resolution=(1080, 1920))

        await self.merge_audio_video(clip_video, audio_path, clip_final)
        logger.info(f"✅ Short {short_index} assembled: {clip_final}")
        return clip_final

    async def _get_audio_duration(self, audio_path: str) -> float:
        cmd = [
            "ffprobe", "-v", "quiet",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            audio_path,
        ]
        proc = await asyncio.create_subprocess_exec(
            *cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE
        )
        stdout, _ = await proc.communicate()
        try:
            return float(stdout.decode().strip())
        except Exception:
            return 0.0

    async def _create_blank_clip(
        self,
        output_path: str,
        duration: float,
        resolution: tuple = (1920, 1080),
        color: str = "black",
    ) -> str:
        """Create a solid color video clip as fallback"""
        w, h = resolution
        Path(output_path).parent.mkdir(parents=True, exist_ok=True)
        cmd = [
            "ffmpeg", "-y",
            "-f", "lavfi",
            "-i", f"color=c={color}:size={w}x{h}:rate={self.fps}",
            "-t", str(duration),
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            output_path,
        ]
        await self._run_ffmpeg(cmd)
        return output_path


video_service = VideoService()
