#!/usr/bin/env python3
"""CLI script to manually trigger the u2Algo Marketing Swarm.

Usage:
    python scripts/run_marketing.py --articles 3 --topics "elliott wave,smc" --locale en
    python scripts/run_marketing.py --audit
    python scripts/run_marketing.py --meta-tags
    python scripts/run_marketing.py --plan --articles 5
"""
import argparse
import asyncio
import json
import logging
import sys
import os

# Add the parent directory to the path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("marketing_cli")


async def run_weekly_cycle(args: argparse.Namespace) -> None:
    """Run the full weekly content production cycle."""
    from src.agents.marketing import marketing_orchestrator

    focus_topics = None
    if args.topics:
        focus_topics = [t.strip() for t in args.topics.split(",") if t.strip()]

    target_locales = None
    if args.locales:
        target_locales = [l.strip() for l in args.locales.split(",") if l.strip()]

    logger.info(f"Starting weekly content cycle...")
    logger.info(f"  Articles: {args.articles}")
    logger.info(f"  Focus topics: {focus_topics or 'auto'}")
    logger.info(f"  Primary locale: {args.locale}")
    logger.info(f"  Target locales: {target_locales or 'all'}")

    report = await marketing_orchestrator.run_weekly_content_cycle(
        num_articles=args.articles,
        focus_topics=focus_topics,
        target_locales=target_locales,
        primary_locale=args.locale,
    )

    print("\n" + "=" * 60)
    print("✅ WEEKLY CONTENT CYCLE COMPLETE")
    print("=" * 60)
    print(f"  Articles produced: {report['articles_produced']}/{report['articles_planned']}")
    print(f"  Total content pieces: {report['total_content_pieces']}")
    print(f"  Locales: {', '.join(report['locales_targeted'])}")
    print(f"  Duration: {report['duration_seconds']:.1f}s")
    print("\nArticles:")
    for article in report.get("articles", []):
        print(f"  - [{article['slug']}] {article['title']}")
        print(f"    Keywords: {article['primary_keyword']}")
        print(f"    Locales: {', '.join(article['locales_available'])}")
        print(f"    Words: {article['word_count']}")


async def run_seo_audit(args: argparse.Namespace) -> None:
    """Run a full SEO audit."""
    from src.agents.marketing import analytics_agent

    logger.info("Running SEO audit for u2algo.com...")
    report = await analytics_agent.generate_seo_audit_report()
    filepath = analytics_agent.save_report(report, "seo-audit")

    print("\n" + "=" * 60)
    print("✅ SEO AUDIT COMPLETE")
    print("=" * 60)
    print(f"  Overall score: {report.get('overall_score', 0)}/100")
    print(f"  Pages audited: {len(report.get('pages', []))}")

    total_issues = sum(len(p.get("issues", [])) for p in report.get("pages", []))
    critical = sum(
        1
        for p in report.get("pages", [])
        for i in p.get("issues", [])
        if i.get("severity") == "critical"
    )
    print(f"  Total issues: {total_issues} ({critical} critical)")
    print(f"\nQuick wins:")
    for win in report.get("quick_wins", [])[:5]:
        print(f"  • {win}")
    print(f"\nReport saved to: {filepath}")


async def generate_content_plan(args: argparse.Namespace) -> None:
    """Generate a content plan without writing articles."""
    from src.agents.marketing import seo_strategist

    focus_topics = None
    if args.topics:
        focus_topics = [t.strip() for t in args.topics.split(",") if t.strip()]

    logger.info(f"Generating content plan: {args.articles} articles...")
    plan = await seo_strategist.generate_weekly_plan(
        num_articles=args.articles,
        focus_topics=focus_topics,
        target_locale=args.locale,
    )

    print("\n" + "=" * 60)
    print(f"📋 CONTENT PLAN — Week of {plan.get('week_of', 'N/A')}")
    print("=" * 60)
    for i, article in enumerate(plan.get("articles", []), 1):
        print(f"\n{i}. {article.get('title', 'Untitled')}")
        print(f"   Primary keyword: {article.get('primary_keyword', '')}")
        print(f"   Secondary: {', '.join(article.get('secondary_keywords', []))}")
        print(f"   Audience: {article.get('target_audience', '')}")
        print(f"   Angle: {article.get('content_angle', '')}")
        print(f"   Word count: {article.get('estimated_word_count', 0)}")
        print(f"   Sections: {', '.join(article.get('sections', []))}")
        print(f"   CTA: {article.get('cta', '')}")


async def generate_meta_tags(args: argparse.Namespace) -> None:
    """Generate meta tags for all key pages."""
    from src.agents.marketing import marketing_orchestrator

    logger.info("Generating meta tags for all key pages...")
    results = await marketing_orchestrator.generate_meta_tags_for_all_pages()

    print("\n" + "=" * 60)
    print("🏷️  META TAGS GENERATED")
    print("=" * 60)
    for page_path, locales in results.items():
        print(f"\n{page_path}:")
        for locale, meta in locales.items():
            if isinstance(meta, dict) and "title" in meta:
                print(f"  [{locale}] {meta['title'][:60]}")

    # Save to file
    output_path = "docs/marketing/meta-tags.json"
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    print(f"\nFull results saved to: {output_path}")


def main():
    parser = argparse.ArgumentParser(
        description="u2Algo Marketing Swarm CLI",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Run full weekly cycle (3 articles, all locales)
  python scripts/run_marketing.py

  # Run with specific topics and locales
  python scripts/run_marketing.py --articles 5 --topics "elliott wave,smc trading" --locales "en,tr"

  # Generate content plan only (no writing)
  python scripts/run_marketing.py --plan --articles 5

  # Run SEO audit
  python scripts/run_marketing.py --audit

  # Generate meta tags for all pages
  python scripts/run_marketing.py --meta-tags
        """,
    )

    parser.add_argument(
        "--articles", type=int, default=3, help="Number of articles to produce (default: 3)"
    )
    parser.add_argument(
        "--topics", type=str, default="", help="Comma-separated focus topics"
    )
    parser.add_argument(
        "--locale", type=str, default="en", help="Primary locale for content (default: en)"
    )
    parser.add_argument(
        "--locales", type=str, default="", help="Comma-separated target locales (default: all)"
    )
    parser.add_argument(
        "--plan", action="store_true", help="Generate content plan only (no writing)"
    )
    parser.add_argument(
        "--audit", action="store_true", help="Run SEO audit"
    )
    parser.add_argument(
        "--meta-tags", action="store_true", dest="meta_tags", help="Generate meta tags for all pages"
    )

    args = parser.parse_args()

    if args.audit:
        asyncio.run(run_seo_audit(args))
    elif args.plan:
        asyncio.run(generate_content_plan(args))
    elif args.meta_tags:
        asyncio.run(generate_meta_tags(args))
    else:
        asyncio.run(run_weekly_cycle(args))


if __name__ == "__main__":
    main()
