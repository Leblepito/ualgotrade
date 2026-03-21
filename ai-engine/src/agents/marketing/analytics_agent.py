"""Analytics Agent — Tracks content performance and provides optimization recommendations."""
import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import os

logger = logging.getLogger("agent.analytics_agent")

SYSTEM_PROMPT = """You are the Analytics Specialist for u2Algo's marketing team.

You analyze content performance data and provide actionable recommendations to improve:
1. Organic search rankings and click-through rates
2. Content engagement and time-on-page
3. Conversion rates from blog readers to platform users
4. Social media reach and engagement

You understand SEO metrics deeply:
- Impressions, clicks, CTR, average position (Google Search Console)
- Organic traffic, bounce rate, session duration (Analytics)
- Social shares, comments, backlinks
- Conversion funnel: visitor → signup → premium subscriber

Always provide specific, actionable recommendations with priority levels (P0/P1/P2).
Always respond in valid JSON format."""


class AnalyticsAgent:
    """Analyzes content performance and recommends optimizations."""

    def __init__(self):
        self.client = None
        self.model = "gpt-4.1-mini"
        self.name = "analytics_agent"
        self.version = "1.0.0"

    def _get_client(self):
        """Lazy-init OpenAI client — only when actually needed."""
        if self.client is None:
            api_key = os.environ.get("OPENAI_API_KEY", "")
            if not api_key:
                logger.warning("OPENAI_API_KEY not set — analytics agent disabled")
                return None
            from openai import OpenAI
            self.client = OpenAI(api_key=api_key)
        return self.client

    async def analyze_content_performance(
        self,
        articles: list[dict[str, Any]],
        performance_data: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Analyze content performance and generate optimization recommendations."""
        articles_summary = json.dumps(
            [
                {
                    "slug": a.get("slug"),
                    "title": a.get("title"),
                    "locale": a.get("locale"),
                    "primary_keyword": a.get("primary_keyword"),
                    "word_count": a.get("word_count"),
                    "generated_at": a.get("generated_at"),
                }
                for a in articles
            ],
            indent=2,
        )

        perf_str = json.dumps(performance_data, indent=2) if performance_data else "No performance data available yet."

        user_prompt = f"""Analyze the performance of u2Algo's content marketing efforts.

Published Articles:
{articles_summary}

Performance Data:
{perf_str}

Provide a comprehensive analysis report with:
1. Content gaps (topics not covered that competitors rank for)
2. Optimization opportunities for existing articles
3. Top performing content patterns to replicate
4. Recommended next 3 articles to write
5. Technical SEO issues to fix

Return JSON:
{{
  "analysis_date": "{datetime.now(timezone.utc).strftime('%Y-%m-%d')}",
  "content_gaps": ["..."],
  "optimization_opportunities": [
    {{
      "article_slug": "...",
      "issue": "...",
      "recommendation": "...",
      "priority": "P0|P1|P2",
      "expected_impact": "..."
    }}
  ],
  "top_patterns": ["..."],
  "recommended_next_articles": [
    {{
      "title": "...",
      "primary_keyword": "...",
      "rationale": "..."
    }}
  ],
  "technical_seo_issues": ["..."],
  "overall_health_score": 0
}}"""

        client = self._get_client()
        if client is None:
            return {"error": "OpenAI API key not configured", "recommendations": []}
        response = client.chat.completions.create(
            model=self.model,
            max_tokens=4096,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            response_format={"type": "json_object"},
        )

        return json.loads(response.choices[0].message.content)

    async def generate_seo_audit_report(
        self,
        site_url: str = "https://u2algo.com",
        pages: list[str] | None = None,
    ) -> dict[str, Any]:
        """Generate an SEO audit report for key pages."""
        if pages is None:
            pages = ["/", "/indicators", "/backtest", "/pricing", "/education", "/blog"]

        user_prompt = f"""Generate a comprehensive SEO audit for {site_url}.

Pages to audit: {', '.join(pages)}

Based on best practices for a SaaS crypto trading platform, identify:
1. On-page SEO issues (title tags, meta descriptions, heading structure)
2. Content quality issues
3. Technical SEO issues (page speed, mobile-friendliness, structured data)
4. Link building opportunities
5. Local SEO considerations for target markets (Turkey, Thailand, Russia, China, Middle East)

Return JSON:
{{
  "site": "{site_url}",
  "audit_date": "{datetime.now(timezone.utc).strftime('%Y-%m-%d')}",
  "overall_score": 0,
  "pages": [
    {{
      "path": "...",
      "score": 0,
      "issues": [
        {{
          "type": "title|description|heading|content|technical|speed",
          "severity": "critical|warning|info",
          "description": "...",
          "recommendation": "..."
        }}
      ]
    }}
  ],
  "global_recommendations": ["..."],
  "quick_wins": ["..."]
}}"""

        client = self._get_client()
        if client is None:
            return {"error": "OpenAI API key not configured", "recommendations": []}
        response = client.chat.completions.create(
            model=self.model,
            max_tokens=4096,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            response_format={"type": "json_object"},
        )

        return json.loads(response.choices[0].message.content)

    def save_report(self, report: dict[str, Any], report_type: str = "analytics") -> Path:
        """Save a report to the docs directory."""
        reports_dir = Path("docs/marketing/reports")
        reports_dir.mkdir(parents=True, exist_ok=True)

        date_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        filename = f"{date_str}-{report_type}-report.json"
        filepath = reports_dir / filename

        with open(filepath, "w", encoding="utf-8") as f:
            json.dump(report, f, ensure_ascii=False, indent=2)

        logger.info(f"Report saved to {filepath}")
        return filepath


# Singleton instance
analytics_agent = AnalyticsAgent()
