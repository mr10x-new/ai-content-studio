"""
ComfyUI Service — SDXL image generation
Generates visuals for video sections
"""
import httpx
import logging
import asyncio
import json
import uuid
from pathlib import Path
from app.config import settings

logger = logging.getLogger(__name__)


# Base SDXL workflow template for ComfyUI
SDXL_WORKFLOW = {
    "3": {
        "class_type": "KSampler",
        "inputs": {
            "cfg": 7,
            "denoise": 1,
            "latent_image": ["5", 0],
            "model": ["4", 0],
            "negative": ["7", 0],
            "positive": ["6", 0],
            "sampler_name": "euler",
            "scheduler": "normal",
            "seed": 0,
            "steps": 20,
        },
    },
    "4": {
        "class_type": "CheckpointLoaderSimple",
        "inputs": {"ckpt_name": "sd_xl_base_1.0.safetensors"},
    },
    "5": {
        "class_type": "EmptyLatentImage",
        "inputs": {"batch_size": 1, "height": 1024, "width": 1024},
    },
    "6": {
        "class_type": "CLIPTextEncode",
        "inputs": {"clip": ["4", 1], "text": "POSITIVE_PROMPT"},
    },
    "7": {
        "class_type": "CLIPTextEncode",
        "inputs": {
            "clip": ["4", 1],
            "text": "text, watermark, blurry, ugly, low quality, nsfw",
        },
    },
    "8": {
        "class_type": "VAEDecode",
        "inputs": {"samples": ["3", 0], "vae": ["4", 2]},
    },
    "9": {
        "class_type": "SaveImage",
        "inputs": {"filename_prefix": "studio", "images": ["8", 0]},
    },
}


class ComfyUIService:
    def __init__(self):
        self.base_url = settings.comfyui_url
        self.client_id = str(uuid.uuid4())

    async def is_available(self) -> bool:
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                r = await client.get(f"{self.base_url}/system_stats")
                return r.status_code == 200
        except Exception:
            return False

    async def generate_image(
        self,
        prompt: str,
        output_path: str,
        negative_prompt: str = "",
        width: int = 1024,
        height: int = 1024,
        steps: int = 20,
        seed: int = -1,
    ) -> str:
        """Generate a single image via ComfyUI SDXL"""
        import random
        if seed == -1:
            seed = random.randint(0, 2**32 - 1)

        workflow = json.loads(json.dumps(SDXL_WORKFLOW))  # deep copy
        workflow["6"]["inputs"]["text"] = prompt
        if negative_prompt:
            workflow["7"]["inputs"]["text"] = negative_prompt
        workflow["5"]["inputs"]["width"] = width
        workflow["5"]["inputs"]["height"] = height
        workflow["3"]["inputs"]["seed"] = seed
        workflow["3"]["inputs"]["steps"] = steps

        # Queue the prompt
        async with httpx.AsyncClient(timeout=30.0) as client:
            r = await client.post(
                f"{self.base_url}/prompt",
                json={"prompt": workflow, "client_id": self.client_id},
            )
            r.raise_for_status()
            prompt_id = r.json()["prompt_id"]

        # Poll for completion
        image_data = await self._wait_for_image(prompt_id)

        if image_data:
            Path(output_path).parent.mkdir(parents=True, exist_ok=True)
            with open(output_path, "wb") as f:
                f.write(image_data)
            logger.info(f"✅ Image generated: {output_path}")
            return output_path
        else:
            raise RuntimeError(f"ComfyUI failed to generate image for prompt: {prompt[:80]}")

    async def _wait_for_image(self, prompt_id: str, timeout: int = 300) -> bytes | None:
        """Poll ComfyUI until the image is ready"""
        start = asyncio.get_event_loop().time()
        async with httpx.AsyncClient(timeout=10.0) as client:
            while True:
                elapsed = asyncio.get_event_loop().time() - start
                if elapsed > timeout:
                    logger.error(f"ComfyUI timeout for prompt {prompt_id}")
                    return None

                await asyncio.sleep(2.0)

                # Check queue
                r = await client.get(f"{self.base_url}/history/{prompt_id}")
                if r.status_code != 200:
                    continue

                history = r.json()
                if prompt_id not in history:
                    continue

                outputs = history[prompt_id].get("outputs", {})
                for node_id, node_output in outputs.items():
                    images = node_output.get("images", [])
                    if images:
                        img_info = images[0]
                        # Download the image
                        img_r = await client.get(
                            f"{self.base_url}/view",
                            params={
                                "filename": img_info["filename"],
                                "subfolder": img_info.get("subfolder", ""),
                                "type": img_info.get("type", "output"),
                            },
                        )
                        if img_r.status_code == 200:
                            return img_r.content
        return None

    async def generate_section_images(
        self,
        sections: list[dict],
        job_id: str,
        output_dir: str,
        progress_callback=None,
    ) -> list[dict]:
        """
        Generate one image per script section
        Returns list of {section_index, image_path}
        """
        images_dir = Path(output_dir) / job_id / "images"
        images_dir.mkdir(parents=True, exist_ok=True)

        results = []
        base_style = (
            "cinematic, high quality, 8k, detailed, professional photography, "
            "arabic style, middle east aesthetic"
        )

        for i, section in enumerate(sections):
            if progress_callback:
                pct = int(20 + (i / len(sections)) * 30)
                await progress_callback(pct, f"توليد صورة القسم {i+1}/{len(sections)}")

            visual_notes = section.get("visual_notes", "")
            heading = section.get("heading", "")
            prompt = f"{heading}. {visual_notes}. {base_style}"

            image_path = str(images_dir / f"section_{i:02d}.png")

            try:
                await self.generate_image(prompt, image_path, width=1920, height=1080)
                results.append({"section_index": i, "image_path": image_path})
            except Exception as e:
                logger.warning(f"Image gen failed for section {i}: {e}")
                # Fallback: use placeholder (black image via ffmpeg later)
                results.append({"section_index": i, "image_path": ""})

        return results

    async def generate_thumbnail(
        self,
        concept: str,
        job_id: str,
        output_dir: str,
    ) -> str:
        """Generate YouTube thumbnail (1280x720)"""
        images_dir = Path(output_dir) / job_id / "images"
        images_dir.mkdir(parents=True, exist_ok=True)
        output_path = str(images_dir / "thumbnail.png")

        prompt = (
            f"{concept}, youtube thumbnail style, eye-catching, "
            f"vivid colors, high contrast, professional, 4k"
        )

        try:
            await self.generate_image(
                prompt, output_path, width=1280, height=720
            )
        except Exception as e:
            logger.warning(f"Thumbnail generation failed: {e}")
            return ""

        return output_path


comfyui_service = ComfyUIService()
