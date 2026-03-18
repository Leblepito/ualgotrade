"""Social Media Orchestrator — Coordinates all platform agents to produce a complete weekly content bundle."""
import json
import logging
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .base_social_agent import Platform, SocialMediaBundle, SocialPost
from .twitter_agent import twitter_agent
from .facebook_agent import facebook_agent
from .instagram_agent import instagram_agent
from .tradingview_agent import tradingview_agent

logger = logging.getLogger("agent.social_media.orchestrator")


class SocialMediaOrchestrator:
    """Coordinates all social media agents to produce a complete weekly content bundle.
    
    Workflow:
    1. Receive articles from the Marketing Orchestrator
    2. Distribute to each platform agent
    3. Collect all posts into a SocialMediaBundle
    4. Save to docs/marketing/social/ and frontend/content/social/
    """

    def __init__(self):
        self.name = "social_media_orchestrator"
        self.version = "1.0.0"
        self.agents = {
            Platform.TWITTER: twitter_agent,
            Platform.FACEBOOK: facebook_agent,
            Platform.INSTAGRAM: instagram_agent,
            Platform.TRADINGVIEW: tradingview_agent,
        }

    async def run_weekly_social_cycle(
        self,
        articles: list[dict[str, Any]],
        locale: str = "en",
        platforms: list[str] | None = None,
        include_market_analysis: bool = True,
    ) -> dict[str, Any]:
        """Run a full weekly social media content production cycle.
        
        Args:
            articles: List of article dicts from ContentCreatorAgent
            locale: Primary language for content
            platforms: List of platform names to include (default: all)
            include_market_analysis: Whether to include BTC/ETH market analysis posts
        
        Returns:
            Complete social media bundle as dict
        """
        start_time = datetime.now(timezone.utc)
        target_platforms = platforms or [p.value for p in Platform]

        logger.info(f"Starting weekly social cycle | locale={locale} | platforms={target_platforms}")

        bundle = SocialMediaBundle(
            source_topic=articles[0].get("title", "u2Algo Weekly") if articles else "u2Algo Weekly",
            source_slug=articles[0].get("slug") if articles else None,
            locale=locale,
        )

        results: dict[str, Any] = {
            "started_at": start_time.isoformat(),
            "locale": locale,
            "platforms": {},
            "total_posts": 0,
            "errors": [],
        }

        # ── Twitter / X ──────────────────────────────────────────────────────
        if "twitter" in target_platforms:
            try:
                logger.info("Generating Twitter content...")
                twitter_posts: list[SocialPost] = []

                # Thread from first article
                if articles:
                    thread = await twitter_agent.generate_thread(
                        topic=articles[0].get("title", "crypto trading"),
                        article_content=articles[0].get("content", ""),
                        num_tweets=7,
                        locale=locale,
                    )
                    twitter_posts.extend(thread)

                # Single tweets from remaining articles
                for article in articles[1:]:
                    tweet = await twitter_agent.generate_single_tweet(
                        topic=article.get("title", ""),
                        tweet_type="educational",
                        locale=locale,
                    )
                    twitter_posts.append(tweet)

                # Market analysis thread (BTC)
                if include_market_analysis:
                    btc_analysis = await twitter_agent.generate_market_analysis_tweet(
                        asset="BTC", timeframe="4H", analysis_type="combined", locale=locale
                    )
                    twitter_posts.extend(btc_analysis)

                # Engagement question
                question = await twitter_agent.generate_single_tweet(
                    "your preferred crypto trading strategy",
                    tweet_type="engagement_question",
                    locale=locale,
                )
                twitter_posts.append(question)

                bundle.add_posts(Platform.TWITTER, twitter_posts)
                results["platforms"]["twitter"] = {
                    "status": "success",
                    "post_count": len(twitter_posts),
                    "types": self._count_types(twitter_posts),
                }
                results["total_posts"] += len(twitter_posts)
                logger.info(f"Twitter: {len(twitter_posts)} posts generated")

            except Exception as e:
                logger.error(f"Twitter generation failed: {e}")
                results["platforms"]["twitter"] = {"status": "error", "error": str(e)}
                results["errors"].append(f"twitter: {e}")

        # ── Facebook ─────────────────────────────────────────────────────────
        if "facebook" in target_platforms:
            try:
                logger.info("Generating Facebook content...")
                fb_posts: list[SocialPost] = []

                for article in articles:
                    post = await facebook_agent.generate_educational_post(
                        topic=article.get("title", ""),
                        article_content=article.get("content", ""),
                        locale=locale,
                    )
                    fb_posts.append(post)

                # Story post
                story = await facebook_agent.generate_story_post(
                    scenario="A trader misses a perfect Elliott Wave entry because they didn't see the Order Block",
                    locale=locale,
                )
                fb_posts.append(story)

                # Community question
                question = await facebook_agent.generate_community_question(
                    theme="trading strategies and tools",
                    locale=locale,
                )
                fb_posts.append(question)

                # Feature spotlight
                spotlight = await facebook_agent.generate_feature_spotlight(
                    feature_name="AI-powered backtesting engine",
                    locale=locale,
                )
                fb_posts.append(spotlight)

                bundle.add_posts(Platform.FACEBOOK, fb_posts)
                results["platforms"]["facebook"] = {
                    "status": "success",
                    "post_count": len(fb_posts),
                    "types": self._count_types(fb_posts),
                }
                results["total_posts"] += len(fb_posts)
                logger.info(f"Facebook: {len(fb_posts)} posts generated")

            except Exception as e:
                logger.error(f"Facebook generation failed: {e}")
                results["platforms"]["facebook"] = {"status": "error", "error": str(e)}
                results["errors"].append(f"facebook: {e}")

        # ── Instagram ────────────────────────────────────────────────────────
        if "instagram" in target_platforms:
            try:
                logger.info("Generating Instagram content...")
                ig_posts: list[SocialPost] = []

                # Carousel from first article (highest engagement format)
                if articles:
                    carousel = await instagram_agent.generate_carousel_content(
                        topic=articles[0].get("title", ""),
                        num_slides=7,
                        article_content=articles[0].get("content", ""),
                        locale=locale,
                    )
                    ig_posts.append(carousel)

                # Regular captions for other articles
                for article in articles[1:]:
                    caption = await instagram_agent.generate_caption(
                        topic=article.get("title", ""),
                        article_content=article.get("content", ""),
                        locale=locale,
                    )
                    ig_posts.append(caption)

                # Reels script
                reels = await instagram_agent.generate_reels_script(
                    topic="How u2Algo's AI detects Elliott Wave patterns in real-time",
                    duration_seconds=60,
                    locale=locale,
                )
                ig_posts.append(reels)

                bundle.add_posts(Platform.INSTAGRAM, ig_posts)
                results["platforms"]["instagram"] = {
                    "status": "success",
                    "post_count": len(ig_posts),
                    "types": self._count_types(ig_posts),
                }
                results["total_posts"] += len(ig_posts)
                logger.info(f"Instagram: {len(ig_posts)} posts generated")

            except Exception as e:
                logger.error(f"Instagram generation failed: {e}")
                results["platforms"]["instagram"] = {"status": "error", "error": str(e)}
                results["errors"].append(f"instagram: {e}")

        # ── TradingView ───────────────────────────────────────────────────────
        if "tradingview" in target_platforms:
            try:
                logger.info("Generating TradingView content...")
                tv_posts: list[SocialPost] = []

                # BTC market analysis idea
                btc_idea = await tradingview_agent.generate_published_idea(
                    asset="BTCUSDT",
                    timeframe="4H",
                    analysis_type="combined",
                    bias="neutral",
                    locale=locale,
                )
                tv_posts.append(btc_idea)

                # Educational idea from article topic
                if articles:
                    topic = articles[0].get("primary_keyword", "Smart Money Concepts")
                    edu_idea = await tradingview_agent.generate_educational_idea(topic, locale=locale)
                    tv_posts.append(edu_idea)

                # Pine Script description
                script_desc = await tradingview_agent.generate_pine_script_description(
                    script_name="u2Algo SMC + Elliott Wave Suite",
                    script_type="indicator",
                    features=[
                        "Automatic Order Block detection (bullish & bearish OBs)",
                        "Fair Value Gap (FVG) identification and labeling",
                        "Liquidity Pool mapping (buy-side & sell-side)",
                        "Break of Structure (BOS) and Change of Character (CHOCH) signals",
                        "Elliott Wave automatic counting with Fibonacci projections",
                        "5-agent AI consensus signal overlay",
                    ],
                    locale=locale,
                )
                tv_posts.append(script_desc)

                bundle.add_posts(Platform.TRADINGVIEW, tv_posts)
                results["platforms"]["tradingview"] = {
                    "status": "success",
                    "post_count": len(tv_posts),
                    "types": self._count_types(tv_posts),
                }
                results["total_posts"] += len(tv_posts)
                logger.info(f"TradingView: {len(tv_posts)} posts generated")

            except Exception as e:
                logger.error(f"TradingView generation failed: {e}")
                results["platforms"]["tradingview"] = {"status": "error", "error": str(e)}
                results["errors"].append(f"tradingview: {e}")

        # ── Finalize ─────────────────────────────────────────────────────────
        end_time = datetime.now(timezone.utc)
        duration = (end_time - start_time).total_seconds()

        results["completed_at"] = end_time.isoformat()
        results["duration_seconds"] = duration
        results["bundle"] = bundle.to_dict()

        # Save to disk
        saved_paths = self._save_bundle(bundle, results)
        results["saved_to"] = saved_paths

        logger.info(
            f"Social cycle complete: {results['total_posts']} posts across "
            f"{len([p for p in results['platforms'].values() if p.get('status') == 'success'])} platforms "
            f"in {duration:.1f}s"
        )

        return results

    def _count_types(self, posts: list[SocialPost]) -> dict[str, int]:
        """Count posts by content type."""
        counts: dict[str, int] = {}
        for post in posts:
            key = post.content_type.value
            counts[key] = counts.get(key, 0) + 1
        return counts

    def _save_bundle(self, bundle: SocialMediaBundle, results: dict[str, Any]) -> list[str]:
        """Save the content bundle to disk."""
        date_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        saved_paths: list[str] = []

        # Save full bundle JSON
        bundle_dir = Path("docs/marketing/social")
        bundle_dir.mkdir(parents=True, exist_ok=True)
        bundle_path = bundle_dir / f"{date_str}-social-bundle.json"
        with open(bundle_path, "w", encoding="utf-8") as f:
            json.dump(bundle.to_dict(), f, ensure_ascii=False, indent=2)
        saved_paths.append(str(bundle_path))

        # Save per-platform readable files
        for platform_name, posts_data in bundle.posts.items():
            platform_dir = bundle_dir / platform_name
            platform_dir.mkdir(parents=True, exist_ok=True)
            platform_path = platform_dir / f"{date_str}-posts.json"
            with open(platform_path, "w", encoding="utf-8") as f:
                json.dump(posts_data, f, ensure_ascii=False, indent=2)
            saved_paths.append(str(platform_path))

            # Also save a human-readable Markdown version
            md_path = platform_dir / f"{date_str}-posts.md"
            self._save_markdown(platform_name, posts_data, md_path, bundle.locale)
            saved_paths.append(str(md_path))

        # Save summary report
        summary_path = bundle_dir / f"{date_str}-summary.json"
        summary = {k: v for k, v in results.items() if k != "bundle"}
        with open(summary_path, "w", encoding="utf-8") as f:
            json.dump(summary, f, ensure_ascii=False, indent=2)
        saved_paths.append(str(summary_path))

        return saved_paths

    def _save_markdown(
        self,
        platform: str,
        posts_data: list[dict[str, Any]],
        path: Path,
        locale: str,
    ) -> None:
        """Save posts as a human-readable Markdown file."""
        platform_icons = {
            "twitter": "🐦",
            "facebook": "📘",
            "instagram": "📸",
            "tradingview": "📊",
        }
        icon = platform_icons.get(platform, "📱")
        date_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        lines = [
            f"# {icon} {platform.title()} Content — {date_str}",
            f"\n**Locale:** {locale} | **Total posts:** {len(posts_data)}\n",
            "---\n",
        ]

        for i, post in enumerate(posts_data, 1):
            content_type = post.get("content_type", "post")
            text = post.get("text", "")
            hashtags = post.get("hashtags", [])
            metadata = post.get("metadata", {})

            lines.append(f"## Post {i} — `{content_type}`\n")

            # Special handling for Twitter threads
            if content_type == "thread" and metadata.get("tweet_number"):
                lines.append(f"**Tweet {metadata['tweet_number']}/{metadata.get('total_tweets', '?')}**\n")

            # Special handling for Instagram carousels
            if content_type == "ig_carousel" and metadata.get("slides"):
                lines.append("### Slides\n")
                for slide in metadata["slides"]:
                    lines.append(f"**Slide {slide.get('slide_number', '?')}** ({slide.get('type', '')})")
                    lines.append(f"- Headline: {slide.get('headline', '')}")
                    lines.append(f"- Body: {slide.get('body', '')}")
                    lines.append(f"- Visual: {slide.get('visual_notes', '')}\n")
                lines.append("### Caption\n")

            # Special handling for Reels
            if content_type == "ig_reels_script" and metadata.get("script"):
                lines.append("### Script\n")
                for segment in metadata["script"]:
                    lines.append(f"**[{segment.get('timestamp', '')}]**")
                    lines.append(f"- 🎙️ {segment.get('spoken_text', '')}")
                    lines.append(f"- 📺 On-screen: {segment.get('on_screen_text', '')}")
                    lines.append(f"- 🎥 Visual: {segment.get('visual_note', '')}\n")
                lines.append(f"**Audio:** {metadata.get('audio_suggestion', '')}\n")
                lines.append("### Caption\n")

            lines.append(f"```\n{text}\n```\n")

            if hashtags:
                lines.append(f"**Hashtags:** {' '.join(hashtags)}\n")

            # Extra metadata
            if metadata.get("engagement_question"):
                lines.append(f"**Engagement question:** {metadata['engagement_question']}\n")
            if metadata.get("key_levels"):
                lines.append(f"**Key levels:** {json.dumps(metadata['key_levels'])}\n")
            if metadata.get("key_takeaways"):
                lines.append(f"**Key takeaways:** {', '.join(metadata['key_takeaways'])}\n")

            lines.append("---\n")

        with open(path, "w", encoding="utf-8") as f:
            f.write("\n".join(lines))


# Singleton instance
social_orchestrator = SocialMediaOrchestrator()
