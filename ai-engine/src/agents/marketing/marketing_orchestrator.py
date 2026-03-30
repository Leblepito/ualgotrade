"""Marketing Orchestrator — Coordinates the full Marketing Swarm for u2Algo.

Workflow:
  SEO Strategist → Content Creator → Localization Agent → Social Media Swarm → Analytics
"""
import asyncio
import json
import logging
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .analytics_agent import analytics_agent
from .content_creator import content_creator
from .localization_agent import localization_agent, SUPPORTED_LOCALES
from .seo_strategist import seo_strategist
from .social_media import social_orchestrator

logger = logging.getLogger("agent.marketing_orchestrator")


class MarketingOrchestrator:
    """Coordinates the full marketing workflow:
    SEO strategy → content writing → localization → social media → analytics.

    This is the single entry point for the Marketing Swarm. It orchestrates:
    1. SEO Strategist: Generates weekly content plan
    2. Content Creator: Writes articles based on briefs
    3. Localization Agent: Translates content to all supported languages
    4. Social Media Swarm: Produces platform-specific content for X, Facebook, Instagram, TradingView
    5. Analytics Agent: Analyzes performance and feeds back to strategy
    """

    def __init__(self, output_dir: str | None = None):
        default_dir = os.environ.get("MARKETING_OUTPUT_DIR", "/tmp/u2algo/content/blog")
        self.output_dir = Path(output_dir or default_dir)
        try:
            self.output_dir.mkdir(parents=True, exist_ok=True)
        except (PermissionError, OSError) as e:
            logger.warning("Cannot create output_dir %s: %s — falling back to /tmp", self.output_dir, e)
            self.output_dir = Path("/tmp/u2algo/content/blog")
            self.output_dir.mkdir(parents=True, exist_ok=True)
        self.name = "marketing_orchestrator"
        self.version = "2.0.0"

    async def run_weekly_content_cycle(
        self,
        num_articles: int = 3,
        focus_topics: list[str] | None = None,
        target_locales: list[str] | None = None,
        primary_locale: str = "en",
        include_social_media: bool = True,
        social_platforms: list[str] | None = None,
    ) -> dict[str, Any]:
        """Run the full weekly content production cycle.

        Args:
            num_articles: Number of articles to produce this week.
            focus_topics: Optional list of topics to focus on.
            target_locales: Languages to translate to. Defaults to all 6.
            primary_locale: Primary language for content creation.
            include_social_media: Whether to run the Social Media Swarm.
            social_platforms: Platforms to generate social content for.
                              Defaults to all: ["twitter", "facebook", "instagram", "tradingview"]

        Returns:
            A summary dict with all produced content metadata.
        """
        start_time = datetime.now(timezone.utc)
        logger.info(
            f"Starting weekly content cycle: {num_articles} articles, "
            f"locales={target_locales or 'all'}, "
            f"social={'yes' if include_social_media else 'no'}"
        )

        # ── Step 1: Generate content plan ────────────────────────────────────
        logger.info("Step 1/5: SEO Strategist generating content plan...")
        plan = await seo_strategist.generate_weekly_plan(
            num_articles=num_articles,
            focus_topics=focus_topics,
            target_locale=primary_locale,
        )

        articles_produced = []
        all_localized_articles = {}

        # ── Step 2: Write each article ───────────────────────────────────────
        for i, brief in enumerate(plan.get("articles", []), 1):
            logger.info(f"Step 2/5: Writing article {i}/{num_articles}: '{brief.get('title')}'")
            try:
                article = await content_creator.write_article(brief, locale=primary_locale)
                articles_produced.append(article)
                self._save_article(article)
            except Exception as e:
                logger.error(f"Failed to write article '{brief.get('title')}': {e}")
                continue

        # ── Step 3: Localize all articles ────────────────────────────────────
        if target_locales is None:
            target_locales = [loc for loc in SUPPORTED_LOCALES if loc != primary_locale]

        logger.info(
            f"Step 3/5: Translating {len(articles_produced)} articles "
            f"to {len(target_locales)} locales..."
        )
        for article in articles_produced:
            slug = article.get("slug", "unknown")
            all_localized_articles[slug] = {primary_locale: article}

            for locale in target_locales:
                try:
                    translated = await localization_agent.translate_article(article, locale)
                    all_localized_articles[slug][locale] = translated
                    self._save_article(translated)
                    logger.info(f"  ✓ Translated '{slug}' → {locale}")
                except Exception as e:
                    logger.error(f"  ✗ Failed to translate '{slug}' → {locale}: {e}")

        # ── Step 4: Social Media Content ─────────────────────────────────────
        social_report: dict[str, Any] = {}
        if include_social_media and articles_produced:
            logger.info("Step 4/5: Social Media Swarm generating platform content...")
            try:
                social_report = await social_orchestrator.run_weekly_social_cycle(
                    articles=articles_produced,
                    locale=primary_locale,
                    platforms=social_platforms,
                    include_market_analysis=True,
                )
                logger.info(
                    f"  Social media: {social_report.get('total_posts', 0)} posts across "
                    f"{len(social_report.get('platforms', {}))} platforms"
                )
            except Exception as e:
                logger.error(f"Social media cycle failed: {e}")
                social_report = {"error": str(e)}
        else:
            logger.info("Step 4/5: Skipping social media (disabled or no articles)")

        # ── Step 5: Analytics ────────────────────────────────────────────────
        logger.info("Step 5/5: Analytics Agent generating performance report...")
        try:
            analytics_report = await analytics_agent.analyze_content_performance(articles_produced)
        except Exception as e:
            logger.error(f"Analytics report failed: {e}")
            analytics_report = {"error": str(e)}

        # ── Finalize ─────────────────────────────────────────────────────────
        end_time = datetime.now(timezone.utc)
        duration_seconds = (end_time - start_time).total_seconds()

        cycle_report = {
            "cycle_date": start_time.strftime("%Y-%m-%d"),
            "duration_seconds": duration_seconds,
            "articles_planned": num_articles,
            "articles_produced": len(articles_produced),
            "locales_targeted": [primary_locale] + target_locales,
            "total_content_pieces": len(articles_produced) * (1 + len(target_locales)),
            "articles": [
                {
                    "slug": a.get("slug"),
                    "title": a.get("title"),
                    "primary_keyword": a.get("primary_keyword"),
                    "word_count": a.get("word_count"),
                    "locales_available": list(
                        all_localized_articles.get(a.get("slug", ""), {}).keys()
                    ),
                }
                for a in articles_produced
            ],
            "social_media": {
                "enabled": include_social_media,
                "total_posts": social_report.get("total_posts", 0),
                "platforms": social_report.get("platforms", {}),
                "saved_to": social_report.get("saved_to", []),
            },
            "analytics_insights": analytics_report,
        }

        report_path = self._save_cycle_report(cycle_report)
        logger.info(
            f"Weekly cycle complete | "
            f"articles={len(articles_produced)}/{num_articles} | "
            f"social_posts={social_report.get('total_posts', 0)} | "
            f"duration={duration_seconds:.1f}s"
        )

        return cycle_report

    async def run_social_media_only(
        self,
        topic: str,
        article_content: str = "",
        locale: str = "en",
        platforms: list[str] | None = None,
    ) -> dict[str, Any]:
        """Run social media content generation for a single topic without writing a full article.

        Useful for quick social posts about market events or platform updates.

        Args:
            topic: The topic/title for social media content
            article_content: Optional article content to base social posts on
            locale: Language for content
            platforms: Platforms to generate for (default: all)

        Returns:
            Social media bundle report
        """
        logger.info(f"Running social-only cycle for: '{topic}'")
        articles = [{"title": topic, "content": article_content, "primary_keyword": topic}]
        return await social_orchestrator.run_weekly_social_cycle(
            articles=articles,
            locale=locale,
            platforms=platforms,
            include_market_analysis=True,
        )

    async def run_seo_audit(self) -> dict[str, Any]:
        """Run a full SEO audit of the u2Algo website."""
        logger.info("Running SEO audit for u2algo.com...")
        report = await analytics_agent.generate_seo_audit_report()
        analytics_agent.save_report(report, "seo-audit")
        return report

    async def generate_meta_tags_for_all_pages(
        self,
        pages: list[dict[str, str]] | None = None,
    ) -> dict[str, dict[str, Any]]:
        """Generate optimized meta tags for all key pages in all locales."""
        if pages is None:
            pages = [
                {"path": "/", "description": "AI-powered algorithmic crypto trading platform with 5-agent swarm intelligence"},
                {"path": "/indicators", "description": "Real-time crypto indicators: Elliott Wave, SMC Order Blocks, Breaker Blocks, FVG"},
                {"path": "/backtest", "description": "Backtest crypto trading strategies with historical data, win rates, and equity curves"},
                {"path": "/pricing", "description": "u2Algo pricing plans: Free and Pro tiers for algorithmic crypto trading"},
                {"path": "/education", "description": "Crypto trading education for all ages: Kids, Teen, Adult with 50+ lessons and games"},
                {"path": "/blog", "description": "Crypto trading insights, Elliott Wave analysis, and SMC tutorials from u2Algo AI"},
            ]

        results = {}
        for page in pages:
            path = page["path"]
            results[path] = {}
            logger.info(f"Generating meta tags for {path}...")

            try:
                en_meta = await seo_strategist.generate_meta_tags(
                    page_path=path,
                    page_description=page["description"],
                    locale="en",
                )
                results[path]["en"] = en_meta

                for locale in ["tr", "th", "ar", "ru", "zh"]:
                    try:
                        localized_meta = await localization_agent.translate_meta_tags(en_meta, locale)
                        results[path][locale] = localized_meta
                    except Exception as e:
                        logger.error(f"Failed to localize meta tags for {path} → {locale}: {e}")

            except Exception as e:
                logger.error(f"Failed to generate meta tags for {path}: {e}")

        return results

    def _save_article(self, article: dict[str, Any]) -> Path:
        """Save an article to the content directory."""
        slug = article.get("slug", "untitled")
        locale = article.get("locale", "en")
        locale_dir = self.output_dir / locale
        locale_dir.mkdir(parents=True, exist_ok=True)

        filepath = locale_dir / f"{slug}.mdx"
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(article.get("content", ""))

        logger.debug(f"Saved article: {filepath}")
        return filepath

    def _save_cycle_report(self, report: dict[str, Any]) -> Path:
        """Save the cycle report to the docs directory."""
        reports_dir = Path("docs/marketing/reports")
        reports_dir.mkdir(parents=True, exist_ok=True)

        date_str = report.get("cycle_date", datetime.now(timezone.utc).strftime("%Y-%m-%d"))
        filepath = reports_dir / f"{date_str}-weekly-cycle-report.json"

        with open(filepath, "w", encoding="utf-8") as f:
            json.dump(report, f, ensure_ascii=False, indent=2)

        return filepath


# Singleton instance
marketing_orchestrator = MarketingOrchestrator()
