"""u2Algo Social Media Agent Swarm.

Platform agents:
- TwitterAgent: X/Twitter threads, tweets, market analysis
- FacebookAgent: Long-form posts, stories, community questions
- InstagramAgent: Captions, carousels, Reels scripts
- TradingViewAgent: Published ideas, Pine Script descriptions

Orchestration:
- SocialMediaOrchestrator: Coordinates all agents for weekly content cycles
"""
from .base_social_agent import (
    BaseSocialAgent,
    ContentType,
    Platform,
    SocialMediaBundle,
    SocialPost,
    U2ALGO_BRAND_CONTEXT,
)
from .facebook_agent import facebook_agent, FacebookAgent
from .instagram_agent import instagram_agent, InstagramAgent
from .social_orchestrator import social_orchestrator, SocialMediaOrchestrator
from .tradingview_agent import tradingview_agent, TradingViewAgent
from .twitter_agent import twitter_agent, TwitterAgent

__all__ = [
    "BaseSocialAgent",
    "ContentType",
    "Platform",
    "SocialMediaBundle",
    "SocialPost",
    "U2ALGO_BRAND_CONTEXT",
    "TwitterAgent",
    "twitter_agent",
    "FacebookAgent",
    "facebook_agent",
    "InstagramAgent",
    "instagram_agent",
    "TradingViewAgent",
    "tradingview_agent",
    "SocialMediaOrchestrator",
    "social_orchestrator",
]
