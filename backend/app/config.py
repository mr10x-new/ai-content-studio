from pydantic_settings import BaseSettings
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

    # Paths
    output_dir: str = "/app/outputs"
    saudi_voice_sample: str = "/app/voice_samples/saudi-reference/reference.wav"

    # LLM Settings
    llm_model: str = "qwen2.5:14b"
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
