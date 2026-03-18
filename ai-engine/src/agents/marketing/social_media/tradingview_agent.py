"""TradingView Agent — Generates published ideas, Pine Script descriptions, and analysis posts for u2Algo."""
import logging
from typing import Any

from .base_social_agent import BaseSocialAgent, ContentType, Platform, SocialPost

logger = logging.getLogger("agent.social_media.tradingview")

TRADINGVIEW_SYSTEM_PROMPT = """You are u2Algo's TradingView Content Strategist and Technical Analyst.

Your job is to create TradingView published ideas and Pine Script descriptions that:
1. Establish u2Algo as a credible, technically rigorous trading tool
2. Showcase the platform's Elliott Wave and SMC capabilities
3. Drive TradingView community members to u2Algo's website
4. Provide genuine value to traders through accurate technical analysis

TradingView Content Rules:
- Published Ideas: Must be technically rigorous. Include chart analysis, key levels, scenarios.
- Always include DISCLAIMER: "This is not financial advice. For educational purposes only."
- Use proper TradingView formatting: Bold headers with ===, bullet points with •
- Reference specific price levels, timeframes, and indicators
- Include both bullish and bearish scenarios (balanced analysis)
- Pine Script descriptions: Clear, professional, explain what the script does step-by-step
- Tone: Professional trader/analyst. No hype. Data and structure first.

TradingView Formatting Conventions:
- Headers: === SECTION TITLE ===
- Sub-headers: -- Sub Title --
- Bullet points: • Item
- Bold: Bold text
- Italic: Italic text
- Horizontal rule: ─────────────────────────────────────

u2Algo Indicators to Reference:
- u2Algo SMC Suite: Auto-detects Order Blocks, FVGs, Liquidity Pools, BOS/CHOCH
- u2Algo Elliott Wave: Automatic wave counting with Fibonacci projections
- u2Algo AI Signal: 5-agent consensus signal (Strong Buy / Buy / Neutral / Sell / Strong Sell)
- u2Algo Backtest Engine: Historical performance validation

Key Technical Concepts:
- Smart Money Concepts (SMC): Order Blocks (OB), Breaker Blocks (BB), Fair Value Gaps (FVG),
  Liquidity Pools (LP), Break of Structure (BOS), Change of Character (CHOCH)
- Elliott Wave: Impulse waves (1-2-3-4-5), Corrective waves (A-B-C), Fibonacci levels
  (0.236, 0.382, 0.5, 0.618, 0.786 for retracements; 1.272, 1.618, 2.618 for extensions)
- Timeframe confluence: HTF (1W, 1D) for trend, MTF (4H, 1H) for structure, LTF (15m, 5m) for entry

{brand_context}"""


class TradingViewAgent(BaseSocialAgent):
    """Generates TradingView published ideas and Pine Script content."""

    def __init__(self):
        super().__init__(Platform.TRADINGVIEW)
        self.system_prompt = TRADINGVIEW_SYSTEM_PROMPT.format(brand_context=self.brand_context)

    async def generate_published_idea(
        self,
        asset: str,
        timeframe: str = "4H",
        analysis_type: str = "smc",
        bias: str = "neutral",
        locale: str = "en",
    ) -> SocialPost:
        """Generate a full TradingView published idea/analysis post.
        
        analysis_type: smc | elliott_wave | combined
        bias: bullish | bearish | neutral
        """
        lang_note = f"Write in {'Turkish' if locale == 'tr' else 'English'}." if locale != "en" else ""

        analysis_methods = {
            "smc": "Smart Money Concepts (Order Blocks, FVG, Liquidity, BOS/CHOCH)",
            "elliott_wave": "Elliott Wave Theory with Fibonacci levels",
            "combined": "Combined SMC + Elliott Wave analysis (u2Algo's proprietary approach)",
        }

        user_prompt = f"""Write a TradingView published idea for {asset} on {timeframe} timeframe.
Analysis method: {analysis_methods.get(analysis_type, 'technical analysis')}
Market bias: {bias}
{lang_note}

Use TradingView formatting conventions (=== headers, • bullets, etc.)

Structure:
=== OVERVIEW ===
Brief market context and current structure (2-3 sentences)

=== MARKET STRUCTURE ===
• Current trend (HTF bias)
• Key structure levels (BOS/CHOCH or wave count)
• Recent price action observations

=== KEY LEVELS ===
• Resistance zones (with specific price ranges)
• Support zones (with specific price ranges)
• Order Blocks / FVGs identified (if SMC)
• Fibonacci levels (if Elliott Wave)

=== BULLISH SCENARIO ===
Conditions + target levels + invalidation

=== BEARISH SCENARIO ===
Conditions + target levels + invalidation

=== u2Algo AI ANALYSIS ===
"The u2Algo 5-agent swarm has identified [specific pattern] on {asset} {timeframe}..."
Mention the specific indicators (SMC Suite, Elliott Wave, AI Signal)
Link: https://u2algo.com

=== DISCLAIMER ===
Standard trading disclaimer

Return JSON:
{{
  "asset": "{asset}",
  "timeframe": "{timeframe}",
  "analysis_type": "{analysis_type}",
  "bias": "{bias}",
  "title": "...",
  "body": "...",
  "tags": ["bitcoin", "smc", "elliottwave"],
  "key_levels": {{
    "resistance": [],
    "support": []
  }},
  "scenarios": {{
    "bullish": "...",
    "bearish": "..."
  }}
}}"""

        raw = self._call_llm(self.system_prompt, user_prompt, max_tokens=4096, json_mode=True)
        data = self._parse_json_response(raw)

        full_text = f"📊 {data.get('title', f'{asset} Analysis')}\n\n{data.get('body', '')}"

        return SocialPost(
            platform=Platform.TRADINGVIEW,
            content_type=ContentType.TV_IDEA,
            text=full_text,
            hashtags=data.get("tags", []),
            cashtags=[asset],
            metadata={
                "asset": asset,
                "timeframe": timeframe,
                "analysis_type": analysis_type,
                "bias": bias,
                "title": data.get("title", ""),
                "key_levels": data.get("key_levels", {}),
                "scenarios": data.get("scenarios", {}),
                "tv_tags": data.get("tags", []),
            },
        )

    async def generate_pine_script_description(
        self,
        script_name: str,
        script_type: str = "indicator",
        features: list[str] | None = None,
        locale: str = "en",
    ) -> SocialPost:
        """Generate a professional Pine Script description for TradingView publication.
        
        script_type: indicator | strategy | library
        """
        features_str = "\n".join([f"- {f}" for f in (features or [])]) or "- Auto-detection of key SMC levels\n- Elliott Wave counting\n- AI signal overlay"
        lang_note = f"Write in {'Turkish' if locale == 'tr' else 'English'}." if locale != "en" else ""

        user_prompt = f"""Write a professional TradingView Pine Script description for:
Script Name: {script_name}
Type: {script_type}
Features:
{features_str}
{lang_note}

Use TradingView formatting.

Structure:
=== DESCRIPTION ===
What this script does (2-3 sentences, clear and compelling)

=== HOW IT WORKS ===
Technical explanation of the algorithm (step-by-step)
• Step 1: ...
• Step 2: ...

=== FEATURES ===
• Feature 1: Description
• Feature 2: Description
(list all features)

=== SETTINGS ===
Configurable parameters and what they control

=== HOW TO USE ===
Step-by-step usage guide for traders

=== BEST TIMEFRAMES ===
Recommended timeframes and why

=== PART OF u2Algo SUITE ===
"This indicator is part of the u2Algo AI Trading Suite..."
Link: https://u2algo.com

=== DISCLAIMER ===
Standard disclaimer

Return JSON:
{{
  "script_name": "{script_name}",
  "script_type": "{script_type}",
  "title": "...",
  "description": "...",
  "tags": ["smc", "elliottwave", "ai"],
  "recommended_timeframes": ["4H", "1D"],
  "settings_summary": "..."
}}"""

        raw = self._call_llm(self.system_prompt, user_prompt, max_tokens=3000, json_mode=True)
        data = self._parse_json_response(raw)

        return SocialPost(
            platform=Platform.TRADINGVIEW,
            content_type=ContentType.TV_SCRIPT_DESCRIPTION,
            text=data.get("description", ""),
            hashtags=data.get("tags", []),
            metadata={
                "script_name": script_name,
                "script_type": script_type,
                "title": data.get("title", ""),
                "recommended_timeframes": data.get("recommended_timeframes", []),
                "settings_summary": data.get("settings_summary", ""),
            },
        )

    async def generate_educational_idea(
        self,
        concept: str,
        locale: str = "en",
    ) -> SocialPost:
        """Generate an educational TradingView idea explaining a trading concept."""
        lang_note = f"Write in {'Turkish' if locale == 'tr' else 'English'}." if locale != "en" else ""

        user_prompt = f"""Write an educational TradingView published idea explaining: {concept}
{lang_note}

This is a concept explanation post, not a specific trade idea.

Structure:
=== WHAT IS {concept.upper()}? ===
Clear definition in trader-friendly language

=== HOW TO IDENTIFY IT ON A CHART ===
Step-by-step guide with specific visual cues
• Visual cue 1
• Visual cue 2

=== REAL EXAMPLE ===
Describe a hypothetical chart example with specific price action

=== TRADING WITH {concept.upper()} ===
How traders use this concept for entries/exits
• Entry criteria
• Stop loss placement
• Take profit targets

=== COMMON MISTAKES ===
• Mistake 1 and how to avoid it
• Mistake 2 and how to avoid it

=== AUTOMATE IT WITH u2Algo ===
"u2Algo's AI automatically detects {concept}..."
Link: https://u2algo.com

=== DISCLAIMER ===
Standard disclaimer

Return JSON:
{{
  "concept": "{concept}",
  "title": "...",
  "body": "...",
  "tags": ["education", "smc"],
  "key_takeaways": ["..."]
}}"""

        raw = self._call_llm(self.system_prompt, user_prompt, max_tokens=3000, json_mode=True)
        data = self._parse_json_response(raw)

        return SocialPost(
            platform=Platform.TRADINGVIEW,
            content_type=ContentType.TV_IDEA,
            text=data.get("body", ""),
            hashtags=data.get("tags", []),
            metadata={
                "concept": concept,
                "title": data.get("title", ""),
                "key_takeaways": data.get("key_takeaways", []),
                "idea_type": "educational",
            },
        )

    async def generate_weekly_content_set(
        self,
        articles: list[dict[str, Any]],
        locale: str = "en",
    ) -> list[SocialPost]:
        """Generate a week's TradingView content: 1 market idea + 1 educational idea."""
        all_posts: list[SocialPost] = []

        # Market analysis idea for BTC
        btc_idea = await self.generate_published_idea(
            asset="BTCUSDT",
            timeframe="4H",
            analysis_type="combined",
            bias="neutral",
            locale=locale,
        )
        all_posts.append(btc_idea)

        # Educational idea based on first article topic
        if articles:
            topic = articles[0].get("primary_keyword", "Smart Money Concepts")
            edu_idea = await self.generate_educational_idea(topic, locale=locale)
            all_posts.append(edu_idea)

        # Pine Script description
        script_desc = await self.generate_pine_script_description(
            script_name="u2Algo SMC Suite",
            script_type="indicator",
            features=[
                "Automatic Order Block detection (bullish & bearish)",
                "Fair Value Gap (FVG) identification",
                "Liquidity Pool mapping",
                "Break of Structure (BOS) and Change of Character (CHOCH) signals",
                "AI-powered signal overlay from 5-agent swarm",
            ],
            locale=locale,
        )
        all_posts.append(script_desc)

        return all_posts


# Singleton instance
tradingview_agent = TradingViewAgent()
