"""SEO Strategist Agent — Keyword research and content planning for u2Algo."""
import json
import logging
from datetime import datetime, timezone
from typing import Any

import os

logger = logging.getLogger("agent.seo_strategist")

SYSTEM_PROMPT = """You are the SEO Strategist for u2Algo, an AI-powered algorithmic crypto trading platform.

Your mission is to identify high-value keyword opportunities and create detailed content briefs that will:
1. Drive organic search traffic from crypto traders, algorithmic trading enthusiasts, and DeFi users.
2. Establish u2Algo as a thought leader in AI-powered trading, Elliott Wave analysis, and Smart Money Concepts (SMC).
3. Target users across 6 languages: English, Turkish, Thai, Arabic, Russian, and Chinese.

Platform Features to Highlight:
- 5-agent AI swarm (Alpha Scout, Technical Analyst, Risk Sentinel, etc.)
- Smart Money Concepts (Order Blocks, Breaker Blocks, Fair Value Gaps, Liquidity Pools)
- Elliott Wave Theory with automatic wave counting and Fibonacci targets
- Backtesting engine with equity curves and win-rate analysis
- Automated trading bots (Arbitrage, EW-SMC, Hedge)
- Education center with 3 age groups (Kids, Teen, Adult) and 50+ lessons

Target Audiences:
- Retail crypto traders (beginner to advanced)
- Algorithmic trading enthusiasts
- DeFi and Web3 users
- Students learning technical analysis

When generating a content plan, provide:
- Primary keyword (high search volume, moderate competition)
- Secondary keywords (3-5 related terms)
- Target audience segment
- Content angle (educational, comparison, how-to, news analysis)
- Estimated word count
- Key sections to cover
- Internal linking opportunities (to /indicators, /backtest, /pricing, /education)
- Call to action

Always respond in valid JSON format."""


class SEOStrategistAgent:
    """Generates weekly content plans and SEO briefs for u2Algo."""

    def __init__(self):
        self.client = None
        self.model = "gpt-4.1-mini"
        self.name = "seo_strategist"
        self.version = "1.0.0"

    def _get_client(self):
        if self.client is None:
            api_key = os.environ.get("OPENAI_API_KEY", "")
            if not api_key:
                return None
            from openai import OpenAI
            self.client = OpenAI(api_key=api_key)
        return self.client

    async def generate_weekly_plan(
        self,
        num_articles: int = 3,
        focus_topics: list[str] | None = None,
        target_locale: str = "en",
    ) -> dict[str, Any]:
        """Generate a weekly content plan with SEO briefs."""
        focus_str = ""
        if focus_topics:
            focus_str = f"\n\nFocus specifically on these topics: {', '.join(focus_topics)}"

        user_prompt = f"""Generate a weekly content plan for u2Algo with {num_articles} article briefs.
Target primary locale: {target_locale}
Current date: {datetime.now(timezone.utc).strftime('%Y-%m-%d')}
{focus_str}

Return a JSON object with this exact structure:
{{
  "week_of": "YYYY-MM-DD",
  "total_articles": {num_articles},
  "articles": [
    {{
      "id": "article-slug-here",
      "primary_keyword": "...",
      "secondary_keywords": ["...", "...", "..."],
      "title": "...",
      "target_audience": "...",
      "content_angle": "educational|comparison|how-to|news-analysis",
      "estimated_word_count": 1500,
      "sections": ["Introduction", "...", "...", "Conclusion"],
      "internal_links": ["/indicators", "/backtest"],
      "cta": "...",
      "seo_notes": "..."
    }}
  ]
}}"""

        logger.info(f"Generating weekly content plan: {num_articles} articles, locale={target_locale}")

        response = self._get_client().chat.completions.create(
            model=self.model,
            max_tokens=4096,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            response_format={"type": "json_object"},
        )

        raw_text = response.choices[0].message.content
        plan = json.loads(raw_text)
        logger.info(f"Generated plan with {len(plan.get('articles', []))} articles")
        return plan

    async def analyze_competitor_keywords(
        self, competitor_url: str
    ) -> dict[str, Any]:
        """Analyze a competitor's content strategy and identify keyword gaps."""
        user_prompt = f"""Analyze the SEO strategy of this competitor in the crypto trading platform space: {competitor_url}

Based on your knowledge of this competitor (or similar platforms like TradingView, Coinigy, 3Commas, Pionex),
identify keyword gaps that u2Algo could exploit.

Return a JSON object:
{{
  "competitor": "{competitor_url}",
  "their_strengths": ["..."],
  "keyword_gaps": [
    {{
      "keyword": "...",
      "monthly_searches_estimate": "high|medium|low",
      "difficulty": "high|medium|low",
      "opportunity": "..."
    }}
  ],
  "content_recommendations": ["..."]
}}"""

        response = self._get_client().chat.completions.create(
            model=self.model,
            max_tokens=2048,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            response_format={"type": "json_object"},
        )

        return json.loads(response.choices[0].message.content)

    async def generate_meta_tags(
        self, page_path: str, page_description: str, locale: str = "en"
    ) -> dict[str, str]:
        """Generate optimized meta tags for a specific page."""
        user_prompt = f"""Generate SEO-optimized meta tags for this u2Algo page:
Path: {page_path}
Description: {page_description}
Locale: {locale}

Return JSON:
{{
  "title": "...",
  "description": "...",
  "og_title": "...",
  "og_description": "...",
  "keywords": ["...", "...", "..."]
}}

Rules:
- Title: 50-60 characters, include primary keyword
- Description: 150-160 characters, include CTA
- Keywords: 5-8 relevant terms"""

        response = self._get_client().chat.completions.create(
            model=self.model,
            max_tokens=512,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            response_format={"type": "json_object"},
        )

        return json.loads(response.choices[0].message.content)


# Singleton instance
seo_strategist = SEOStrategistAgent()
