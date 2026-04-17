"""Alpha Scout Agent — Sentiment analysis via RSS feeds, NLP, and market regime detection.

Role: Sentiment Hunter
Mission: Parse the market's emotional temperature from news, social signals, and macro events.
         Feed directional sentiment signals into the consensus voting process.

Key capabilities:
- Multi-source RSS feed aggregation with fallback handling
- Dual-scoring: keyword-weighted + TextBlob NLP polarity hybrid
- Adaptive bias correction via reinforcement feedback loop
- Market regime classification (RISK_ON / RISK_OFF / NEUTRAL)
- Symbol-specific and market-wide sentiment separation
"""

import asyncio
import logging
from datetime import datetime, timezone
from typing import Optional

import feedparser
from textblob import TextBlob

from src.agents.base_agent import BaseAgent
from src.config import settings

logger = logging.getLogger(__name__)

# Primary RSS feeds — crypto & macro news
PRIMARY_FEEDS = [
    "https://cointelegraph.com/rss",
    "https://coindesk.com/arc/outboundfeeds/rss/",
    "https://cryptonews.com/news/feed/",
]

# Fallback feeds if primary ones fail
FALLBACK_FEEDS = [
    "https://decrypt.co/feed",
    "https://thedefiant.io/api/feed",
]

# Negative sentiment keywords with severity weights [-1.0, 0.0]
PANIC_WORDS: dict[str, float] = {
    "crash": -0.85, "plunge": -0.75, "hack": -0.95, "exploit": -0.90,
    "ban": -0.65, "fraud": -0.85, "liquidation": -0.60, "bearish": -0.45,
    "sell-off": -0.65, "dump": -0.60, "fear": -0.45, "collapse": -0.80,
    "scam": -0.90, "rug pull": -0.95, "bankrupt": -0.85, "shutdown": -0.70,
    "regulation": -0.35, "sec": -0.40, "fine": -0.50, "lawsuit": -0.55,
    "congestion": -0.25, "delay": -0.20, "outage": -0.55, "vulnerability": -0.65,
    "delisting": -0.75, "insolvency": -0.90, "investigation": -0.55,
    "default": -0.70, "ponzi": -0.90, "frozen": -0.65, "seized": -0.75,
    "sanctions": -0.60, "subpoena": -0.60, "exit scam": -0.95,
}

# Positive sentiment keywords with intensity weights [0.0, 1.0]
EUPHORIA_WORDS: dict[str, float] = {
    "surge": 0.75, "rally": 0.65, "bullish": 0.55, "ath": 0.85, "all-time high": 0.90,
    "moon": 0.45, "breakout": 0.65, "adoption": 0.55, "approval": 0.75,
    "institutional": 0.60, "record": 0.45, "boom": 0.65, "soar": 0.75,
    "etf": 0.70, "partnership": 0.50, "launch": 0.45, "upgrade": 0.50,
    "halving": 0.60, "accumulation": 0.55, "whale": 0.40, "staking": 0.35,
    "integration": 0.45, "mainnet": 0.55, "listing": 0.50,
    "bullrun": 0.75, "parabolic": 0.65, "supply shock": 0.70, "inflow": 0.55,
    "treasury": 0.50, "spot etf": 0.80, "reserve": 0.55, "strategic reserve": 0.65,
}

# Macro risk-off indicators (affect all crypto markets)
RISK_OFF_MACRO = [
    "inflation", "rate hike", "fed", "recession", "geopolitical", "war", "crisis",
    "bank run", "contagion", "systemic",
]


class AlphaScoutAgent(BaseAgent):
    """Sentiment Hunter — aggregates market mood from news feeds and NLP analysis.

    Produces directional signals (LONG/SHORT/NEUTRAL) with confidence scores
    based on multi-source sentiment aggregation and adaptive learning.
    """

    def __init__(self):
        super().__init__(
            name="alpha_scout",
            role="Sentiment Hunter — RSS aggregation, NLP, market regime detection",
            version="1.2.0",
        )
        self.feeds = PRIMARY_FEEDS.copy()
        self.bias_correction: float = 0.0   # Adaptive correction via reinforcement
        self.feedback_history: list[float] = []  # Track outcomes for bias calibration
        self._consecutive_failures: int = 0  # Feed health tracking

    async def analyze(self, symbol: str, **kwargs) -> dict:
        """Scan RSS feeds and compute multi-dimensional sentiment for a symbol.

        Args:
            symbol: Trading pair e.g. 'BTCUSDT'
            **kwargs: Optional 'include_macro' (bool) to include macro sentiment overlay

        Returns:
            Sentiment result dict with direction, confidence, scores, and metadata.
        """
        include_macro: bool = kwargs.get("include_macro", True)

        # Run sentiment and regime sub-tasks in parallel as sub-agents
        sentiment_result, regime_result = await asyncio.gather(
            self._run_sentiment(symbol, include_macro),
            self._run_regime(symbol),
        )
        return await self._synthesize(symbol, sentiment_result, regime_result)

    async def _run_sentiment(self, symbol: str, include_macro: bool = True) -> dict:
        """Sub-task: RSS fetching, article scoring, and macro overlay."""
        # Fetch articles — with fallback to backup feeds on repeated failure
        articles = await self._fetch_articles(symbol)
        if not articles and self._consecutive_failures >= 2:
            articles = await self._fetch_articles_fallback(symbol)

        if not articles:
            self._consecutive_failures += 1
            return {
                "no_articles": True,
                "consecutive_failures": self._consecutive_failures,
            }

        self._consecutive_failures = 0

        # Score each article
        scores = [self._score_article(article, symbol) for article in articles]
        avg_score = sum(scores) / len(scores)
        corrected_score = max(-1.0, min(1.0, avg_score + self.bias_correction))

        # Macro overlay: dampen signal if macro is risk-off
        macro_overlay = None
        if include_macro:
            macro_score = await self._compute_macro_overlay()
            macro_overlay = macro_score
            if macro_score < -0.3:
                # Risk-off macro: drag signal toward negative
                corrected_score = corrected_score * 0.6 + macro_score * 0.4

        return {
            "no_articles": False,
            "articles": articles,
            "avg_score": avg_score,
            "corrected_score": corrected_score,
            "macro_overlay": macro_overlay,
        }

    async def _run_regime(self, symbol: str) -> dict:
        """Sub-task: Market regime classification (placeholder for future expansion)."""
        # Regime classification currently derives from the corrected_score in _synthesize.
        # This sub-task is reserved for independent regime signals (e.g. fear/greed index).
        return {}

    async def _synthesize(self, symbol: str, sentiment_result: dict, regime_result: dict) -> dict:
        """Merge sentiment and regime sub-task results into final analysis output."""
        if sentiment_result.get("no_articles"):
            return {
                "agent": self.name,
                "symbol": symbol,
                "sentiment_score": 0.0,
                "confidence": 0.2,
                "direction": "NEUTRAL",
                "article_count": 0,
                "macro_overlay": None,
                "market_regime": "UNKNOWN",
                "summary": f"No articles found for {symbol} (consecutive failures: {sentiment_result['consecutive_failures']})",
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }

        articles = sentiment_result["articles"]
        avg_score = sentiment_result["avg_score"]
        corrected_score = sentiment_result["corrected_score"]
        macro_overlay = sentiment_result["macro_overlay"]

        # Confidence: article volume + signal strength
        volume_boost = min(len(articles) / 10, 0.3)  # More articles → more confidence
        signal_strength = abs(corrected_score)
        confidence = min(signal_strength * 0.6 + volume_boost + 0.15, 0.95)

        # Direction thresholds (asymmetric: bearish news travels faster)
        if corrected_score > 0.25:
            direction = "LONG"
        elif corrected_score < -0.20:
            direction = "SHORT"
        else:
            direction = "NEUTRAL"

        # 5-tier market regime classification
        if corrected_score > 0.6:
            market_regime = "EXTREME_GREED"
        elif corrected_score > 0.3:
            market_regime = "RISK_ON"
        elif corrected_score > -0.2:
            market_regime = "NEUTRAL"
        elif corrected_score > -0.45:
            market_regime = "RISK_OFF"
        else:
            market_regime = "EXTREME_FEAR"

        # Sentiment momentum: compare with recent decisions
        sentiment_momentum = await self._compute_sentiment_momentum(symbol, corrected_score)

        result = {
            "agent": self.name,
            "symbol": symbol,
            "sentiment_score": round(corrected_score, 4),
            "raw_score": round(avg_score, 4),
            "confidence": round(confidence, 4),
            "direction": direction,
            "article_count": len(articles),
            "bias_correction": round(self.bias_correction, 4),
            "macro_overlay": round(macro_overlay, 4) if macro_overlay is not None else None,
            "market_regime": market_regime,
            "regime_strength": round(abs(corrected_score), 4),
            "sentiment_momentum": round(sentiment_momentum, 4),
            "summary": (
                f"Analyzed {len(articles)} articles for {symbol}: "
                f"sentiment={corrected_score:+.2f}, regime={market_regime}, "
                f"momentum={sentiment_momentum:+.2f}"
            ),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

        # Persist decision to memory
        await self.memory.store_decision(symbol, result)

        return result

    async def _fetch_articles(self, symbol: str) -> list[dict]:
        """Fetch and filter articles from primary RSS feeds."""
        return await self._fetch_from_feeds(symbol, self.feeds)

    async def _fetch_articles_fallback(self, symbol: str) -> list[dict]:
        """Fetch from fallback feeds when primary feeds repeatedly fail."""
        logger.warning(f"[{self.name}] falling back to secondary feeds for {symbol}")
        return await self._fetch_from_feeds(symbol, FALLBACK_FEEDS)

    async def _fetch_from_feeds(self, symbol: str, feed_urls: list[str]) -> list[dict]:
        """Fetch articles from a list of feed URLs, filter by symbol relevance."""
        articles = []
        symbol_clean = symbol.lower().replace("usdt", "").replace("busd", "").replace("usdc", "")

        async def fetch_feed(url: str) -> list[dict]:
            try:
                # feedparser is sync — run in thread pool to avoid blocking
                feed = await asyncio.get_running_loop().run_in_executor(
                    None, feedparser.parse, url
                )
                results = []
                for entry in feed.entries[:15]:
                    title = entry.get("title", "").lower()
                    summary = entry.get("summary", "").lower()
                    if symbol_clean in title or symbol_clean in summary or "crypto" in title:
                        results.append({
                            "title": entry.get("title", ""),
                            "summary": entry.get("summary", "")[:500],
                            "source": url,
                            "published": entry.get("published", ""),
                        })
                return results
            except (OSError, ConnectionError, TimeoutError, ValueError, KeyError) as e:
                logger.warning(f"[{self.name}] feed error ({url}): {e}")
                return []

        results = await asyncio.gather(*[fetch_feed(url) for url in feed_urls])
        for batch in results:
            articles.extend(batch)

        return articles[:25]  # Cap at 25 articles

    def _score_article(self, article: dict, symbol: str) -> float:
        """Score article sentiment using keyword weights + TextBlob NLP hybrid + time decay.

        Returns a score in [-1.0, 1.0] where:
        - Negative → bearish/panic
        - Positive → bullish/euphoria
        - Zero → neutral
        """
        text = f"{article['title']} {article['summary']}".lower()

        # Keyword scoring
        keyword_score = 0.0
        keyword_matches = 0
        for word, weight in {**PANIC_WORDS, **EUPHORIA_WORDS}.items():
            if word in text:
                keyword_score += weight
                keyword_matches += 1

        keyword_avg = keyword_score / max(keyword_matches, 1)

        # TextBlob NLP polarity
        try:
            blob = TextBlob(article["title"] + " " + article.get("summary", ""))
            nlp_score = blob.sentiment.polarity
        except (ValueError, AttributeError, UnicodeDecodeError) as e:
            logger.debug("TextBlob analysis failed: %s", e)
            nlp_score = 0.0

        # Title-weighted: headlines carry 1.5x signal of body text
        title_blob = TextBlob(article["title"])
        title_nlp = title_blob.sentiment.polarity

        # Time decay: articles older than 24h get reduced weight
        time_weight = 0.7  # Default for unparseable dates
        published = article.get("published", "")
        if published:
            try:
                from email.utils import parsedate_to_datetime
                pub_dt = parsedate_to_datetime(published)
                age_hours = (datetime.now(timezone.utc) - pub_dt).total_seconds() / 3600
                time_weight = max(0.3, 1.0 - (age_hours / 72))  # Decay over 72h, floor at 0.3
            except (ValueError, OverflowError, TypeError) as e:
                logger.debug("Date parsing failed for '%s': %s", published, e)
                time_weight = 0.7

        # Final blend: 50% keywords, 30% title NLP, 20% body NLP — scaled by time decay
        combined = (0.50 * keyword_avg + 0.30 * title_nlp + 0.20 * nlp_score) * time_weight
        return max(-1.0, min(1.0, combined))

    async def _compute_sentiment_momentum(self, symbol: str, current_score: float) -> float:
        """Compare current sentiment to recent history for momentum detection.

        Returns a value in [-0.5, 0.5] where positive = improving sentiment.
        """
        try:
            recent = await self.memory.get_recent_decisions(symbol, limit=5)
            if not recent:
                return 0.0

            past_scores = []
            for d in recent:
                content = d.get("content", {})
                if isinstance(content, dict):
                    score = content.get("sentiment_score", None)
                    if score is not None:
                        past_scores.append(float(score))

            if not past_scores:
                return 0.0

            avg_past = sum(past_scores) / len(past_scores)
            momentum = current_score - avg_past
            return max(-0.5, min(0.5, momentum))
        except (OSError, ConnectionError, TimeoutError, ValueError, KeyError, TypeError) as e:
            logger.warning(f"[{self.name}] sentiment momentum calc failed: {e}")
            return 0.0

    async def _compute_macro_overlay(self) -> float:
        """Assess macro risk-off/risk-on environment from recent headlines."""
        articles = []
        try:
            feed = await asyncio.get_running_loop().run_in_executor(
                None, feedparser.parse, "https://feeds.reuters.com/reuters/businessNews"
            )
            for entry in feed.entries[:10]:
                articles.append(entry.get("title", "").lower())
        except (OSError, ConnectionError, TimeoutError, ValueError, KeyError) as e:
            logger.warning("Macro overlay feed fetch failed: %s", e)
            return 0.0

        if not articles:
            return 0.0

        risk_off_count = sum(
            1 for a in articles
            if any(term in a for term in RISK_OFF_MACRO)
        )
        # Score from -1 (heavy risk-off) to 0 (neutral macro)
        overlay = -min(risk_off_count / 5, 1.0)
        return overlay

    def apply_feedback(self, actual_outcome: float, symbol: Optional[str] = None):
        """Update bias correction based on actual market outcome (online learning).

        Args:
            actual_outcome: Realized direction in [-1.0, 1.0] (negative=SHORT, positive=LONG)
            symbol: Optional symbol for logging context
        """
        learning_rate = 0.03  # Conservative update rate
        error = actual_outcome - self.bias_correction
        self.bias_correction += learning_rate * error

        # Clamp bias to reasonable range
        self.bias_correction = max(-0.3, min(0.3, self.bias_correction))

        self.feedback_history.append(actual_outcome)
        if len(self.feedback_history) > 100:
            self.feedback_history = self.feedback_history[-100:]

        logger.info(
            f"[{self.name}] feedback applied"
            + (f" for {symbol}" if symbol else "")
            + f": outcome={actual_outcome:+.2f}, new_bias={self.bias_correction:+.4f}"
        )

    @property
    def bias_calibration_quality(self) -> str:
        """Assess how well calibrated the bias correction is."""
        if len(self.feedback_history) < 10:
            return "insufficient_data"
        recent = self.feedback_history[-20:]
        avg_error = abs(sum(recent) / len(recent) - self.bias_correction)
        if avg_error < 0.05:
            return "well_calibrated"
        elif avg_error < 0.15:
            return "moderate"
        return "needs_recalibration"


    async def revise(self, own_r1, context):
        from src.core.pipeline import AgentAnalysis
        revised_confidence = own_r1.confidence
        tech = context.analyses.get("technical_analyst")
        if tech:
            if tech.direction == own_r1.direction:
                revised_confidence *= 1.05
            elif tech.confidence > 0.7:
                revised_confidence *= 0.85
        return AgentAnalysis(agent_name=self.name, direction=own_r1.direction,
            confidence=min(1.0, revised_confidence), key_levels=own_r1.key_levels,
            reasoning={**own_r1.reasoning, "r2_revised": True})


# Global singleton
alpha_scout = AlphaScoutAgent()
