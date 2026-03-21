"""Content Creator Agent — Writes SEO-optimized articles and social media content for u2Algo."""
import json
import logging
import re
from datetime import datetime, timezone
from typing import Any

import os

logger = logging.getLogger("agent.content_creator")

SYSTEM_PROMPT = """You are the Content Creator for u2Algo, an AI-powered algorithmic crypto trading platform.

You write high-quality, technically accurate, and SEO-optimized content about:
- Cryptocurrency trading strategies (Elliott Wave, Smart Money Concepts, Technical Analysis)
- Algorithmic trading and AI-powered tools
- u2Algo platform features and tutorials
- Crypto market education for beginners to advanced traders

Writing Style:
- Professional yet accessible — avoid jargon without explanation
- Data-driven — include specific examples and numbers where possible
- Action-oriented — always guide the reader toward the next step
- Technically accurate — Elliott Wave and SMC details must be correct

u2Algo Platform Context:
- 5-agent AI swarm: Alpha Scout (trend), Technical Analyst (SMC+EW), Risk Sentinel (risk), PrimeOrchestrator (consensus), Quant Lab (optimization)
- Smart Money Concepts: Order Blocks, Breaker Blocks, Fair Value Gaps, Liquidity Pools, BOS/CHOCH
- Elliott Wave: Automatic wave counting, Fibonacci retracements (0.382, 0.5, 0.618, 0.786), extensions (1.618, 2.618)
- Backtesting: Historical data testing, win rate, max drawdown, Sharpe ratio, equity curves
- Bots: Arbitrage (funding rate), EW-SMC (Elliott Wave + Smart Money), Hedge (market neutral)
- Education: Kids (ages 8-12), Teen (13-17), Adult (18+), 50+ lessons, 5 mini-games
- Pricing: Free tier + Pro tier
- Supported exchanges: Binance (Futures)
- Languages: EN, TR, TH, AR, RU, ZH

Always output valid MDX (Markdown with optional JSX components) unless specified otherwise."""


class ContentCreatorAgent:
    """Creates SEO-optimized articles, blog posts, and social media content."""

    def __init__(self):
        self.client = None
        self.model = "gpt-4.1-mini"
        self.name = "content_creator"
        self.version = "1.0.0"

    def _get_client(self):
        if self.client is None:
            api_key = os.environ.get("OPENAI_API_KEY", "")
            if not api_key:
                return None
            from openai import OpenAI
            self.client = OpenAI(api_key=api_key)
        return self.client

    async def write_article(
        self,
        brief: dict[str, Any],
        locale: str = "en",
    ) -> dict[str, Any]:
        """Write a full SEO-optimized article based on a content brief."""
        sections_str = "\n".join([f"- {s}" for s in brief.get("sections", [])])
        internal_links = brief.get("internal_links", [])

        user_prompt = f"""Write a complete, SEO-optimized article for u2Algo based on this brief:

Title: {brief.get('title', 'Untitled')}
Primary Keyword: {brief.get('primary_keyword', '')}
Secondary Keywords: {', '.join(brief.get('secondary_keywords', []))}
Target Audience: {brief.get('target_audience', 'crypto traders')}
Content Angle: {brief.get('content_angle', 'educational')}
Target Word Count: {brief.get('estimated_word_count', 1500)}
Language: {locale}

Required Sections:
{sections_str}

Internal Links to Include: {', '.join(internal_links)}
CTA: {brief.get('cta', 'Start trading smarter with u2Algo — free to start.')}

SEO Notes: {brief.get('seo_notes', '')}

Requirements:
1. Write in {locale} language
2. Use MDX format with proper heading hierarchy (# for H1, ## for H2, ### for H3)
3. Include the primary keyword in the first 100 words, title, and at least one H2
4. Add a frontmatter block at the top with: title, description, date, tags, author, locale
5. Include a compelling introduction that hooks the reader
6. Each section should be 200-300 words minimum
7. End with a strong CTA linking to the u2Algo platform
8. Include at least 2 internal links naturally within the content

Return ONLY the MDX content, starting with the frontmatter (---) block."""

        logger.info(f"Writing article: '{brief.get('title')}' in {locale}")

        response = self._get_client().chat.completions.create(
            model=self.model,
            max_tokens=8192,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
        )

        mdx_content = response.choices[0].message.content
        slug = brief.get("id", self._generate_slug(brief.get("title", "article")))

        return {
            "slug": slug,
            "locale": locale,
            "title": brief.get("title", ""),
            "primary_keyword": brief.get("primary_keyword", ""),
            "content": mdx_content,
            "word_count": len(mdx_content.split()),
            "generated_at": datetime.now(timezone.utc).isoformat(),
        }

    async def write_social_media_thread(
        self,
        article: dict[str, Any],
        platform: str = "twitter",
    ) -> list[str]:
        """Convert an article into a social media thread."""
        char_limit = {"twitter": 280, "telegram": 4096, "linkedin": 3000}.get(platform, 280)
        num_posts = {"twitter": 8, "telegram": 3, "linkedin": 1}.get(platform, 8)

        user_prompt = f"""Convert this article into a {platform} thread/post.

Article Title: {article.get('title', '')}
Article Summary (first 500 chars): {article.get('content', '')[:500]}

Platform: {platform}
Character limit per post: {char_limit}
Number of posts: {num_posts}

Requirements:
- Start with a hook that grabs attention
- Include the key insights from the article
- Use relevant hashtags (for Twitter: #crypto #trading #AI #algorithmictrading)
- End with a CTA linking to u2Algo
- Number each tweet/post (1/{num_posts}, 2/{num_posts}, etc.)

Return a JSON array of strings, one per post:
["Post 1 text...", "Post 2 text...", ...]"""

        response = self._get_client().chat.completions.create(
            model=self.model,
            max_tokens=2048,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            response_format={"type": "json_object"},
        )

        raw_text = response.choices[0].message.content
        data = json.loads(raw_text)
        # Handle both {"posts": [...]} and direct array
        if isinstance(data, list):
            return data
        return data.get("posts", data.get("thread", []))

    async def write_email_newsletter(
        self,
        articles: list[dict[str, Any]],
        week_number: int | None = None,
    ) -> dict[str, str]:
        """Write a weekly email newsletter featuring recent articles."""
        article_summaries = "\n".join(
            [f"- {a.get('title', '')}: {a.get('content', '')[:200]}..." for a in articles]
        )

        user_prompt = f"""Write a weekly email newsletter for u2Algo traders.

Week: {week_number or datetime.now(timezone.utc).isocalendar()[1]}
Featured Articles:
{article_summaries}

Return JSON:
{{
  "subject": "...",
  "preview_text": "...",
  "html_body": "<html>...</html>"
}}

Newsletter should:
- Have an engaging subject line (50 chars max)
- Include a brief market update intro (2-3 sentences)
- Feature each article with a 2-sentence summary and "Read More" link
- End with a CTA to upgrade to Pro
- Use clean, mobile-friendly HTML"""

        response = self._get_client().chat.completions.create(
            model=self.model,
            max_tokens=4096,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            response_format={"type": "json_object"},
        )

        return json.loads(response.choices[0].message.content)

    def _generate_slug(self, title: str) -> str:
        """Generate a URL-friendly slug from a title."""
        slug = title.lower()
        slug = re.sub(r"[^a-z0-9\s-]", "", slug)
        slug = re.sub(r"\s+", "-", slug.strip())
        slug = re.sub(r"-+", "-", slug)
        return slug[:80]


# Singleton instance
content_creator = ContentCreatorAgent()
