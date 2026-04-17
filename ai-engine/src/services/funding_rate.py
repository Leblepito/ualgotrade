"""Fetch funding rate data from Binance Futures API.

Used by the trading bot to incorporate funding rate signals into setup scoring.
Funding rates are collected every 8 hours on Binance (00:00, 08:00, 16:00 UTC).
"""

import logging

import httpx

logger = logging.getLogger(__name__)

_PREMIUM_INDEX_URL = "https://fapi.binance.com/fapi/v1/premiumIndex"
_FUNDING_RATE_URL = "https://fapi.binance.com/fapi/v1/fundingRate"
_BYBIT_TICKERS_URL = "https://api.bybit.com/v5/market/tickers"
_TIMEOUT = 10


async def get_funding_rate(symbol: str = "BTCUSDT") -> dict:
    """Get current funding rate for a symbol from Binance (with Bybit fallback).

    Returns:
        dict with keys: symbol, funding_rate (decimal), rate_pct (percentage),
        next_funding_time (unix ms)
    """
    # Try Binance first
    try:
        async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
            resp = await client.get(_PREMIUM_INDEX_URL, params={"symbol": symbol})
            if resp.status_code == 200:
                data = resp.json()
                return {
                    "symbol": data["symbol"],
                    "funding_rate": float(data["lastFundingRate"]),
                    "rate_pct": float(data["lastFundingRate"]) * 100,
                    "next_funding_time": int(data.get("nextFundingTime", 0)),
                }
    except Exception as e:
        logger.debug("Binance funding rate failed for %s: %s", symbol, e)

    # Fallback: Bybit
    try:
        async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
            resp = await client.get(
                _BYBIT_TICKERS_URL,
                params={"category": "linear", "symbol": symbol},
            )
            if resp.status_code == 200:
                data = resp.json()
                items = data.get("result", {}).get("list", [])
                if items:
                    item = items[0]
                    rate = float(item.get("fundingRate", "0"))
                    return {
                        "symbol": symbol,
                        "funding_rate": rate,
                        "rate_pct": rate * 100,
                        "next_funding_time": int(item.get("nextFundingTime", 0)),
                    }
    except Exception as e:
        logger.debug("Bybit funding rate failed for %s: %s", symbol, e)

    # All sources failed
    logger.warning("Could not fetch funding rate for %s from any source", symbol)
    return {
        "symbol": symbol,
        "funding_rate": 0.0,
        "rate_pct": 0.0,
        "next_funding_time": 0,
    }
