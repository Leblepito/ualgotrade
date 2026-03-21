"""Base Social Media Agent — shared capabilities and data models for all platform agents."""
import json
import logging
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import Any

import os

logger = logging.getLogger("agent.social_media.base")


class Platform(str, Enum):
    TWITTER = "twitter"
    FACEBOOK = "facebook"
    INSTAGRAM = "instagram"
    TRADINGVIEW = "tradingview"


class ContentType(str, Enum):
    # Twitter
    TWEET = "tweet"
    THREAD = "thread"
    MARKET_ANALYSIS_TWEET = "market_analysis_tweet"
    # Facebook
    FB_POST = "fb_post"
    FB_GROUP_POST = "fb_group_post"
    FB_COMMUNITY_QUESTION = "fb_community_question"
    # Instagram
    IG_CAPTION = "ig_caption"
    IG_CAROUSEL = "ig_carousel"
    IG_REELS_SCRIPT = "ig_reels_script"
    # TradingView
    TV_IDEA = "tv_idea"
    TV_SCRIPT_DESCRIPTION = "tv_script_description"
    TV_COMMENT = "tv_comment"


@dataclass
class SocialPost:
    """Represents a single social media post for any platform."""
    platform: Platform
    content_type: ContentType
    text: str
    hashtags: list[str] = field(default_factory=list)
    cashtags: list[str] = field(default_factory=list)
    emojis_used: list[str] = field(default_factory=list)
    char_count: int = 0
    metadata: dict[str, Any] = field(default_factory=dict)
    generated_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

    def to_dict(self) -> dict[str, Any]:
        return {
            "platform": self.platform.value,
            "content_type": self.content_type.value,
            "text": self.text,
            "hashtags": self.hashtags,
            "cashtags": self.cashtags,
            "char_count": len(self.text),
            "metadata": self.metadata,
            "generated_at": self.generated_at,
        }


@dataclass
class SocialMediaBundle:
    """A complete set of social media content derived from one source article/topic."""
    source_topic: str
    source_slug: str | None
    locale: str
    posts: dict[str, Any] = field(default_factory=dict)  # platform -> list[SocialPost]
    generated_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

    def add_posts(self, platform: Platform, posts: list[SocialPost]) -> None:
        self.posts[platform.value] = [p.to_dict() for p in posts]

    def to_dict(self) -> dict[str, Any]:
        return {
            "source_topic": self.source_topic,
            "source_slug": self.source_slug,
            "locale": self.locale,
            "generated_at": self.generated_at,
            "posts": self.posts,
        }


# ─── Shared context about u2Algo for all social agents ───────────────────────

U2ALGO_BRAND_CONTEXT = """
u2Algo Brand & Platform Context:
- Product: AI-powered algorithmic crypto trading platform
- Tagline: "Trade Smarter with AI"
- Website: https://u2algo.com
- Key Features:
  * 5-agent AI swarm: Alpha Scout, Technical Analyst, Risk Sentinel, PrimeOrchestrator, Quant Lab
  * Smart Money Concepts (SMC): Order Blocks, Breaker Blocks, Fair Value Gaps (FVG), Liquidity Pools, BOS/CHOCH
  * Elliott Wave Theory: Automatic wave counting, Fibonacci targets (0.382, 0.5, 0.618, 0.786, 1.618, 2.618)
  * Backtesting engine: Win rate, max drawdown, Sharpe ratio, equity curves
  * Automated bots: Arbitrage (funding rate), EW-SMC, Hedge (market neutral)
  * Education center: Kids (8-12), Teen (13-17), Adult (18+), 50+ lessons, 5 mini-games
  * Pricing: Free tier + Pro tier
  * Exchange: Binance Futures
- Target Audience: Retail crypto traders (beginner to advanced), algorithmic trading enthusiasts, DeFi/Web3 users
- Languages: EN, TR, TH, AR, RU, ZH
- Brand Voice: Confident, data-driven, educational, accessible (not overly technical)
- Brand Colors: Dark theme, neon green accents (for visual descriptions)
"""


class BaseSocialAgent:
    """Base class for all platform-specific social media agents."""

    def __init__(self, platform: Platform):
        self.client = None
        self.model = "gpt-4.1-mini"
        self.platform = platform
        self.name = f"social_agent_{platform.value}"
        self.version = "1.0.0"
        self.brand_context = U2ALGO_BRAND_CONTEXT

    def _get_client(self):
        if self.client is None:
            api_key = os.environ.get("OPENAI_API_KEY", "")
            if not api_key:
                return None
            from openai import OpenAI
            self.client = OpenAI(api_key=api_key)
        return self.client

    def _parse_json_response(self, text: str) -> Any:
        """Safely parse JSON from LLM response."""
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            # Try to extract JSON from markdown code blocks
            import re
            match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text)
            if match:
                return json.loads(match.group(1))
            raise

    def _call_llm(self, system_prompt: str, user_prompt: str, max_tokens: int = 4096, json_mode: bool = False) -> str:
        """Make a synchronous LLM call."""
        kwargs: dict[str, Any] = {
            "model": self.model,
            "max_tokens": max_tokens,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}

        response = self._get_client().chat.completions.create(**kwargs)
        return response.choices[0].message.content
