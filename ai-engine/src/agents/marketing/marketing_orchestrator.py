"""Marketing Orchestrator — Coordinates the Marketing Swarm agents for u2Algo."""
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

logger = logging.getLogger("agent.marketing_orchestrator")


class MarketingOrchestrator:
    """Coordinates the full marketing workflow: SEO strategy → content → localization → distribution.

    This is the entry point for the Marketing Swarm. It orchestrates:
    1. SEO Strategist: Generates weekly content plan
    2. Content Creator: Writes articles based on briefs
    3. Localization Agent: Translates content to all supported languages
    4. Analytics Agent: Analyzes performance and feeds back to strategy
    """

    def __init__(self, output_dir: str = "frontend/content/blog"):
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.name = "marketing_orchestrator"
        self.version = "1.0.0"

    async def run_weekly_content_cycle(
        self,
        num_articles: int = 3,
        focus_topics: list[str] | None = None,
        target_locales: list[str] | None = None,
        primary_locale: str = "en",
    ) -> dict[str, Any]:
        """Run the full weekly content production cycle.

        This method:
        1. Generates a content plan (SEO Strategist)
        2. Writes each article (Content Creator)
        3. Translates to all target locales (Localization Agent)
        4. Saves all content to the frontend/content/blog directory
        5. Returns a summary report

        Args:
            num_articles: Number of articles to produce this week.
            focus_topics: Optional list of topics to focus on.
            target_locales: Languages to translate to. Defaults to all 6.
            primary_locale: Primary language for content creation.

        Returns:
            A summary dict with all produced content metadata.
        """
        start_time = datetime.now(timezone.utc)
        logger.info(f"Starting weekly content cycle: {num_articles} articles, locales={target_locales or 'all'}")

        # Step 1: Generate content plan
        logger.info("Step 1/4: SEO Strategist generating content plan...")
        plan = await seo_strategist.generate_weekly_plan(
            num_articles=num_articles,
            focus_topics=focus_topics,
            target_locale=primary_locale,
        )

        articles_produced = []
        all_localized_articles = {}

        # Step 2: Write each article
        for i, brief in enumerate(plan.get("articles", []), 1):
            logger.info(f"Step 2/4: Content Creator writing article {i}/{num_articles}: '{brief.get('title')}'")
            try:
                article = await content_creator.write_article(brief, locale=primary_locale)
                articles_produced.append(article)

                # Save primary locale article
                self._save_article(article)

            except Exception as e:
                logger.error(f"Failed to write article '{brief.get('title')}': {e}")
                continue

        # Step 3: Localize all articles
        if target_locales is None:
            target_locales = [loc for loc in SUPPORTED_LOCALES if loc != primary_locale]

        logger.info(f"Step 3/4: Localization Agent translating {len(articles_produced)} articles to {len(target_locales)} locales...")
        for article in articles_produced:
            slug = article.get("slug", "unknown")
            all_localized_articles[slug] = {primary_locale: article}

            for locale in target_locales:
                try:
                    translated = await localization_agent.translate_article(article, locale)
                    all_localized_articles[slug][locale] = translated
                    self._save_article(translated)
                    logger.info(f"  ✓ Translated '{slug}' to {locale}")
                except Exception as e:
                    logger.error(f"  ✗ Failed to translate '{slug}' to {locale}: {e}")

        # Step 4: Generate analytics report
        logger.info("Step 4/4: Analytics Agent generating performance report...")
        try:
            analytics_report = await analytics_agent.analyze_content_performance(articles_produced)
        except Exception as e:
            logger.error(f"Analytics report failed: {e}")
            analytics_report = {"error": str(e)}

        # Save cycle report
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
                    "locales_available": list(all_localized_articles.get(a.get("slug", ""), {}).keys()),
                }
                for a in articles_produced
            ],
            "analytics_insights": analytics_report,
        }

        report_path = self._save_cycle_report(cycle_report)
        logger.info(f"Weekly content cycle complete. Report: {report_path}")
        logger.info(f"  Articles produced: {len(articles_produced)}/{num_articles}")
        logger.info(f"  Total content pieces: {cycle_report['total_content_pieces']}")
        logger.info(f"  Duration: {duration_seconds:.1f}s")

        return cycle_report

    async def run_seo_audit(self) -> dict[str, Any]:
        """Run a full SEO audit of the u2Algo website.

        Returns:
            SEO audit report.
        """
        logger.info("Running SEO audit for u2algo.com...")
        report = await analytics_agent.generate_seo_audit_report()
        analytics_agent.save_report(report, "seo-audit")
        return report

    async def generate_meta_tags_for_all_pages(
        self,
        pages: list[dict[str, str]] | None = None,
    ) -> dict[str, dict[str, Any]]:
        """Generate optimized meta tags for all key pages in all locales.

        Args:
            pages: List of dicts with 'path' and 'description'. Defaults to key pages.

        Returns:
            Nested dict: {page_path: {locale: meta_tags}}
        """
        if pages is None:
            pages = [
                {"path": "/", "description": "AI-powered algorithmic crypto trading platform with 5-agent swarm intelligence"},
                {"path": "/indicators", "description": "Real-time crypto indicators: Elliott Wave, SMC Order Blocks, Breaker Blocks, FVG"},
                {"path": "/backtest", "description": "Backtest crypto trading strategies with historical data, win rates, and equity curves"},
                {"path": "/pricing", "description": "u2Algo pricing plans: Free and Pro tiers for algorithmic crypto trading"},
                {"path": "/education", "description": "Crypto trading education for all ages: Kids, Teen, Adult with 50+ lessons and games"},
                {"path": "/signals", "description": "AI-generated crypto trading signals with confluence scores and risk management"},
            ]

        results = {}
        for page in pages:
            path = page["path"]
            results[path] = {}
            logger.info(f"Generating meta tags for {path}...")

            # Generate English meta tags first
            try:
                en_meta = await seo_strategist.generate_meta_tags(
                    page_path=path,
                    page_description=page["description"],
                    locale="en",
                )
                results[path]["en"] = en_meta

                # Translate to other locales
                for locale in ["tr", "th", "ar", "ru", "zh"]:
                    try:
                        localized_meta = await localization_agent.translate_meta_tags(en_meta, locale)
                        results[path][locale] = localized_meta
                    except Exception as e:
                        logger.error(f"Failed to localize meta tags for {path} to {locale}: {e}")

            except Exception as e:
                logger.error(f"Failed to generate meta tags for {path}: {e}")

        return results

    def _save_article(self, article: dict[str, Any]) -> Path:
        """Save an article to the content directory.

        Args:
            article: Article dict with 'slug', 'locale', and 'content'.

        Returns:
            Path to the saved file.
        """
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
