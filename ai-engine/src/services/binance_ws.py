"""Binance REST client for OHLCV price data with synthetic fallback."""

import logging
import math
import random
import time
from collections import defaultdict

import httpx

logger = logging.getLogger(__name__)

# In-memory candle cache
_candle_cache: dict[str, list[dict]] = defaultdict(list)
_MAX_CANDLES = 500

# Base prices for synthetic data generation (all 50 bot symbols)
_SYNTHETIC_BASE_PRICES: dict[str, float] = {
    "BTCUSDT": 84_000.0,
    "ETHUSDT": 2_300.0,
    "BNBUSDT": 640.0,
    "SOLUSDT": 140.0,
    "XRPUSDT": 2.40,
    "ADAUSDT": 0.72,
    "DOGEUSDT": 0.22,
    "AVAXUSDT": 25.0,
    "DOTUSDT": 5.0,
    "LINKUSDT": 16.0,
    "MATICUSDT": 0.35,
    "UNIUSDT": 7.50,
    "ATOMUSDT": 5.50,
    "LTCUSDT": 90.0,
    "FILUSDT": 3.50,
    "APTUSDT": 5.80,
    "ARBUSDT": 0.40,
    "OPUSDT": 0.90,
    "SUIUSDT": 1.05,
    "NEARUSDT": 3.20,
    "PEPEUSDT": 0.0000085,
    "FETUSDT": 0.55,
    "RENDERUSDT": 4.20,
    "ALGOUSDT": 0.22,
    "ZRXUSDT": 0.25,
    "BALUSDT": 2.00,
    "YFIUSDT": 5_500.0,
    "SUSHIUSDT": 0.65,
    "SNXUSDT": 1.50,
    "COMPUSDT": 42.0,
    "1INCHUSDT": 0.25,
    "DYDXUSDT": 0.70,
    "CRVUSDT": 0.45,
    "ENSUSDT": 18.0,
    "GALAUSDT": 0.02,
    "AXSUSDT": 4.50,
    "MANAUSDT": 0.30,
    "SANDUSDT": 0.30,
    "GRTUSDT": 0.12,
    "WIFUSDT": 0.55,
    "INJUSDT": 12.0,
    "SEIUSDT": 0.20,
    "JUPUSDT": 0.45,
    "TIAUSDT": 3.00,
    "STXUSDT": 0.80,
    "IMXUSDT": 0.55,
    "BONKUSDT": 0.000012,
    "FLOKIUSDT": 0.000065,
    "AAVEUSDT": 175.0,
    "MKRUSDT": 1_200.0,
}

_INTERVAL_SECONDS: dict[str, int] = {
    "1m": 60, "3m": 180, "5m": 300, "15m": 900, "30m": 1800,
    "1h": 3600, "2h": 7200, "4h": 14400, "6h": 21600, "8h": 28800,
    "12h": 43200, "1d": 86400, "3d": 259200, "1w": 604800,
}


def _generate_synthetic_candles(symbol: str, interval: str = "1h", limit: int = 100) -> list[dict]:
    """Generate realistic synthetic candles when Binance is unreachable.

    Uses a simple random walk with mean-reversion and volatility clustering
    to produce candles that are plausible enough for technical analysis.
    """
    base_price = _SYNTHETIC_BASE_PRICES.get(symbol, 100.0)
    interval_sec = _INTERVAL_SECONDS.get(interval, 3600)
    now_ms = int(time.time() * 1000)

    # Volatility proportional to price (higher price → higher absolute moves)
    daily_vol = 0.025  # ~2.5% daily volatility
    candle_vol = daily_vol * math.sqrt(interval_sec / 86400)

    candles: list[dict] = []
    price = base_price * random.uniform(0.95, 1.05)  # slight random offset
    vol_state = candle_vol  # for volatility clustering

    for i in range(limit):
        open_time = now_ms - (limit - i) * interval_sec * 1000
        close_time = open_time + interval_sec * 1000 - 1

        # Random walk with mean reversion
        drift = (base_price - price) / base_price * 0.05  # pull toward base
        ret = drift + random.gauss(0, vol_state)
        price *= (1 + ret)

        # Volatility clustering (GARCH-like)
        vol_state = 0.9 * vol_state + 0.1 * candle_vol * (1 + abs(ret) / candle_vol)

        open_p = price
        close_p = price * (1 + random.gauss(0, vol_state * 0.3))

        high_p = max(open_p, close_p) * (1 + abs(random.gauss(0, vol_state * 0.5)))
        low_p = min(open_p, close_p) * (1 - abs(random.gauss(0, vol_state * 0.5)))

        volume = base_price * random.uniform(50, 500)

        candles.append({
            "open_time": open_time,
            "open": round(open_p, 8),
            "high": round(high_p, 8),
            "low": round(low_p, 8),
            "close": round(close_p, 8),
            "volume": round(volume, 2),
            "close_time": close_time,
        })

        price = close_p  # next candle opens at previous close

    logger.info(f"Generated {limit} synthetic candles for {symbol} ({interval})")
    return candles


async def get_recent_candles(symbol: str, interval: str = "1h", limit: int = 100) -> list[dict]:
    """Fetch recent candles from Binance REST API.

    Falls back to cache, then to synthetic data if unavailable.
    """
    cached = _candle_cache.get(f"{symbol}_{interval}", [])
    if cached and len(cached) >= limit:
        return cached[-limit:]

    try:
        # Try multiple Binance endpoints (some regions block api.binance.com)
        # data-api.binance.vision has no region restrictions (no 451 blocks)
        endpoints = [
            "https://data-api.binance.vision/api/v3/klines",
            "https://api1.binance.com/api/v3/klines",
            "https://api2.binance.com/api/v3/klines",
            "https://api3.binance.com/api/v3/klines",
            "https://api4.binance.com/api/v3/klines",
            "https://api.binance.com/api/v3/klines",
        ]
        params = {"symbol": symbol, "interval": interval, "limit": limit}
        data = None

        async with httpx.AsyncClient(timeout=10.0) as client:
            for url in endpoints:
                try:
                    resp = await client.get(url, params=params)
                    if resp.status_code == 451:
                        continue  # region blocked, try next
                    resp.raise_for_status()
                    data = resp.json()
                    break
                except httpx.HTTPStatusError as he:
                    if he.response.status_code == 451:
                        continue
                    raise
                except httpx.ConnectError:
                    continue

        if data is None:
            raise Exception("All Binance endpoints returned 451 or failed")

        candles = []
        for k in data:
            candles.append({
                "open_time": k[0],
                "open": float(k[1]),
                "high": float(k[2]),
                "low": float(k[3]),
                "close": float(k[4]),
                "volume": float(k[5]),
                "close_time": k[6],
            })

        # Update cache
        cache_key = f"{symbol}_{interval}"
        _candle_cache[cache_key] = candles[-_MAX_CANDLES:]

        return candles

    except Exception as e:
        logger.warning(f"Failed to fetch candles for {symbol}: {e}")
        if cached:
            return cached[-limit:]

        # Before falling back to synthetic, try to get the real current price
        # so synthetic candles at least center around the correct value
        real_price = await get_current_price(symbol)
        if real_price is not None:
            _SYNTHETIC_BASE_PRICES[symbol] = real_price
            logger.info(f"Using real price {real_price} for synthetic candles of {symbol}")
        elif symbol not in _SYNTHETIC_BASE_PRICES:
            logger.error(f"No price data available for {symbol} — synthetic will use default 100.0")

        # Fallback: generate synthetic candles for development/testing
        logger.info(f"Using synthetic candle data for {symbol}")
        synthetic = _generate_synthetic_candles(symbol, interval, limit)
        _candle_cache[f"{symbol}_{interval}"] = synthetic
        return synthetic


async def get_current_price(symbol: str) -> float | None:
    """Get current price from Binance."""
    endpoints = [
        f"https://data-api.binance.vision/api/v3/ticker/price?symbol={symbol}",
        f"https://api1.binance.com/api/v3/ticker/price?symbol={symbol}",
        f"https://api2.binance.com/api/v3/ticker/price?symbol={symbol}",
        f"https://api3.binance.com/api/v3/ticker/price?symbol={symbol}",
        f"https://api.binance.com/api/v3/ticker/price?symbol={symbol}",
    ]
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            for url in endpoints:
                try:
                    resp = await client.get(url)
                    if resp.status_code == 451:
                        continue
                    resp.raise_for_status()
                    return float(resp.json()["price"])
                except (httpx.HTTPStatusError, httpx.ConnectError):
                    continue
        logger.error(f"All Binance price endpoints failed for {symbol}")
        return None
    except Exception as e:
        logger.error(f"Failed to get price for {symbol}: {e}")
        return None


async def get_24h_volume(symbol: str) -> float:
    """Get 24h quote volume for a symbol from Binance.

    Returns the quoteVolume (volume in quote currency, e.g. USDT).
    Returns 0.0 on failure.
    """
    endpoints = [
        "https://data-api.binance.vision/api/v3/ticker/24hr",
        "https://api1.binance.com/api/v3/ticker/24hr",
        "https://api2.binance.com/api/v3/ticker/24hr",
        "https://api3.binance.com/api/v3/ticker/24hr",
        "https://api.binance.com/api/v3/ticker/24hr",
    ]
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            for url in endpoints:
                try:
                    resp = await client.get(url, params={"symbol": symbol})
                    if resp.status_code == 451:
                        continue
                    resp.raise_for_status()
                    return float(resp.json().get("quoteVolume", 0))
                except (httpx.HTTPStatusError, httpx.ConnectError):
                    continue
        return 0.0
    except Exception as e:
        logger.error(f"Failed to get 24h volume for {symbol}: {e}")
        return 0.0
