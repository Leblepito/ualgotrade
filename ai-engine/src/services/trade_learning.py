"""Trade Learning Service — analyzes stopped-out trades, categorizes failures,
stores lessons in ualgo_trade_lessons, and publishes them so agents can adapt."""

import json
import logging
from datetime import datetime, timezone

from src.core.message_bus import (
    AgentMessage,
    TOPIC_TRADE_CLOSED,
    TOPIC_TRADE_LESSON,
    message_bus,
)
from src.services.db import db_pool

logger = logging.getLogger(__name__)


# ── Stop-loss categorization ─────────────────────────────────────────

def categorize_stop(payload: dict) -> str:
    """Determine why a stop-loss was hit.

    Categories:
        volatility_spike  — exit_price_vs_entry_atr > 3.0
        premature_sl      — SL distance < 0.8 * ATR%  (too tight)
        trend_reversal    — exit_price_vs_entry_atr > 1.5
        wrong_setup       — everything else
    """
    exit_vs_atr = payload.get("exit_price_vs_entry_atr") or 0.0
    atr_pct = payload.get("entry_atr_pct") or 0.0

    # Calculate SL distance percentage from entry/exit prices
    entry_price = payload.get("entry_price") or 0.0
    exit_price = payload.get("exit_price") or 0.0
    if entry_price > 0:
        sl_distance_pct = abs(exit_price - entry_price) / entry_price * 100
    else:
        sl_distance_pct = 0.0

    if exit_vs_atr > 3.0:
        return "volatility_spike"
    if atr_pct > 0 and sl_distance_pct < atr_pct * 0.8:
        return "premature_sl"
    if exit_vs_atr > 1.5:
        return "trend_reversal"
    return "wrong_setup"


# ── Recommendation templates ─────────────────────────────────────────

_TEMPLATES: dict[str, str] = {
    "premature_sl": "Widen SL by 0.5 ATR for {setup} entries in {regime} regime",
    "volatility_spike": "Add volatility filter: skip {setup} when ATR% > {threshold}",
    "trend_reversal": "Add trend confirmation for {setup} in {regime} — check higher TF structure",
    "wrong_setup": "Review {setup} entry criteria — pattern may be unreliable in {regime}",
}


def build_recommendation(category: str, payload: dict) -> str:
    """Build a human-readable recommendation from the stop category."""
    setup = payload.get("setup_type") or "unknown"
    regime = payload.get("entry_market_regime") or "unknown"
    atr_pct = payload.get("entry_atr_pct") or 0.0
    # Threshold is 1.5x the ATR% that caused the spike
    threshold = f"{atr_pct * 1.5:.2f}%" if atr_pct else "high"

    template = _TEMPLATES.get(category, _TEMPLATES["wrong_setup"])
    return template.format(setup=setup, regime=regime, threshold=threshold)


# ── Event handler ────────────────────────────────────────────────────

async def _on_trade_closed(msg: AgentMessage) -> None:
    """Handle trade.closed — if exit_reason is stop_loss, extract a lesson."""
    p = msg.payload
    exit_reason = p.get("exit_reason")

    if exit_reason != "stop_loss":
        return  # only learn from stop-loss exits

    symbol = p.get("symbol", "UNKNOWN")
    direction = p.get("side", "UNKNOWN")

    category = categorize_stop(p)
    recommendation = build_recommendation(category, p)

    pattern_data: dict = {
        "entry_rsi": p.get("entry_rsi"),
        "entry_ew_wave": p.get("entry_ew_wave"),
        "entry_smc_zone": p.get("entry_smc_zone"),
        "entry_funding_rate": p.get("entry_funding_rate"),
        "entry_volume_ratio": p.get("entry_volume_ratio"),
        "entry_atr_pct": p.get("entry_atr_pct"),
        "exit_rsi": p.get("exit_rsi"),
        "exit_price_vs_entry_atr": p.get("exit_price_vs_entry_atr"),
        "realized_pnl": p.get("realized_pnl"),
        "realized_pnl_pct": p.get("realized_pnl_pct"),
    }

    setup_type = p.get("setup_type")
    market_regime = p.get("entry_market_regime")
    trade_id = p.get("trade_id")
    signal_id = p.get("signal_id")

    # Persist lesson
    try:
        await db_pool.execute(
            """INSERT INTO ualgo_trade_lessons
               (symbol, direction, setup_type, stop_category, market_regime,
                pattern, recommendation, trade_id, signal_id, weight)
               VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10)""",
            symbol, direction, setup_type, category, market_regime,
            json.dumps(pattern_data), recommendation, trade_id, signal_id, 1.0,
        )
    except Exception as e:
        logger.error("Failed to insert trade lesson: %s", e)

    # Publish lesson for other agents
    lesson_payload = {
        "symbol": symbol,
        "direction": direction,
        "setup_type": setup_type,
        "stop_category": category,
        "market_regime": market_regime,
        "recommendation": recommendation,
        "pattern": pattern_data,
        "trade_id": trade_id,
        "signal_id": signal_id,
    }

    await message_bus.broadcast(
        sender="trade_learning",
        topic=TOPIC_TRADE_LESSON,
        payload=lesson_payload,
    )

    logger.info(
        "Trade lesson recorded: %s %s — %s (%s)",
        symbol, direction, category, recommendation,
    )


# ── Query interface ──────────────────────────────────────────────────

async def get_lessons_for_symbol(symbol: str, limit: int = 10) -> list[dict]:
    """Retrieve recent lessons for a symbol so agents can adjust before signalling."""
    rows = await db_pool.fetch(
        """SELECT symbol, direction, setup_type, stop_category, market_regime,
                  pattern, recommendation, weight, created_at
           FROM ualgo_trade_lessons
           WHERE symbol = $1
           ORDER BY created_at DESC
           LIMIT $2""",
        symbol, limit,
    )
    results: list[dict] = []
    for r in rows:
        results.append({
            "symbol": r["symbol"],
            "direction": r["direction"],
            "setup_type": r["setup_type"],
            "stop_category": r["stop_category"],
            "market_regime": r["market_regime"],
            "pattern": r["pattern"] if isinstance(r["pattern"], dict) else {},
            "recommendation": r["recommendation"],
            "weight": r["weight"],
            "created_at": r["created_at"].isoformat() if hasattr(r["created_at"], "isoformat") else str(r["created_at"]),
        })
    return results


# ── Registration ─────────────────────────────────────────────────────

def register_trade_learning_handlers() -> None:
    """Subscribe trade learning handlers to the message bus. Call at startup."""
    message_bus.subscribe(TOPIC_TRADE_CLOSED, _on_trade_closed)
    logger.info("Trade learning handlers registered")
