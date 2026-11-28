"""
Research Service — DuckDuckGo + YouTube Data API
Gathers information for script generation
"""
import logging
import httpx
from typing import Optional
from duckduckgo_search import DDGS
from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)


class ResearchService:
    def __init__(self):
        self.ddgs = DDGS()

    async def search_web(self, query: str, max_results: int = 5) -> list[dict]:
        """Search DuckDuckGo and return results"""
        try:
            results = list(self.ddgs.text(query, max_results=max_results))
            return [
                {
                    "title": r.get("title", ""),
                    "url": r.get("href", ""),
                    "snippet": r.get("body", ""),
                }
                for r in results
            ]
        except Exception as e:
            logger.warning(f"DuckDuckGo search failed for '{query}': {e}")
            return []

    async def fetch_page_content(self, url: str, max_chars: int = 3000) -> str:
        """Fetch and clean text from a webpage"""
        try:
            async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
                headers = {"User-Agent": "Mozilla/5.0 (compatible; ResearchBot/1.0)"}
                r = await client.get(url, headers=headers)
                r.raise_for_status()
                soup = BeautifulSoup(r.text, "html.parser")
                # Remove scripts, styles, nav
                for tag in soup(["script", "style", "nav", "header", "footer", "aside"]):
                    tag.decompose()
                text = soup.get_text(separator=" ", strip=True)
                # Collapse whitespace
                import re
                text = re.sub(r"\s+", " ", text).strip()
                return text[:max_chars]
        except Exception as e:
            logger.warning(f"Failed to fetch {url}: {e}")
            return ""

    async def research_topic(self, topic: str, queries: list[str]) -> dict:
        """
        Full research pipeline for a topic
        Returns structured research data for the LLM
        """
        all_results = []

        for query in queries[:5]:  # limit to 5 queries
            results = await self.search_web(query, max_results=4)
            # Enrich top 2 results with page content
            for i, result in enumerate(results[:2]):
                if result.get("url"):
                    content = await self.fetch_page_content(result["url"])
                    result["full_content"] = content
            all_results.extend(results)

        # Deduplicate by URL
        seen_urls = set()
        unique_results = []
        for r in all_results:
            url = r.get("url", "")
            if url and url not in seen_urls:
                seen_urls.add(url)
                unique_results.append(r)

        research = {
            "topic": topic,
            "queries_used": queries,
            "sources_found": len(unique_results),
            "results": unique_results[:15],  # Cap at 15 sources
            "summary_points": self._extract_key_points(unique_results),
        }

        logger.info(f"Research complete for '{topic}': {len(unique_results)} sources")
        return research

    def _extract_key_points(self, results: list[dict]) -> list[str]:
        """Extract key snippet points from search results"""
        points = []
        for r in results:
            snippet = r.get("snippet", "").strip()
            if snippet and len(snippet) > 50:
                points.append(snippet)
        return points[:20]


research_service = ResearchService()
