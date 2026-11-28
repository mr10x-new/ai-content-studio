"""
LLM Service — Ollama + Qwen2.5
Handles script generation in Arabic (Saudi dialect)
"""
import httpx
import json
import logging
from typing import AsyncIterator, Optional
from app.config import settings

logger = logging.getLogger(__name__)


class LLMService:
    def __init__(self):
        self.base_url = settings.ollama_url
        self.model = settings.llm_model

    async def is_available(self) -> bool:
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                r = await client.get(f"{self.base_url}/api/tags")
                return r.status_code == 200
        except Exception:
            return False

    async def generate(self, prompt: str, system: Optional[str] = None) -> str:
        """Generate text with Qwen2.5"""
        payload = {
            "model": self.model,
            "prompt": prompt,
            "stream": False,
            "options": {
                "temperature": settings.llm_temperature,
                "num_predict": settings.llm_max_tokens,
            }
        }
        if system:
            payload["system"] = system

        async with httpx.AsyncClient(timeout=300.0) as client:
            response = await client.post(
                f"{self.base_url}/api/generate",
                json=payload
            )
            response.raise_for_status()
            data = response.json()
            return data["response"]

    async def generate_script(self, topic: str, research: dict) -> dict:
        """
        Generate a full video script in Arabic (Saudi dialect)
        Returns structured JSON with title, sections, etc.
        """
        system_prompt = """أنت كاتب محتوى يوتيوب محترف متخصص في إنتاج محتوى عربي بالمنطقة السعودية.
أسلوبك: واضح، جذاب، مباشر، يستخدم اللهجة السعودية العامية بشكل طبيعي.
تكتب محتوى تعليمي ومسلي للمشاهد السعودي والخليجي.
دائماً ترجع بـ JSON صحيح فقط، بدون أي نص خارج الـ JSON."""

        research_summary = json.dumps(research, ensure_ascii=False, indent=2)

        prompt = f"""
اكتب سكريبت فيديو يوتيوب كامل عن: "{topic}"

البحث المتاح:
{research_summary}

اكتب السكريبت بالعربية الفصحى المبسطة مع لمسات من اللهجة السعودية.
المدة المستهدفة: 8-10 دقائق (حوالي 1200-1500 كلمة)

أرجع JSON بهذا التنسيق تحديداً:
{{
  "title": "عنوان جذاب للفيديو",
  "description": "وصف الفيديو لليوتيوب (150-200 كلمة)",
  "tags": ["تاق1", "تاق2", "تاق3"],
  "thumbnail_concept": "وصف الثامبنيل المقترح",
  "sections": [
    {{
      "type": "intro",
      "heading": "المقدمة",
      "content": "نص المقدمة كامل هنا...",
      "duration_seconds": 60,
      "visual_notes": "ملاحظات للصور والمشاهد"
    }},
    {{
      "type": "main",
      "heading": "عنوان القسم",
      "content": "محتوى القسم كامل...",
      "duration_seconds": 120,
      "visual_notes": "ملاحظات للمشاهد"
    }},
    {{
      "type": "conclusion",
      "heading": "الخلاصة",
      "content": "خلاصة الفيديو...",
      "duration_seconds": 60,
      "visual_notes": "ملاحظات"
    }}
  ],
  "shorts_hooks": [
    "جملة جذابة 1 لشورت مستقل",
    "جملة جذابة 2 لشورت مستقل",
    "جملة جذابة 3 لشورت مستقل",
    "جملة جذابة 4 لشورت مستقل",
    "جملة جذابة 5 لشورت مستقل"
  ],
  "teaser_hook": "جملة افتتاحية للشورت تيزر"
}}
"""
        raw = await self.generate(prompt, system_prompt)

        # Extract JSON from response
        try:
            # Try direct parse
            script = json.loads(raw)
        except json.JSONDecodeError:
            # Find JSON block
            start = raw.find("{")
            end = raw.rfind("}") + 1
            if start >= 0 and end > start:
                script = json.loads(raw[start:end])
            else:
                raise ValueError(f"Could not extract JSON from LLM response: {raw[:200]}")

        logger.info(f"✅ Script generated: {script.get('title')}, {len(script.get('sections', []))} sections")
        return script

    async def generate_research_queries(self, topic: str) -> list[str]:
        """Generate search queries for researching a topic"""
        prompt = f"""
للبحث عن معلومات عن الموضوع: "{topic}"

اقترح 5 استعلامات بحث باللغة العربية والإنجليزية للحصول على معلومات شاملة.
أرجع قائمة JSON فقط:
["استعلام 1", "استعلام 2", "query 3", "query 4", "استعلام 5"]
"""
        raw = await self.generate(prompt)
        try:
            queries = json.loads(raw.strip())
        except Exception:
            start = raw.find("[")
            end = raw.rfind("]") + 1
            queries = json.loads(raw[start:end])
        return queries

    async def generate_shorts_script(self, hook: str, main_script: dict) -> dict:
        """Generate a standalone Short script from a hook"""
        system = """أنت متخصص في كتابة يوتيوب شورتس بالعربية.
الشورت مدته 45-60 ثانية، جذاب من الثانية الأولى.
أرجع JSON فقط."""

        prompt = f"""
اكتب شورت يوتيوب مستقل عن هذه الفكرة: "{hook}"

السياق العام (من الفيديو الرئيسي): {main_script.get('title')}

أرجع JSON:
{{
  "title": "عنوان الشورت",
  "script": "نص الشورت كامل (45-60 ثانية، حوالي 150 كلمة)",
  "hook_line": "الجملة الأولى الجذابة جداً",
  "call_to_action": "نداء للعمل في النهاية"
}}
"""
        raw = await self.generate(prompt, system)
        try:
            return json.loads(raw)
        except Exception:
            start, end = raw.find("{"), raw.rfind("}") + 1
            return json.loads(raw[start:end])


llm_service = LLMService()
