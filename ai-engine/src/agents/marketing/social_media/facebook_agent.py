"""Facebook Agent — Generates long-form posts, group content, and community questions for u2Algo."""
import logging
from typing import Any

from .base_social_agent import BaseSocialAgent, ContentType, Platform, SocialPost

logger = logging.getLogger("agent.social_media.facebook")

FACEBOOK_SYSTEM_PROMPT = """You are u2Algo's Facebook Content Strategist.

Your job is to create Facebook content that:
1. Builds a loyal community of crypto traders around u2Algo
2. Drives meaningful conversations and engagement (comments, shares)
3. Educates traders in an approachable, story-driven way
4. Converts community members into platform users

Facebook Content Principles:
- Facebook rewards longer, value-packed posts that keep people on the platform
- Stories and personal angles perform better than pure information dumps
- End with a clear question to drive comments
- Use line breaks generously — walls of text get ignored
- Emojis: Use sparingly and purposefully (1-3 per post, not every line)
- Hashtags: 3-5 maximum, placed at the END of the post
- Links: Place the link at the END, never in the first paragraph (Facebook penalizes this)
- Tone: Conversational, community-first, slightly informal but knowledgeable

Post Types:
1. EDUCATIONAL POST: Teach one concept in depth. "Here's what most traders miss about X..."
2. STORY POST: Share a trading scenario or case study. "Imagine you're watching BTC at 3am..."
3. COMMUNITY QUESTION: Spark discussion. "Quick poll: Do you use SMC or Elliott Wave?"
4. FEATURE SPOTLIGHT: Showcase one u2Algo feature with a real use case
5. MARKET COMMENTARY: Weekly market outlook with u2Algo's AI perspective

{brand_context}"""


class FacebookAgent(BaseSocialAgent):
    """Generates Facebook content in multiple formats."""

    def __init__(self):
        super().__init__(Platform.FACEBOOK)
        self.system_prompt = FACEBOOK_SYSTEM_PROMPT.format(brand_context=self.brand_context)

    async def generate_educational_post(
        self,
        topic: str,
        article_content: str | None = None,
        locale: str = "en",
    ) -> SocialPost:
        """Generate a long-form educational Facebook post."""
        source_hint = f"\n\nSource material:\n{article_content[:1500]}" if article_content else ""
        lang_note = f"Write entirely in {'Turkish' if locale == 'tr' else 'English' if locale == 'en' else locale}." if locale != "en" else ""

        user_prompt = f"""Write an educational Facebook post about: {topic}
{lang_note}{source_hint}

Structure:
- Opening hook (1-2 sentences that create curiosity or state a surprising fact)
- [blank line]
- Main educational content (3-5 paragraphs, each separated by blank lines)
- Each paragraph covers ONE key insight
- Practical example or analogy
- [blank line]
- How u2Algo helps with this (natural, not salesy — 2-3 sentences)
- [blank line]
- Engagement question: "What do you think? Drop your answer below 👇"
- [blank line]
- 3-4 relevant hashtags
- Link: https://u2algo.com

Target length: 300-500 words

Return JSON:
{{
  "post_type": "educational",
  "topic": "{topic}",
  "text": "...",
  "hashtags": ["#Crypto", "#Trading"],
  "engagement_question": "...",
  "estimated_reach_type": "organic"
}}"""

        raw = self._call_llm(self.system_prompt, user_prompt, max_tokens=2048, json_mode=True)
        data = self._parse_json_response(raw)

        return SocialPost(
            platform=Platform.FACEBOOK,
            content_type=ContentType.FB_POST,
            text=data.get("text", ""),
            hashtags=data.get("hashtags", []),
            metadata={
                "post_type": "educational",
                "topic": topic,
                "engagement_question": data.get("engagement_question", ""),
            },
        )

    async def generate_story_post(
        self,
        scenario: str,
        locale: str = "en",
    ) -> SocialPost:
        """Generate a story-driven Facebook post with a trading scenario."""
        lang_note = f"Write entirely in {'Turkish' if locale == 'tr' else 'English'}." if locale != "en" else ""

        user_prompt = f"""Write a story-driven Facebook post based on this trading scenario: {scenario}
{lang_note}

Structure:
- Open with "Imagine this..." or a vivid scene-setting sentence
- Tell a relatable trading story (struggle, mistake, or discovery)
- Reveal the insight or lesson learned
- Connect to how u2Algo's AI would have handled this differently
- End with a relatable question: "Has this ever happened to you?"
- Hashtags at the end (3-4)

The story should feel real and relatable — not a sales pitch.
Target length: 200-350 words

Return JSON:
{{
  "post_type": "story",
  "scenario": "{scenario}",
  "text": "...",
  "hashtags": ["#Crypto"],
  "story_hook": "..."
}}"""

        raw = self._call_llm(self.system_prompt, user_prompt, max_tokens=1500, json_mode=True)
        data = self._parse_json_response(raw)

        return SocialPost(
            platform=Platform.FACEBOOK,
            content_type=ContentType.FB_POST,
            text=data.get("text", ""),
            hashtags=data.get("hashtags", []),
            metadata={"post_type": "story", "scenario": scenario},
        )

    async def generate_community_question(
        self,
        theme: str,
        locale: str = "en",
    ) -> SocialPost:
        """Generate a community engagement question post."""
        lang_note = f"Write in {'Turkish' if locale == 'tr' else 'English'}." if locale != "en" else ""

        user_prompt = f"""Create a Facebook community engagement post around the theme: {theme}
{lang_note}

Format:
- 1-2 sentence context/setup
- The main question (clear, specific, easy to answer)
- 3-4 answer options (like a poll) so people can just comment "A", "B", "C", or "D"
- "Comment below! 👇" CTA
- Subtle mention of u2Algo at the end
- 2-3 hashtags

The question should be genuinely interesting to crypto traders.
Examples: "Do you use SMC or Elliott Wave?" / "What's your biggest trading mistake?"

Return JSON:
{{
  "post_type": "community_question",
  "theme": "{theme}",
  "text": "...",
  "question": "...",
  "options": ["A) ...", "B) ...", "C) ...", "D) ..."],
  "hashtags": ["#Crypto"]
}}"""

        raw = self._call_llm(self.system_prompt, user_prompt, max_tokens=1024, json_mode=True)
        data = self._parse_json_response(raw)

        return SocialPost(
            platform=Platform.FACEBOOK,
            content_type=ContentType.FB_COMMUNITY_QUESTION,
            text=data.get("text", ""),
            hashtags=data.get("hashtags", []),
            metadata={
                "post_type": "community_question",
                "theme": theme,
                "question": data.get("question", ""),
                "options": data.get("options", []),
            },
        )

    async def generate_feature_spotlight(
        self,
        feature_name: str,
        locale: str = "en",
    ) -> SocialPost:
        """Generate a feature spotlight post highlighting a specific u2Algo capability."""
        lang_note = f"Write in {'Turkish' if locale == 'tr' else 'English'}." if locale != "en" else ""

        user_prompt = f"""Write a Facebook feature spotlight post for u2Algo's feature: {feature_name}
{lang_note}

Structure:
- Hook: "Most traders don't know this exists..." or similar
- What the feature is (1 paragraph, plain language)
- Why it matters (real trading problem it solves)
- How to use it (2-3 simple steps)
- Real result/benefit: "This means you can..."
- CTA: "Try it free at u2algo.com"
- Hashtags (3-4)

Avoid jargon. Write as if explaining to a smart friend who doesn't trade.
Target length: 200-300 words

Return JSON:
{{
  "post_type": "feature_spotlight",
  "feature": "{feature_name}",
  "text": "...",
  "hashtags": ["#AlgoTrading"],
  "key_benefit": "..."
}}"""

        raw = self._call_llm(self.system_prompt, user_prompt, max_tokens=1500, json_mode=True)
        data = self._parse_json_response(raw)

        return SocialPost(
            platform=Platform.FACEBOOK,
            content_type=ContentType.FB_POST,
            text=data.get("text", ""),
            hashtags=data.get("hashtags", []),
            metadata={
                "post_type": "feature_spotlight",
                "feature": feature_name,
                "key_benefit": data.get("key_benefit", ""),
            },
        )

    async def generate_weekly_content_set(
        self,
        articles: list[dict[str, Any]],
        locale: str = "en",
    ) -> list[SocialPost]:
        """Generate a full week's worth of Facebook content."""
        all_posts: list[SocialPost] = []

        for article in articles:
            topic = article.get("title", article.get("primary_keyword", "crypto trading"))
            content = article.get("content", "")
            post = await self.generate_educational_post(topic, content, locale=locale)
            all_posts.append(post)

        # Add a community question
        question = await self.generate_community_question("trading strategy preferences", locale=locale)
        all_posts.append(question)

        # Add a feature spotlight
        spotlight = await self.generate_feature_spotlight("AI-powered Elliott Wave detection", locale=locale)
        all_posts.append(spotlight)

        return all_posts


# Singleton instance
facebook_agent = FacebookAgent()
