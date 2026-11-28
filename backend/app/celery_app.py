from celery import Celery
from app.config import settings

celery_app = Celery(
    "studio",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=["app.tasks.video_tasks", "app.tasks.script_tasks"]
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Riyadh",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,  # One task at a time (GPU heavy)
    task_routes={
        "app.tasks.video_tasks.*": {"queue": "video"},
        "app.tasks.script_tasks.*": {"queue": "script"},
    }
)
