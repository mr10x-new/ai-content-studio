"""
YouTube Service — YouTube Data API v3
Manual-approval-only publishing. NEVER auto-publishes.
"""
import logging
from pathlib import Path
from typing import Optional
from app.config import settings

logger = logging.getLogger(__name__)


class YouTubeService:
    """
    Handles YouTube Data API v3 operations.
    Free quota: 10,000 units/day (~6 video uploads/day).

    IMPORTANT: This service NEVER publishes automatically.
    Every upload requires explicit approval from the user
    through the dashboard before it proceeds.
    """

    def __init__(self):
        self.api_key = settings.youtube_api_key
        self._service = None

    def _get_service(self):
        """Build authenticated YouTube service"""
        if self._service:
            return self._service

        try:
            from googleapiclient.discovery import build
            from google.oauth2.credentials import Credentials

            # Credentials must be set up by user via OAuth flow
            creds_path = Path(settings.output_dir).parent / "config" / "youtube_creds.json"
            if not creds_path.exists():
                raise FileNotFoundError(
                    f"YouTube credentials not found at {creds_path}. "
                    "Run the OAuth setup first."
                )

            creds = Credentials.from_authorized_user_file(str(creds_path))
            self._service = build("youtube", "v3", credentials=creds)
            return self._service
        except Exception as e:
            raise RuntimeError(f"YouTube service init failed: {e}")

    async def upload_video(
        self,
        video_path: str,
        title: str,
        description: str,
        tags: list[str],
        thumbnail_path: Optional[str] = None,
        channel_id: Optional[str] = None,
        is_short: bool = False,
        # ALWAYS starts as private — user must manually publish
        privacy_status: str = "private",
    ) -> dict:
        """
        Upload a video to YouTube as PRIVATE.
        Returns video ID and URL.
        User must manually change to public in YouTube Studio.
        """
        import asyncio
        from googleapiclient.http import MediaFileUpload

        if not Path(video_path).exists():
            raise FileNotFoundError(f"Video file not found: {video_path}")

        service = self._get_service()

        body = {
            "snippet": {
                "title": title[:100],  # YouTube limit
                "description": description[:5000],  # YouTube limit
                "tags": tags[:30],  # YouTube limit
                "categoryId": "22",  # People & Blogs
                "defaultLanguage": "ar",
            },
            "status": {
                "privacyStatus": "private",  # ALWAYS private — never auto-public
                "selfDeclaredMadeForKids": False,
            },
        }

        logger.info(f"⬆️ Uploading to YouTube (PRIVATE): {title}")

        media = MediaFileUpload(
            video_path,
            mimetype="video/mp4",
            resumable=True,
            chunksize=10 * 1024 * 1024,  # 10MB chunks
        )

        # Run in executor to not block event loop
        loop = asyncio.get_event_loop()
        request = service.videos().insert(
            part=",".join(body.keys()),
            body=body,
            media_body=media,
        )

        response = None
        while response is None:
            status, response = await loop.run_in_executor(
                None, request.next_chunk
            )
            if status:
                pct = int(status.progress() * 100)
                logger.info(f"Upload progress: {pct}%")

        video_id = response["id"]
        video_url = f"https://www.youtube.com/watch?v={video_id}"

        logger.info(f"✅ Uploaded (PRIVATE): {video_url}")
        logger.info("🔒 Video is PRIVATE — open YouTube Studio to review and publish")

        # Upload thumbnail if provided
        if thumbnail_path and Path(thumbnail_path).exists():
            await self._upload_thumbnail(video_id, thumbnail_path)

        return {
            "video_id": video_id,
            "url": video_url,
            "privacy": "private",
            "note": "Video uploaded as PRIVATE. Review in YouTube Studio before publishing.",
        }

    async def _upload_thumbnail(self, video_id: str, thumbnail_path: str):
        """Upload custom thumbnail"""
        import asyncio
        from googleapiclient.http import MediaFileUpload

        service = self._get_service()
        media = MediaFileUpload(thumbnail_path, mimetype="image/png")

        loop = asyncio.get_event_loop()
        await loop.run_in_executor(
            None,
            lambda: service.thumbnails().set(
                videoId=video_id,
                media_body=media
            ).execute()
        )
        logger.info(f"✅ Thumbnail uploaded for {video_id}")

    async def get_channel_info(self, channel_id: str) -> dict:
        """Get basic channel stats"""
        import asyncio
        service = self._get_service()
        loop = asyncio.get_event_loop()
        response = await loop.run_in_executor(
            None,
            lambda: service.channels().list(
                part="snippet,statistics",
                id=channel_id
            ).execute()
        )
        items = response.get("items", [])
        return items[0] if items else {}

    def is_configured(self) -> bool:
        """Check if YouTube credentials exist"""
        creds_path = Path(settings.output_dir).parent / "config" / "youtube_creds.json"
        return creds_path.exists() and bool(self.api_key)


youtube_service = YouTubeService()
