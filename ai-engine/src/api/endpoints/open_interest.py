"""Multi-exchange Open Interest endpoint — powered by CCXT async."""

import asyncio
import re
import time as _time
from typing import Any

from fastapi import APIRouter, HTTPException, Query

import ccxt.async_support as ccxt

router = APIRouter(prefix="/api/v1/open-interest", tags=["open-interest"])

# Top 20 symbols for OI dashboard (USDT-M perpetuals)
TOP_SYMBOLS = [
    "BTC/USDT:USDT",
    "ETH/USDT:USDT",
    "SOL/USDT:USDT",
    "BNB/USDT:USDT",
    "XRP/USDT:USDT",
    "DOGE/USDT:USDT",
    "ADA/USDT:USDT",
    "AVAX/USDT:USDT",
    "LINK/USDT:USDT",
    "DOT/USDT:USDT",
    "MATIC/USDT:USDT",
    "UNI/USDT:USDT",
    "LTC/USDT:USDT",
    "ATOM/USDT:USDT",
    "FIL/USDT:USDT",
    "NEAR/USDT:USDT",
    "OP/USDT:USDT",
    "ARB/USDT:USDT",
    "SUI/USDT:USDT",
    "TRX/USDT:USDT",
]

# Primary exchange for OI data — Binance USDT-M futures is the most liquid and reliable
_PRIMARY_EXCHANGE = "binanceusdm"

# Secondary exchanges for per-exchange breakdown
_BREAKDOWN_EXCHANGES: dict[str, Any] = {
    "binance": ccxt.binanceusdm,
    "bybit": ccxt.bybit,
    "okx": ccxt.okx,
}

# In-memory cache
_cache_top: dict[str, Any] = {}
_cache_top_time: float = 0.0
_cache_detail: dict[str, Any] = {}
_cache_detail_time: dict[str, float] = {}
_CACHE_TTL = 300  # 5 minutes


async def _fetch_oi_binance(symbol: str, exchange: Any) -> dict | None:
    """Fetch open interest for one symbol from Binance futures. Returns None on failure."""
    try:
        oi = await exchange.fetch_open_interest(symbol)
        ticker = await exchange.fetch_ticker(symbol)
        return {
            "oi_value": oi.get("openInterestValue"),       # USD value
            "oi_amount": oi.get("openInterest"),            # contract amount
            "price": ticker.get("last"),
            "change_24h": ticker.get("percentage"),         # 24h price change %
            "volume_24h": ticker.get("quoteVolume"),        # 24h volume in USD
        }
    except Exception:
        return None


async def _fetch_oi_bybit(symbol: str, exchange: Any) -> dict | None:
    """Fetch open interest for one symbol from Bybit."""
    try:
        oi = await exchange.fetch_open_interest(symbol)
        return {
            "oi_value": oi.get("openInterestValue"),
            "oi_amount": oi.get("openInterest"),
        }
    except Exception:
        return None


async def _fetch_oi_okx(symbol: str, exchange: Any) -> dict | None:
    """Fetch open interest for one symbol from OKX."""
    try:
        oi = await exchange.fetch_open_interest(symbol)
        return {
            "oi_value": oi.get("openInterestValue"),
            "oi_amount": oi.get("openInterest"),
        }
    except Exception:
        return None


async def _build_coin_oi(symbol: str, binance: Any) -> dict:
    """Build full OI record for one coin using Binance as primary source."""
    base = symbol.split("/")[0]  # BTC from BTC/USDT:USDT

    data = await _fetch_oi_binance(symbol, binance)

    if data is None:
        return {
            "symbol": base,
            "oi_value": None,
            "oi_change_24h": None,
            "oi_over_volume": None,
            "price": None,
            "change_24h": None,
            "volume_24h": None,
            "exchanges": {},
            "error": "fetch_failed",
        }

    oi_value = data["oi_value"]
    volume_24h = data["volume_24h"]
    oi_over_volume = (oi_value / volume_24h) if (oi_value and volume_24h and volume_24h > 0) else None

    return {
        "symbol": base,
        "oi_value": oi_value,
        "oi_change_24h": None,   # Requires historical — not fetched here for speed
        "oi_over_volume": oi_over_volume,
        "price": data["price"],
        "change_24h": data["change_24h"],
        "volume_24h": volume_24h,
        "exchanges": {"binance": oi_value},
    }


@router.get("/top")
async def get_top_oi():
    """
    Fetch Open Interest for top 20 coins from Binance USDT-M futures.

    Returns sorted by OI value descending. 5-minute cache.
    """
    global _cache_top, _cache_top_time

    if _cache_top and _time.time() - _cache_top_time < _CACHE_TTL:
        return {**_cache_top, "cached": True}

    binance = ccxt.binanceusdm({"enableRateLimit": True})
    try:
        tasks = [_build_coin_oi(sym, binance) for sym in TOP_SYMBOLS]
        results: list[dict] = await asyncio.gather(*tasks)
    finally:
        try:
            await binance.close()
        except Exception:
            pass

    # Filter out errors and sort by OI value
    valid = [r for r in results if r.get("oi_value") is not None]
    valid.sort(key=lambda x: x["oi_value"] or 0, reverse=True)

    total_oi = sum(r["oi_value"] for r in valid)
    response: dict[str, Any] = {
        "coins": valid,
        "total_oi_usd": total_oi,
        "coin_count": len(valid),
        "cached": False,
    }

    _cache_top = response
    _cache_top_time = _time.time()
    return {**response, "cached": False}


_SYMBOL_RE = re.compile(r"^[A-Z0-9]{2,10}/[A-Z]{2,6}(:[A-Z]{2,6})?$")


@router.get("")
async def get_coin_oi(symbol: str = Query("BTC/USDT:USDT", description="CCXT unified symbol, e.g. BTC/USDT:USDT")):
    """
    Fetch Open Interest detail for a single coin with per-exchange breakdown.

    Queries Binance, Bybit, and OKX in parallel. 5-minute cache per symbol.
    """
    if not _SYMBOL_RE.match(symbol):
        raise HTTPException(status_code=422, detail="Invalid symbol format. Expected e.g. BTC/USDT:USDT")

    cache_key = symbol
    if cache_key in _cache_detail and _time.time() - _cache_detail_time.get(cache_key, 0) < _CACHE_TTL:
        return {**_cache_detail[cache_key], "cached": True}

    exchanges_instances = {name: cls({"enableRateLimit": True}) for name, cls in _BREAKDOWN_EXCHANGES.items()}

    async def _fetch_one(name: str, ex: Any) -> tuple[str, dict | None]:
        try:
            oi = await ex.fetch_open_interest(symbol)
            ticker = await ex.fetch_ticker(symbol)
            return name, {
                "oi_value": oi.get("openInterestValue"),
                "oi_amount": oi.get("openInterest"),
                "price": ticker.get("last"),
                "volume_24h": ticker.get("quoteVolume"),
            }
        except Exception as e:
            return name, {"error": str(e)[:100]}
        finally:
            try:
                await ex.close()
            except Exception:
                pass

    tasks = [_fetch_one(name, ex) for name, ex in exchanges_instances.items()]
    pairs: list[tuple[str, dict | None]] = await asyncio.gather(*tasks)

    breakdown: dict[str, Any] = dict(pairs)
    base = symbol.split("/")[0]

    # Aggregate from valid sources
    valid_oi = [v["oi_value"] for v in breakdown.values() if v and v.get("oi_value") is not None]
    avg_oi = sum(valid_oi) / len(valid_oi) if valid_oi else None
    # Prefer Binance price as primary
    binance_data = breakdown.get("binance") or {}
    price = binance_data.get("price")
    volume_24h = binance_data.get("volume_24h")

    response: dict[str, Any] = {
        "symbol": base,
        "raw_symbol": symbol,
        "oi_value": avg_oi,
        "price": price,
        "volume_24h": volume_24h,
        "oi_over_volume": (avg_oi / volume_24h) if (avg_oi and volume_24h and volume_24h > 0) else None,
        "exchanges": breakdown,
        "exchange_count": len([v for v in breakdown.values() if v and not v.get("error")]),
        "cached": False,
    }

    _cache_detail[cache_key] = response
    _cache_detail_time[cache_key] = _time.time()
    return {**response, "cached": False}
