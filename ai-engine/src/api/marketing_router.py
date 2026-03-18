"""Marketing API Router — Exposes marketing swarm endpoints for u2Algo."""
import logging
from typing import Any

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query
from pydantic import BaseModel

from src.agents.marketing import (
    analytics_agent,
    content_creator,
    localization_agent,
    marketing_orchestrator,
    seo_strategist,
)

logger = logging.getLogger("api.marketing")
router = APIRouter(prefix="/marketing", tags=["marketing"])


# ─── Request / Response Models ───────────────────────────────────────────────

class WeeklyPlanRequest(BaseModel):
    num_articles: int = 3
    focus_topics: list[str] | None = None
    target_locales: list[str] | None = None
    primary_locale: str = "en"


class ArticleRequest(BaseModel):
    brief: dict[str, Any]
    locale: str = "en"


class MetaTagRequest(BaseModel):
    page_path: str
    page_description: str
    locale: str = "en"


class TranslateRequest(BaseModel):
    article: dict[str, Any]
    target_locale: str


class CompetitorAnalysisRequest(BaseModel):
    competitor_url: str


# ─── Endpoints ────────────────────────────────────────────────────────────────

@router.post("/run-weekly-cycle")
async def run_weekly_cycle(
    request: WeeklyPlanRequest,
    background_tasks: BackgroundTasks,
) -> dict[str, Any]:
    """Trigger the full weekly content production cycle.

    This runs the complete Marketing Swarm pipeline:
    1. SEO Strategist generates content plan
    2. Content Creator writes articles
    3. Localization Agent translates to all locales
    4. Analytics Agent generates insights

    The cycle runs in the background and saves results to frontend/content/blog.
    """
    logger.info(f"Starting weekly content cycle: {request.num_articles} articles")

    # Run in background to avoid timeout
    background_tasks.add_task(
        marketing_orchestrator.run_weekly_content_cycle,
        num_articles=request.num_articles,
        focus_topics=request.focus_topics,
        target_locales=request.target_locales,
        primary_locale=request.primary_locale,
    )

    return {
        "status": "started",
        "message": f"Weekly content cycle started. Producing {request.num_articles} articles.",
        "output_dir": str(marketing_orchestrator.output_dir),
    }


@router.post("/generate-plan")
async def generate_content_plan(
    num_articles: int = Query(default=3, ge=1, le=10),
    focus_topics: list[str] | None = Query(default=None),
    target_locale: str = Query(default="en"),
) -> dict[str, Any]:
    """Generate a weekly SEO content plan without writing articles."""
    try:
        plan = await seo_strategist.generate_weekly_plan(
            num_articles=num_articles,
            focus_topics=focus_topics,
            target_locale=target_locale,
        )
        return plan
    except Exception as e:
        logger.error(f"Failed to generate content plan: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/write-article")
async def write_article(request: ArticleRequest) -> dict[str, Any]:
    """Write a single article based on a content brief."""
    try:
        article = await content_creator.write_article(
            brief=request.brief,
            locale=request.locale,
        )
        return article
    except Exception as e:
        logger.error(f"Failed to write article: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/translate-article")
async def translate_article(request: TranslateRequest) -> dict[str, Any]:
    """Translate an article to a target locale."""
    try:
        translated = await localization_agent.translate_article(
            article=request.article,
            target_locale=request.target_locale,
        )
        return translated
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Failed to translate article: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/generate-meta-tags")
async def generate_meta_tags(request: MetaTagRequest) -> dict[str, Any]:
    """Generate SEO meta tags for a specific page."""
    try:
        meta_tags = await seo_strategist.generate_meta_tags(
            page_path=request.page_path,
            page_description=request.page_description,
            locale=request.locale,
        )
        return meta_tags
    except Exception as e:
        logger.error(f"Failed to generate meta tags: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/generate-all-meta-tags")
async def generate_all_meta_tags(background_tasks: BackgroundTasks) -> dict[str, Any]:
    """Generate optimized meta tags for all key pages in all locales."""
    background_tasks.add_task(marketing_orchestrator.generate_meta_tags_for_all_pages)
    return {
        "status": "started",
        "message": "Meta tag generation started for all pages and locales.",
    }


@router.post("/seo-audit")
async def run_seo_audit(background_tasks: BackgroundTasks) -> dict[str, Any]:
    """Run a full SEO audit of u2algo.com."""
    background_tasks.add_task(marketing_orchestrator.run_seo_audit)
    return {
        "status": "started",
        "message": "SEO audit started. Results will be saved to docs/marketing/reports/.",
    }


@router.post("/analyze-competitor")
async def analyze_competitor(request: CompetitorAnalysisRequest) -> dict[str, Any]:
    """Analyze a competitor's SEO strategy and identify keyword gaps."""
    try:
        analysis = await seo_strategist.analyze_competitor_keywords(request.competitor_url)
        return analysis
    except Exception as e:
        logger.error(f"Failed to analyze competitor: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/social-thread")
async def generate_social_thread(
    article_title: str = Query(...),
    article_content: str = Query(...),
    platform: str = Query(default="twitter"),
) -> dict[str, Any]:
    """Generate a social media thread from article content."""
    try:
        article = {"title": article_title, "content": article_content}
        thread = await content_creator.write_social_media_thread(article, platform=platform)
        return {"platform": platform, "thread": thread}
    except Exception as e:
        logger.error(f"Failed to generate social thread: {e}")
        raise HTTPException(status_code=500, detail=str(e))


class SocialCycleRequest(BaseModel):
    topic: str
    article_content: str = ""
    locale: str = "en"
    platforms: list[str] | None = None


@router.post("/run-social-cycle")
async def run_social_cycle(
    request: SocialCycleRequest,
    background_tasks: BackgroundTasks,
) -> dict[str, Any]:
    """Trigger social media content generation for a single topic.

    Generates platform-specific posts for X, Facebook, Instagram, and TradingView
    without running the full content pipeline. Useful for quick social posts about
    market events or platform updates.
    """
    logger.info(f"Starting social-only cycle for topic: '{request.topic}'")
    background_tasks.add_task(
        marketing_orchestrator.run_social_media_only,
        topic=request.topic,
        article_content=request.article_content,
        locale=request.locale,
        platforms=request.platforms,
    )
    return {
        "status": "started",
        "message": f"Social media cycle started for topic: '{request.topic}'",
        "platforms": request.platforms or ["twitter", "facebook", "instagram", "tradingview"],
    }


@router.get("/analytics-report")
async def get_analytics_report() -> dict[str, Any]:
    """Return the latest saved analytics/cycle report, or generate a fresh SEO audit summary."""
    import json
    from pathlib import Path

    reports_dir = Path("docs/marketing/reports")
    if not reports_dir.exists():
        return {"status": "no_reports", "message": "No marketing reports generated yet. Run /marketing/run-weekly-cycle first."}

    report_files = sorted(reports_dir.glob("*.json"), reverse=True)
    if not report_files:
        return {"status": "no_reports", "message": "No marketing reports found."}

    latest = report_files[0]
    try:
        with open(latest, encoding="utf-8") as f:
            data = json.load(f)
        return {"status": "ok", "report_file": latest.name, "data": data}
    except Exception as e:
        logger.error(f"Failed to read report {latest}: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/health")
async def marketing_health() -> dict[str, str]:
    """Health check for the marketing swarm."""
    return {
        "status": "healthy",
        "agents": "seo_strategist, content_creator, localization_agent, analytics_agent, marketing_orchestrator",
    }
