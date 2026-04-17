"""Indicator API endpoints — MACD, RSI Divergence, Multi-Timeframe analysis."""

import asyncio
import logging
import re

import httpx
import numpy as np
from fastapi import APIRouter, HTTPException, Query, Request

from src.api.rate_limit import limiter
from src.indicators.macd import compute_macd
from src.indicators.rsi_divergence import detect_rsi_divergence
from src.indicators.multi_timeframe import analyze_multi_timeframe

logger = logging.getLogger(__name__)

router = APIRouter()

BINANCE_KLINES_URL = "https://api.binance.com/api/v3/klines"

VALID_INTERVALS = {
    "1m", "3m", "5m", "15m", "30m",
    "1h", "2h", "4h", "6h", "8h", "12h",
    "1d", "3d", "1w", "1M",
}

DEFAULT_MTF_TIMEFRAMES = ["1m", "5m", "15m", "1h", "4h", "1d"]

_SYMBOL_RE = re.compile(r"^[A-Z0-9]{2,20}$")


async def _fetch_closes(symbol: str, interval: str, limit: int) -> np.ndarray:
    """Fetch closing prices from Binance REST API.

    Raises HTTPException on failure.
    """
    if not _SYMBOL_RE.match(symbol.upper()):
        raise HTTPException(status_code=400, detail="Invalid symbol format")

    if interval not in VALID_INTERVALS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid interval '{interval}'. Valid: {sorted(VALID_INTERVALS)}",
        )

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                BINANCE_KLINES_URL,
                params={"symbol": symbol.upper(), "interval": interval, "limit": limit},
            )
            if resp.status_code != 200:
                raise HTTPException(
                    status_code=502,
                    detail=f"Binance API error {resp.status_code}: {resp.text[:200]}",
                )
            klines = resp.json()
            # kline format: [open_time, open, high, low, close, volume, ...]
            closes = np.array([float(k[4]) for k in klines], dtype=float)
            if len(closes) == 0:
                raise HTTPException(
                    status_code=404,
                    detail=f"No data returned for {symbol.upper()} {interval}",
                )
            return closes
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Binance klines fetch failed: %s", e)
        raise HTTPException(status_code=503, detail=f"Binance unreachable: {e}")


@router.get("/macd/{symbol}")
@limiter.limit("60/minute")
async def get_macd(
    request: Request,
    symbol: str,
    interval: str = Query("1h", description="Kline interval"),
    limit: int = Query(100, ge=35, le=500, description="Number of candles"),
    fast: int = Query(12, ge=2, le=50),
    slow: int = Query(26, ge=5, le=100),
    signal_period: int = Query(9, ge=2, le=50),
) -> dict:
    """Compute MACD for a symbol.

    Returns MACD line, signal line, histogram (last 20 values), current values,
    and crossover status (bullish_cross / bearish_cross / none).
    """
    closes = await _fetch_closes(symbol, interval, limit)
    result = compute_macd(closes, fast=fast, slow=slow, signal_period=signal_period)
    return {
        "symbol": symbol.upper(),
        "interval": interval,
        "candles": len(closes),
        **result,
    }


@router.get("/rsi-divergence/{symbol}")
@limiter.limit("60/minute")
async def get_rsi_divergence(
    request: Request,
    symbol: str,
    interval: str = Query("1h", description="Kline interval"),
    limit: int = Query(100, ge=30, le=500, description="Number of candles"),
    rsi_period: int = Query(14, ge=2, le=50),
    pivot_window: int = Query(5, ge=2, le=20),
) -> dict:
    """Detect RSI divergence for a symbol.

    Returns RSI data, divergence type (bullish/bearish/none), pivot points,
    and a human-readable description.
    """
    closes = await _fetch_closes(symbol, interval, limit)
    result = detect_rsi_divergence(closes, period=rsi_period, pivot_window=pivot_window)
    return {
        "symbol": symbol.upper(),
        "interval": interval,
        "candles": len(closes),
        **result,
    }


@router.get("/multi-timeframe/{symbol}")
@limiter.limit("30/minute")
async def get_multi_timeframe(
    request: Request,
    symbol: str,
    timeframes: str = Query(
        "1m,5m,15m,1h,4h,1d",
        description="Comma-separated timeframes",
    ),
    limit: int = Query(100, ge=30, le=500, description="Candles per timeframe"),
) -> dict:
    """Multi-timeframe analysis: RSI + MACD + Bollinger + trend for each TF.

    Returns per-timeframe indicators plus overall consensus and strength.
    """
    tf_list = [tf.strip() for tf in timeframes.split(",") if tf.strip()]
    if not tf_list:
        raise HTTPException(status_code=400, detail="At least one timeframe required")
    if len(tf_list) > 8:
        raise HTTPException(status_code=400, detail="Maximum 8 timeframes allowed")

    for tf in tf_list:
        if tf not in VALID_INTERVALS:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid timeframe '{tf}'. Valid: {sorted(VALID_INTERVALS)}",
            )

    # Fetch all timeframes concurrently
    async def _fetch_tf(tf: str) -> tuple[str, np.ndarray | None]:
        try:
            closes = await _fetch_closes(symbol, tf, limit)
            return (tf, closes)
        except Exception as e:
            logger.warning("Failed to fetch %s %s: %s", symbol, tf, e)
            return (tf, None)

    results = await asyncio.gather(*[_fetch_tf(tf) for tf in tf_list])

    tf_data: dict[str, np.ndarray] = {}
    errors: list[str] = []
    for tf, closes in results:
        if closes is not None:
            tf_data[tf] = closes
        else:
            errors.append(tf)

    if not tf_data:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to fetch data for all timeframes: {errors}",
        )

    analysis = analyze_multi_timeframe(tf_data)
    return {
        "symbol": symbol.upper(),
        "requested_timeframes": tf_list,
        "errors": errors,
        **analysis,
    }
