"""Multi-exchange funding rate endpoint — powered by CCXT async."""

import asyncio
import time as _time
from typing import Any

import re

from fastapi import APIRouter, HTTPException

import ccxt.async_support as ccxt

router = APIRouter(prefix="/api/v1/funding-rates", tags=["funding-rates"])

# Exchange registry: name -> class
# binanceusdm  = Binance USDT-M futures (separate from spot ccxt.binance)
# krakenfutures = Kraken Futures (separate from spot ccxt.kraken)
EXCHANGES: dict[str, Any] = {
    "binance": ccxt.binanceusdm,   # USDT-M perpetuals — spot ccxt.binance lacks fetch_funding_rate
    "bybit":   ccxt.bybit,
    "okx":     ccxt.okx,
    "kraken":  ccxt.krakenfutures, # Kraken Futures — spot ccxt.kraken has no funding rates
    "htx":     ccxt.htx,           # formerly Huobi
    "bitmex":  ccxt.bitmex,
}

# Per-exchange symbol overrides — USDT perpetuals have different notation per exchange
SYMBOL_MAP: dict[str, str] = {
    "binance": "BTC/USDT:USDT",   # binanceusdm unified symbol
    "bybit":   "BTC/USDT:USDT",   # linear perpetual
    "okx":     "BTC/USDT:USDT",
    "kraken":  "BTC/USD:USD",     # Kraken Futures uses USD, not USDT
    "htx":     "BTC/USDT:USDT",
    "bitmex":  "BTC/USDT:USDT",
}

# In-memory cache — 5-minute TTL per symbol key
_cache: dict[str, Any] = {}
_cache_times: dict[str, float] = {}  # per-key timestamp to avoid TTL cross-contamination


async def _fetch_single(name: str, exchange_class: Any, symbol: str) -> dict:
    """Fetch funding rate from one exchange. Returns an error dict on failure."""
    primary = SYMBOL_MAP.get(name, symbol)
    # Fallback variants to try if primary fails (different exchange notation)
    fallbacks: list[str] = []
    if primary == "BTC/USDT:USDT":
        fallbacks = ["BTCUSDT", "BTC/USDT"]
    elif primary == "BTC/USD:USD":
        fallbacks = ["BTC/USD", "XBTUSD"]

    exchange = exchange_class({"enableRateLimit": True})
    last_exc: str = ""
    try:
        for sym in [primary] + fallbacks:
            try:
                funding = await exchange.fetch_funding_rate(sym)
                return {
                    "exchange": name,
                    "symbol": sym.split(":")[0],
                    "funding_rate": funding.get("fundingRate"),
                    "next_funding_rate": funding.get("nextFundingRate"),
                    "next_funding_time": funding.get("fundingDatetime"),
                    "mark_price": funding.get("markPrice"),
                }
            except Exception as exc:
                last_exc = str(exc)[:120]
                continue
        return {"exchange": name, "error": last_exc}
    finally:
        try:
            await exchange.close()
        except Exception:
            pass


_SYMBOL_RE = re.compile(r"^[A-Z0-9]{2,10}/[A-Z]{2,6}(:[A-Z]{2,6})?$")


@router.get("")
async def get_funding_rates(symbol: str = "BTC/USDT:USDT"):
    """Fetch funding rates from all configured exchanges (5-min cache)."""
    global _cache, _cache_times

    if not _SYMBOL_RE.match(symbol):
        raise HTTPException(status_code=422, detail="Invalid symbol format. Expected e.g. BTC/USDT:USDT")

    cache_key = f"funding_{symbol}"
    if cache_key in _cache and _time.time() - _cache_times.get(cache_key, 0) < 300:
        return _cache[cache_key]

    tasks = [_fetch_single(name, cls, symbol) for name, cls in EXCHANGES.items()]
    results: list[dict] = await asyncio.gather(*tasks)

    valid = [r for r in results if r.get("funding_rate") is not None]
    avg_rate = sum(r["funding_rate"] for r in valid) / len(valid) if valid else None

    response: dict[str, Any] = {
        "symbol": symbol,
        "exchanges": results,
        "average_funding_rate": avg_rate,
        "exchange_count": len(valid),
        "cached": False,
    }

    _cache[cache_key] = {**response, "cached": True}
    _cache_times[cache_key] = _time.time()
    return response


@router.get("/multi")
async def get_multi_funding(symbols: str = "BTC/USDT:USDT,ETH/USDT:USDT,SOL/USDT:USDT"):
    """Fetch funding rates for multiple symbols from Binance (speed-optimised)."""
    symbol_list = [s.strip() for s in symbols.split(",")][:20]

    exchange = ccxt.binanceusdm({"enableRateLimit": True})
    results: list[dict] = []
    try:
        for sym in symbol_list:
            try:
                fr = await exchange.fetch_funding_rate(sym)
                results.append({
                    "symbol": sym.split(":")[0],
                    "funding_rate": fr.get("fundingRate"),
                    "mark_price": fr.get("markPrice"),
                })
            except Exception as exc:
                results.append({"symbol": sym.split(":")[0], "error": str(exc)[:80]})
    finally:
        try:
            await exchange.close()
        except Exception:
            pass

    return {"rates": results}
