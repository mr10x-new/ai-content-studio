from pydantic_settings import BaseSettings
from pydantic import Field
from pathlib import Path


class Settings(BaseSettings):
    # App
    app_name: str = "AI Content Studio"
    debug: bool = False

    # Database
    database_url: str = "sqlite:////app/data/ai_content_studio.db"

    # Redis
    redis_url: str = "redis://redis:6379/0"

    # Service URLs
    ollama_url: str = "http://ollama:11434"
    comfyui_url: str = "http://comfyui:8188"
    tts_url: str = "http://tts:5002"

    # Paths — outputs live under /app/data (the persisted Docker volume shared
    # by the api and worker) so generated videos survive restarts and the api
    # can stream them back to the browser.
    output_dir: str = "/app/data/outputs"
    saudi_voice_sample: str = "/app/voice_samples/saudi-reference/reference.wav"

    # LLM Settings — honor OLLAMA_MODEL env (what .env/compose set); the default
    # matches the model pulled for the RTX 5060 (8 GB VRAM).
    llm_model: str = Field(default="llama3.1:8b", validation_alias="OLLAMA_MODEL")
    llm_temperature: float = 0.7
    llm_max_tokens: int = 4096

    # YouTube API
    youtube_api_key: str = ""
    youtube_client_secrets_file: str = "/app/data/youtube_client_secrets.json"

    # Video Settings
    video_resolution: str = "1920x1080"
    shorts_resolution: str = "1080x1920"
    video_fps: int = 30
    target_video_duration_min: int = 8
    target_video_duration_max: int = 12

    class Config:
        env_file = ".env"
        case_sensitive = False


settings = Settings()
