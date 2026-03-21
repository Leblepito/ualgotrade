"""Localization Agent — Translates and localizes u2Algo content for 6 target languages."""
import json
import logging
from datetime import datetime, timezone
from typing import Any

import os

logger = logging.getLogger("agent.localization_agent")

SUPPORTED_LOCALES = {
    "en": {"name": "English", "rtl": False},
    "tr": {"name": "Turkish", "rtl": False},
    "th": {"name": "Thai", "rtl": False},
    "ar": {"name": "Arabic", "rtl": True},
    "ru": {"name": "Russian", "rtl": False},
    "zh": {"name": "Chinese (Simplified)", "rtl": False},
}

SYSTEM_PROMPT = """You are the Localization Specialist for u2Algo, an AI-powered algorithmic crypto trading platform.

Your job is to translate and culturally adapt content from English into target languages while:
1. Preserving all technical accuracy (Elliott Wave, SMC, trading terminology)
2. Adapting cultural references and idioms appropriately
3. Maintaining SEO value by using locally relevant keywords
4. Keeping MDX/Markdown formatting intact
5. Preserving all links, code blocks, and special characters

Technical Terms to Keep in English (do not translate):
- Elliott Wave, Fibonacci, SMC (Smart Money Concepts)
- Order Block, Breaker Block, Fair Value Gap (FVG), Liquidity Pool
- BOS (Break of Structure), CHOCH (Change of Character)
- USDT, BTC, ETH, Binance, API
- Backtest, Drawdown, Sharpe Ratio, Win Rate
- u2Algo (brand name — never translate)

For Arabic: Use Modern Standard Arabic (MSA) for formal content.
For Chinese: Use Simplified Chinese (zh-CN).
For Turkish: Use modern Turkish, avoid archaic terms.

Always maintain the exact MDX frontmatter structure, only translating the values (not the keys)."""


class LocalizationAgent:
    """Translates and localizes content into supported languages."""

    def __init__(self):
        self.client = None
        self.model = "gpt-4.1-mini"
        self.name = "localization_agent"
        self.version = "1.0.0"

    def _get_client(self):
        if self.client is None:
            api_key = os.environ.get("OPENAI_API_KEY", "")
            if not api_key:
                return None
            from openai import OpenAI
            self.client = OpenAI(api_key=api_key)
        return self.client

    async def translate_article(
        self,
        article: dict[str, Any],
        target_locale: str,
    ) -> dict[str, Any]:
        """Translate a full article into a target language."""
        if target_locale not in SUPPORTED_LOCALES:
            raise ValueError(f"Unsupported locale: {target_locale}. Supported: {list(SUPPORTED_LOCALES.keys())}")

        locale_info = SUPPORTED_LOCALES[target_locale]
        source_locale = article.get("locale", "en")

        if source_locale == target_locale:
            logger.info(f"Article already in {target_locale}, skipping translation")
            return article

        user_prompt = f"""Translate this u2Algo article from {SUPPORTED_LOCALES.get(source_locale, {}).get('name', 'English')} to {locale_info['name']}.

IMPORTANT:
- Keep all MDX frontmatter keys in English (only translate the values)
- Update the 'locale' field in frontmatter to '{target_locale}'
- Keep all Markdown/MDX formatting, links, and code blocks intact
- Do NOT translate technical terms listed in your instructions
- Adapt idioms and cultural references for {locale_info['name']} speakers
- Optimize for local SEO by using {locale_info['name']} search terms where appropriate
{"- This is a right-to-left language — ensure content flows correctly" if locale_info['rtl'] else ""}

Article to translate:
---
{article.get('content', '')}
---

Return ONLY the translated MDX content, starting with the frontmatter (---) block."""

        logger.info(f"Translating article '{article.get('title')}' to {target_locale}")

        response = self._get_client().chat.completions.create(
            model=self.model,
            max_tokens=8192,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
        )

        translated_content = response.choices[0].message.content

        return {
            **article,
            "locale": target_locale,
            "content": translated_content,
            "translated_from": source_locale,
            "translated_at": datetime.now(timezone.utc).isoformat(),
        }

    async def translate_all_locales(
        self,
        article: dict[str, Any],
        target_locales: list[str] | None = None,
    ) -> dict[str, dict[str, Any]]:
        """Translate an article into all supported locales (or a subset)."""
        source_locale = article.get("locale", "en")
        if target_locales is None:
            target_locales = [loc for loc in SUPPORTED_LOCALES if loc != source_locale]

        results = {source_locale: article}

        for locale in target_locales:
            try:
                translated = await self.translate_article(article, locale)
                results[locale] = translated
                logger.info(f"Successfully translated to {locale}")
            except Exception as e:
                logger.error(f"Failed to translate to {locale}: {e}")
                results[locale] = {"error": str(e), "locale": locale}

        return results

    async def translate_meta_tags(
        self,
        meta_tags: dict[str, str],
        target_locale: str,
    ) -> dict[str, str]:
        """Translate SEO meta tags for a page."""
        if target_locale not in SUPPORTED_LOCALES:
            raise ValueError(f"Unsupported locale: {target_locale}")

        locale_info = SUPPORTED_LOCALES[target_locale]

        user_prompt = f"""Translate these SEO meta tags to {locale_info['name']} ({target_locale}):

Title: {meta_tags.get('title', '')}
Description: {meta_tags.get('description', '')}
Keywords: {', '.join(meta_tags.get('keywords', []))}

Rules:
- Title: Keep under 60 characters in {locale_info['name']}
- Description: Keep under 160 characters in {locale_info['name']}
- Keywords: Translate AND add locally-relevant search terms
- Keep 'u2Algo' brand name as-is

Return JSON:
{{
  "title": "...",
  "description": "...",
  "keywords": ["...", "..."]
}}"""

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
localization_agent = LocalizationAgent()
