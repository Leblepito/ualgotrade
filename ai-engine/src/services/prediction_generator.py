"""Prediction auto-generator — creates fresh binary predictions for major crypto pairs.

Called by the APScheduler task in src/tasks/scheduler.py.
Generates predictions for configured symbols and timeframes using
live Binance prices as reference.

Timeframe → resolve_at offset:
  1h  → 1 hour from now
  4h  → 4 hours from now
  24h → 24 hours from now
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import Optional

logger = logging.getLogger(__name__)

SYMBOLS: list[str] = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT"]
TIMEFRAMES: list[str] = ["1h", "4h", "24h"]

_TIMEFRAME_DELTA: dict[str, timedelta] = {
    "1h": timedelta(hours=1),
    "4h": timedelta(hours=4),
    "24h": timedelta(hours=24),
}

_QUESTION_TEMPLATES: dict[str, str] = {
    "1h": "Will {symbol} be higher than {ref_price:.2f} in 1 hour?",
    "4h": "Will {symbol} be higher than {ref_price:.2f} in 4 hours?",
    "24h": "Will {symbol} be higher than {ref_price:.2f} in 24 hours?",
}


async def _fetch_price(symbol: str) -> Optional[float]:
    """Fetch current price from Binance spot API."""
    try:
        import httpx
        async with httpx.AsyncClient(timeout=8) as client:
            resp = await client.get(
                "https://api.binance.com/api/v3/ticker/price",
                params={"symbol": symbol},
            )
            if resp.status_code == 200:
                return float(resp.json()["price"])
    except Exception as e:
        logger.warning("Price fetch failed for %s: %s", symbol, e)
    return None


async def generate_predictions(
    symbols: list[str] = SYMBOLS,
    timeframes: list[str] = TIMEFRAMES,
) -> list[dict]:
    """Generate one prediction per (symbol, timeframe) combination.

    Skips any symbol for which the Binance price cannot be fetched.
    Returns list of created prediction dicts.
    """
    from src.services.prediction_service import prediction_service

    created = []
    now = datetime.now(timezone.utc)

    for symbol in symbols:
        price = await _fetch_price(symbol)
        if price is None:
            logger.warning("Skipping prediction generation for %s — price unavailable", symbol)
            continue

        for tf in timeframes:
            delta = _TIMEFRAME_DELTA.get(tf)
            if not delta:
                logger.warning("Unknown timeframe %r — skipping", tf)
                continue

            resolve_at = now + delta
            question = _QUESTION_TEMPLATES[tf].format(
                symbol=symbol.replace("USDT", ""),
                ref_price=price,
            )

            try:
                pred = await prediction_service.create_prediction(
                    type="price_direction",
                    symbol=symbol,
                    question=question,
                    reference_price=price,
                    resolve_at=resolve_at,
                    target_price=None,
                )
                created.append(pred)
                logger.debug(
                    "Generated prediction: %s %s ref=%.4f resolve=%s",
                    symbol, tf, price, resolve_at.isoformat(),
                )
            except Exception as e:
                logger.error(
                    "Failed to generate prediction for %s/%s: %s", symbol, tf, e
                )

    logger.info("Generated %d predictions (%d symbols × %d timeframes)", len(created), len(symbols), len(timeframes))
    return created


async def resolve_due_predictions() -> list[dict]:
    """Resolve all open predictions whose resolve_at has passed."""
    from src.services.prediction_service import prediction_service
    from src.services.db import db_pool

    results = []

    if db_pool.is_in_memory:
        # In-memory: check cached predictions
        from src.services.prediction_service import _mem_store
        now = datetime.now(timezone.utc)
        async with _mem_store._lock:
            due_ids = [
                pid for pid, p in _mem_store._predictions.items()
                if p["status"] == "open" and p["resolve_at"] <= now
            ]
        for pred_id in due_ids:
            try:
                result = await prediction_service.resolve_prediction(pred_id)
                results.append(result)
            except Exception as e:
                logger.error("Failed to resolve prediction %s: %s", pred_id, e)
        return results

    rows = await db_pool.fetch(
        """SELECT id FROM predictions
           WHERE status = 'open' AND resolve_at <= now()""",
    )
    for row in rows:
        pred_id = str(row["id"])
        try:
            result = await prediction_service.resolve_prediction(pred_id)
            results.append(result)
        except Exception as e:
            logger.error("Failed to resolve prediction %s: %s", pred_id, e)

    if results:
        logger.info("Resolved %d due predictions", len(results))
    return results
