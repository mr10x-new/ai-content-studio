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
    # Routes must match the tasks' registered NAMES (set via name="tasks.*"),
    # not their module paths, or they fall through to the default "celery" queue
    # which the worker (--queues=video,script) does not consume.
    task_routes={
        "tasks.generate_video": {"queue": "video"},
        "tasks.clone_voice": {"queue": "video"},
        "tasks.*": {"queue": "script"},
    }
)
