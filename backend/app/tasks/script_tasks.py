"""
Script generation tasks via local Ollama (zero cost, fully local).
Uses Arabic Saudi dialect prompting for all content.
"""
import asyncio
import httpx
import json
from loguru import logger
from typing import Optional
from app.config import settings


OLLAMA_BASE_URL = settings.ollama_url


SYSTEM_PROMPT_AR = """أنت كاتب محتوى يوتيوب محترف متخصص في إنتاج سكريبتات بالعربي السعودي الدارج.
قواعدك:
- استخدم اللهجة السعودية الحديثة (مو الفصحى)
- الأسلوب: محادثي، واثق، جذاب
- ابدأ بفقرة افتتاحية تشد الانتباه خلال أول 5 ثواني
- وزّع المحتوى على أقسام واضحة
- في كل قسم: معلومة، مثال، تطبيق عملي
- اختم بـ call-to-action واضح (لايك، اشتراك، تعليق)
- لا تستخدم كلمات انجليزية إلا إذا ضرورية جداً
"""


async def generate_script_ollama(
    topic: str,
    duration_minutes: int = 10,
    keywords: list[str] = [],
    niche: Optional[str] = None,
) -> dict:
    """Generate full video script via Ollama local LLM."""

    words_target = duration_minutes * 130  # ~130 Arabic words/min speaking rate

    keyword_str = "، ".join(keywords) if keywords else topic
    niche_str = f"التخصص: {niche}" if niche else ""

    prompt = f"""اكتب سكريبت يوتيوب كامل باللهجة السعودية عن: {topic}

{niche_str}
الكلمات المفتاحية: {keyword_str}
المدة المطلوبة: {duration_minutes} دقائق (~{words_target} كلمة)

الصيغة المطلوبة (JSON):
{{
  "title": "عنوان الفيديو الجذاب",
  "hook": "الجملة الافتتاحية (أول 5 ثواني)",
  "sections": [
    {{
      "heading": "عنوان القسم",
      "content": "محتوى القسم كامل",
      "duration_seconds": 120
    }}
  ],
  "outro": "نص الخاتمة مع call-to-action",
  "full_script": "السكريبت الكامل بدون انقطاع"
}}

أعطني JSON فقط بدون أي نص إضافي."""

    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.post(
            f"{OLLAMA_BASE_URL}/api/generate",
            json={
                "model": settings.llm_model,
                "prompt": prompt,
                "system": SYSTEM_PROMPT_AR,
                "stream": False,
                "options": {
                    "temperature": 0.7,
                    "num_predict": words_target * 3,  # tokens ≈ words * 3 for Arabic
                },
            },
        )
        response.raise_for_status()
        result = response.json()

    raw_text = result.get("response", "")

    # Extract JSON from response
    try:
        # Find first { and last } to extract JSON block
        start = raw_text.find("{")
        end = raw_text.rfind("}") + 1
        if start >= 0 and end > start:
            script_data = json.loads(raw_text[start:end])
        else:
            raise ValueError("No JSON found in response")
    except (json.JSONDecodeError, ValueError) as e:
        logger.warning(f"JSON parse failed, using raw text: {e}")
        script_data = {
            "title": topic,
            "hook": "",
            "sections": [],
            "outro": "",
            "full_script": raw_text,
        }

    return script_data


async def generate_shorts_scripts(
    main_script: dict,
    topic: str,
    count: int = 5,
) -> list[str]:
    """Generate 5 Short scripts (60s each) from main script."""

    shorts = []
    full = main_script.get("full_script", "")
    sections = main_script.get("sections", [])

    prompt = f"""من هذا السكريبت الطويل عن "{topic}"، اكتب {count} سكريبتات منفصلة لـ YouTube Shorts.

كل شورت:
- مدته 45-60 ثانية (~80 كلمة)
- يبدأ بـ hook قوي (سؤال أو تصريح مفاجئ)
- فكرة واحدة فقط، محددة وقابلة للتطبيق
- ينتهي بـ call-to-action

السكريبت الأصلي:
{full[:2000]}

أعطني JSON:
{{
  "shorts": ["سكريبت 1", "سكريبت 2", "سكريبت 3", "سكريبت 4", "سكريبت 5"]
}}"""

    async with httpx.AsyncClient(timeout=90.0) as client:
        response = await client.post(
            f"{OLLAMA_BASE_URL}/api/generate",
            json={
                "model": settings.llm_model,
                "prompt": prompt,
                "system": SYSTEM_PROMPT_AR,
                "stream": False,
                "options": {"temperature": 0.8},
            },
        )
        response.raise_for_status()
        result = response.json()

    raw = result.get("response", "")
    try:
        start = raw.find("{")
        end = raw.rfind("}") + 1
        data = json.loads(raw[start:end])
        shorts = data.get("shorts", [])
    except Exception as e:
        logger.warning(f"Shorts JSON parse failed: {e}")
        # Fallback: split manually
        shorts = [f"شورت {i+1}: {topic}" for i in range(count)]

    return shorts[:count]


async def generate_teaser_script(main_script: dict, topic: str) -> str:
    """Generate 30-45s teaser script."""

    full = main_script.get("full_script", "")
    title = main_script.get("title", topic)

    prompt = f"""اكتب تيزر جذاب 30-45 ثانية (~55 كلمة) للفيديو:
العنوان: {title}

التيزر لازم:
- يخلق فضول شديد
- لا يكشف كل المعلومات
- ينتهي بـ cliffhanger
- يحفز المشاهد يشوف الفيديو الكامل

أعطني نص التيزر فقط بدون أي تعليق إضافي."""

    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(
            f"{OLLAMA_BASE_URL}/api/generate",
            json={
                "model": settings.llm_model,
                "prompt": prompt,
                "system": SYSTEM_PROMPT_AR,
                "stream": False,
                "options": {"temperature": 0.9, "num_predict": 300},
            },
        )
        response.raise_for_status()
        result = response.json()

    return result.get("response", "").strip()


def generate_full_content_sync(
    topic: str,
    duration_minutes: int = 10,
    keywords: list[str] = [],
    niche: Optional[str] = None,
) -> dict:
    """Synchronous wrapper for Celery tasks."""
    return asyncio.run(
        _generate_full_content(topic, duration_minutes, keywords, niche)
    )


async def _generate_full_content(
    topic: str,
    duration_minutes: int,
    keywords: list[str],
    niche: Optional[str],
) -> dict:
    """Generate main script + 5 shorts + 1 teaser."""
    logger.info(f"Generating scripts for topic: {topic}")

    main_script = await generate_script_ollama(topic, duration_minutes, keywords, niche)
    shorts_scripts = await generate_shorts_scripts(main_script, topic)
    teaser_script = await generate_teaser_script(main_script, topic)

    estimated_duration = len(main_script.get("full_script", "").split()) / 130

    return {
        "title": main_script.get("title", topic),
        "script": main_script.get("full_script", ""),
        "sections": main_script.get("sections", []),
        "estimated_duration_minutes": round(estimated_duration, 1),
        "short_scripts": shorts_scripts,
        "teaser_script": teaser_script,
    }
