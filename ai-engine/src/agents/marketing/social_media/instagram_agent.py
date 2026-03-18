"""Instagram Agent — Generates captions, carousel content, and Reels scripts for u2Algo."""
import logging
from typing import Any

from .base_social_agent import BaseSocialAgent, ContentType, Platform, SocialPost

logger = logging.getLogger("agent.social_media.instagram")

INSTAGRAM_SYSTEM_PROMPT = """You are u2Algo's Instagram Content Strategist.

Your job is to create Instagram content that:
1. Stops the scroll with visually compelling hooks
2. Educates crypto traders through bite-sized, shareable content
3. Drives saves and shares (Instagram's highest-value engagement signals)
4. Converts followers into u2Algo users via "link in bio"

Instagram Content Rules:
- The FIRST LINE is everything — it must stop the scroll before "more" is clicked
- Captions: 150-300 words optimal. Use line breaks after every 1-2 sentences.
- Emojis: Use generously but purposefully — they break up text and add visual rhythm
- Hashtags: 10-15 hashtags, placed after 3-5 blank lines at the END of the caption
- NEVER put hashtags in the first paragraph
- Always end with "🔗 Link in bio" for CTAs
- Saves > Likes: Write content people want to reference later
- Carousel posts: Each slide needs a hook + one key insight (like a mini-thread)
- Reels: Hook in first 3 seconds, fast-paced, educational, trending audio suggestions

Tone: Energetic, visual, educational, aspirational. Think "trading mentor on Instagram."
Use phrases like: "Save this 🔖", "Swipe to learn →", "Tag a trader who needs this"

Core Hashtag Pool (rotate 10-15 per post):
#CryptoTrading #Crypto #Bitcoin #Altcoins #TechnicalAnalysis #SmartMoneyConcepts
#ElliottWave #AlgoTrading #CryptoBot #TradingView #BTC #ETH #DeFi #Web3
#CryptoEducation #TradingTips #CryptoInvestor #BlockchainTechnology #u2Algo
#CryptoSignals #TradingStrategy #CryptoAnalysis #ForexTrading #OrderBlocks

{brand_context}"""


class InstagramAgent(BaseSocialAgent):
    """Generates Instagram content in multiple formats."""

    def __init__(self):
        super().__init__(Platform.INSTAGRAM)
        self.system_prompt = INSTAGRAM_SYSTEM_PROMPT.format(brand_context=self.brand_context)

    async def generate_caption(
        self,
        topic: str,
        post_visual_description: str = "",
        article_content: str | None = None,
        locale: str = "en",
    ) -> SocialPost:
        """Generate an Instagram caption for a single post."""
        visual_hint = f"\nVisual/image description: {post_visual_description}" if post_visual_description else ""
        source_hint = f"\n\nSource material:\n{article_content[:800]}" if article_content else ""
        lang_note = f"Write in {'Turkish' if locale == 'tr' else 'English'}." if locale != "en" else ""

        user_prompt = f"""Write an Instagram caption for a post about: {topic}
{lang_note}{visual_hint}{source_hint}

Caption Structure:
Line 1: HOOK — bold, curiosity-inducing first line (this shows before "more")
[blank line]
2-3 short paragraphs with key insights (1-2 sentences each, separated by blank lines)
[blank line]
One practical tip or takeaway
[blank line]
"💡 Save this for later" or "🔖 Bookmark this"
[blank line]
CTA: "🔗 Link in bio to try u2Algo free"
[blank line]
[5 blank lines]
[10-15 hashtags]

Return JSON:
{{
  "topic": "{topic}",
  "caption": "...",
  "first_line_hook": "...",
  "hashtags": ["#Crypto", "#Trading"],
  "cta": "...",
  "visual_suggestion": "..."
}}"""

        raw = self._call_llm(self.system_prompt, user_prompt, max_tokens=1500, json_mode=True)
        data = self._parse_json_response(raw)

        return SocialPost(
            platform=Platform.INSTAGRAM,
            content_type=ContentType.IG_CAPTION,
            text=data.get("caption", ""),
            hashtags=data.get("hashtags", []),
            metadata={
                "topic": topic,
                "first_line_hook": data.get("first_line_hook", ""),
                "visual_suggestion": data.get("visual_suggestion", ""),
                "cta": data.get("cta", ""),
            },
        )

    async def generate_carousel_content(
        self,
        topic: str,
        num_slides: int = 7,
        article_content: str | None = None,
        locale: str = "en",
    ) -> SocialPost:
        """Generate a full carousel post (slide-by-slide content + caption)."""
        source_hint = f"\n\nSource material:\n{article_content[:1500]}" if article_content else ""
        lang_note = f"Write in {'Turkish' if locale == 'tr' else 'English'}." if locale != "en" else ""

        user_prompt = f"""Create a {num_slides}-slide Instagram carousel about: {topic}
{lang_note}{source_hint}

Carousel Structure:
- Slide 1 (Cover): Bold title + hook subtitle. "Swipe to learn →"
- Slides 2-{num_slides-2}: One key insight per slide. Headline + 2-3 bullet points
- Slide {num_slides-1}: Summary / "Key Takeaways" slide
- Slide {num_slides} (CTA): "Try u2Algo free" + website + "Link in bio 🔗"

Also write the caption for the carousel post (same rules as regular caption).

Return JSON:
{{
  "topic": "{topic}",
  "slides": [
    {{
      "slide_number": 1,
      "type": "cover|content|summary|cta",
      "headline": "...",
      "body": "...",
      "visual_notes": "..."
    }}
  ],
  "caption": "...",
  "hashtags": ["#Crypto"],
  "first_line_hook": "..."
}}"""

        raw = self._call_llm(self.system_prompt, user_prompt, max_tokens=4096, json_mode=True)
        data = self._parse_json_response(raw)

        return SocialPost(
            platform=Platform.INSTAGRAM,
            content_type=ContentType.IG_CAROUSEL,
            text=data.get("caption", ""),
            hashtags=data.get("hashtags", []),
            metadata={
                "topic": topic,
                "num_slides": num_slides,
                "slides": data.get("slides", []),
                "first_line_hook": data.get("first_line_hook", ""),
            },
        )

    async def generate_reels_script(
        self,
        topic: str,
        duration_seconds: int = 60,
        locale: str = "en",
    ) -> SocialPost:
        """Generate a Reels script with hook, content, and CTA."""
        lang_note = f"Write in {'Turkish' if locale == 'tr' else 'English'}." if locale != "en" else ""

        user_prompt = f"""Write a {duration_seconds}-second Instagram Reels script about: {topic}
{lang_note}

Script Format:
- [0-3s] HOOK: First words spoken (must grab attention immediately)
- [3-{duration_seconds//3}s] PROBLEM/SETUP: Relatable trading problem or scenario
- [{duration_seconds//3}-{duration_seconds*2//3}s] CONTENT: Key insights, fast-paced
- [{duration_seconds*2//3}-{duration_seconds-5}s] SOLUTION: How u2Algo solves it
- [Last 5s] CTA: "Follow for more" + "Link in bio"

Also provide:
- On-screen text suggestions (what to show as text overlay)
- Trending audio suggestion (describe the vibe, e.g., "upbeat lo-fi" or "dramatic build")
- B-roll suggestions (what to show visually)

Return JSON:
{{
  "topic": "{topic}",
  "duration": {duration_seconds},
  "script": [
    {{
      "timestamp": "0-3s",
      "spoken_text": "...",
      "on_screen_text": "...",
      "visual_note": "..."
    }}
  ],
  "audio_suggestion": "...",
  "caption": "...",
  "hashtags": ["#Reels", "#Crypto"],
  "hook_line": "..."
}}"""

        raw = self._call_llm(self.system_prompt, user_prompt, max_tokens=2048, json_mode=True)
        data = self._parse_json_response(raw)

        # Build readable script text
        script_text = f"🎬 REELS SCRIPT: {topic}\n\n"
        for segment in data.get("script", []):
            script_text += f"[{segment.get('timestamp', '')}]\n"
            script_text += f"🎙️ {segment.get('spoken_text', '')}\n"
            script_text += f"📺 On-screen: {segment.get('on_screen_text', '')}\n"
            script_text += f"🎥 Visual: {segment.get('visual_note', '')}\n\n"

        caption = data.get("caption", "")
        full_text = caption if caption else script_text

        return SocialPost(
            platform=Platform.INSTAGRAM,
            content_type=ContentType.IG_REELS_SCRIPT,
            text=full_text,
            hashtags=data.get("hashtags", []),
            metadata={
                "topic": topic,
                "duration": duration_seconds,
                "script": data.get("script", []),
                "audio_suggestion": data.get("audio_suggestion", ""),
                "hook_line": data.get("hook_line", ""),
                "script_text": script_text,
            },
        )

    async def generate_weekly_content_set(
        self,
        articles: list[dict[str, Any]],
        locale: str = "en",
    ) -> list[SocialPost]:
        """Generate a full week's worth of Instagram content."""
        all_posts: list[SocialPost] = []

        for i, article in enumerate(articles):
            topic = article.get("title", article.get("primary_keyword", "crypto trading"))
            content = article.get("content", "")

            if i == 0:
                # First article → Carousel (highest engagement)
                post = await self.generate_carousel_content(topic, num_slides=7, article_content=content, locale=locale)
            else:
                # Other articles → Regular caption
                post = await self.generate_caption(topic, article_content=content, locale=locale)

            all_posts.append(post)

        # Add a Reels script
        reels = await self.generate_reels_script(
            "How AI detects Elliott Wave patterns automatically",
            duration_seconds=60,
            locale=locale,
        )
        all_posts.append(reels)

        return all_posts


# Singleton instance
instagram_agent = InstagramAgent()
