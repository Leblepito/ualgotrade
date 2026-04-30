"""efloud per-cycle runtime helpers — separated from orchestrator for testability.

Pure functions over async IO; the orchestrator wires them into its loop.

Why split out: keeping signal-pipeline plumbing (OHLCV fetch + dict->list
conversion) in this module means the orchestrator's loop logic stays tiny
and testable, and signal callers don't need to know about binance_ws's
dict-per-candle output shape.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any

from src.services.binance_ws import get_recent_candles

from .config import EfloudConfig

log = logging.getLogger(__name__)


def _candle_dict_to_list(candle: dict) -> list:
    """Convert binance_ws dict candle to Binance raw kline list shape.

    efloud's signals._ohlcv_to_df expects [open_time, open, high, low, close, volume, ...]
    indexed positionally. binance_ws.get_recent_candles returns dicts, so
    convert at this helper boundary rather than touching every signal site.
    """
    return [
        candle["open_time"],
        candle["open"],
        candle["high"],
        candle["low"],
        candle["close"],
        candle["volume"],
        candle.get("close_time", 0),
    ]


async def fetch_ohlcv_for_symbol(
    symbol: str, config: EfloudConfig, *, limit: int = 200
) -> dict[str, list]:
    """Fetch the timeframes efloud needs, converted to kline-list shape.

    Returns a dict mapping timeframe code -> list[list] (Binance raw kline
    shape). Failed timeframes are absent or empty; total failure returns
    a dict where all values are empty lists. Callers should treat empty as
    "no usable data this cycle" and skip the symbol.
    """
    tfs: list[str] = [config.htf, config.mtf, config.entry]
    if config.daily:
        tfs.append(config.daily)

    async def _fetch_one(tf: str) -> tuple[str, list]:
        try:
            raw = await get_recent_candles(symbol, tf, limit=limit)
        except Exception as exc:
            log.warning(
                "efloud fetch_ohlcv_for_symbol(%s, %s): %s — skipping tf",
                symbol, tf, exc,
            )
            return tf, []
        try:
            return tf, [_candle_dict_to_list(c) for c in raw]
        except (KeyError, TypeError) as exc:
            log.warning(
                "efloud fetch_ohlcv_for_symbol(%s, %s): bad candle shape: %s",
                symbol, tf, exc,
            )
            return tf, []

    results = await asyncio.gather(
        *[_fetch_one(tf) for tf in tfs],
        return_exceptions=False,
    )
    return {tf: klines for tf, klines in results}
