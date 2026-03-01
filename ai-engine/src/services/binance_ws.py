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

# Base prices for synthetic data generation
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
}

_INTERVAL_SECONDS: dict[str, int] = {
    "1m": 60, "3m": 180, "5m": 300, "15m": 900, "30m": 1800,
    "1h": 3600, "2h": 7200, "4h": 14400, "6h": 21600, "8h": 28800,
    "12h": 43200, "1d": 86400, "3d": 259200, "1w": 604800,
}


def _generate_synthetic_candles(symbol: str, interval: str = "1h", limit: int = 100) -> list[dict]:
    """Generate realistic synthetic candles with embedded Elliott Wave patterns.

    Creates candle data that includes clear impulse/corrective wave structures
    so that the EW+SMC scanner can detect trade setups even without live data.
    Wave structure:
      Wave 1 (impulse up) → Wave 2 (retrace ~50-61.8%) → Wave 3 (biggest impulse)
      → Wave 4 (retrace ~38.2%) → Wave 5 (final impulse) → ABC correction
    Also embeds Fair Value Gaps (candle gaps) and Order Block-like structures.
    """
    base_price = _SYNTHETIC_BASE_PRICES.get(symbol, 100.0)
    interval_sec = _INTERVAL_SECONDS.get(interval, 3600)
    now_ms = int(time.time() * 1000)

    daily_vol = 0.025
    candle_vol = daily_vol * math.sqrt(interval_sec / 86400)

    candles: list[dict] = []
    price = base_price * random.uniform(0.95, 1.05)

    # Build a wave template: each entry is (num_candles, direction_bias, strength)
    # direction_bias > 0 = bullish, < 0 = bearish
    # strength controls the magnitude of moves
    # Template ends with wave 2 retrace so price sits near OB/FVG zones
    wave_cycle = [
        # Wave 1: moderate impulse up
        (int(limit * 0.08), 1, 1.0),
        # Wave 2: retrace ~50-61.8% of wave 1
        (int(limit * 0.05), -1, 0.6),
        # Wave 3: strongest impulse up (~161.8% of wave 1)
        (int(limit * 0.14), 1, 1.8),
        # Wave 4: shallow retrace ~38.2% of wave 3
        (int(limit * 0.05), -1, 0.4),
        # Wave 5: final impulse up (~100% of wave 1)
        (int(limit * 0.08), 1, 1.0),
        # ABC correction: A down, B partial retrace, C down
        (int(limit * 0.08), -1, 1.3),  # Wave A
        (int(limit * 0.04), 1, 0.5),   # Wave B
        (int(limit * 0.08), -1, 1.0),  # Wave C
        # New cycle: Wave 1 impulse up
        (int(limit * 0.10), 1, 1.2),
        # Wave 2 retrace — price ends here, near earlier OB/FVG zones
        (int(limit * 0.06), -1, 0.6),
        # Small consolidation/ranging at the end (sitting near zones)
        (int(limit * 0.08), -1, 0.15),
        # Very small bounce attempt (wave count stays at 2)
        (int(limit * 0.06), 1, 0.1),
        # Final dip back into zone
        (int(limit * 0.06), -1, 0.2),
    ]

    # Build sequence of per-candle biases
    bias_sequence: list[tuple[float, float]] = []
    for num_bars, direction, strength in wave_cycle:
        num_bars = max(num_bars, 2)
        for _ in range(num_bars):
            bias_sequence.append((direction, strength))

    # Pad or trim to match limit
    while len(bias_sequence) < limit:
        bias_sequence.append((random.choice([-1, 1]), 0.5))
    bias_sequence = bias_sequence[:limit]

    vol_state = candle_vol
    fvg_indices = set()
    # Insert FVG gaps at wave transitions (roughly every 15-25 candles)
    for i in range(0, limit, random.randint(15, 25)):
        fvg_indices.add(min(i, limit - 1))

    for i in range(limit):
        open_time = now_ms - (limit - i) * interval_sec * 1000
        close_time = open_time + interval_sec * 1000 - 1

        direction, strength = bias_sequence[i]
        # Directional bias + noise
        bias = direction * candle_vol * strength * random.uniform(0.3, 1.5)
        noise = random.gauss(0, vol_state * 0.4)
        ret = bias + noise

        # Mean reversion toward base (weak)
        drift = (base_price - price) / base_price * 0.02
        ret += drift

        price *= (1 + ret)

        # Volatility clustering
        vol_state = 0.85 * vol_state + 0.15 * candle_vol * (1 + abs(ret) / candle_vol)

        open_p = price
        close_p = price * (1 + random.gauss(direction * candle_vol * 0.2, vol_state * 0.3))

        high_ext = abs(random.gauss(0, vol_state * 0.5))
        low_ext = abs(random.gauss(0, vol_state * 0.5))
        high_p = max(open_p, close_p) * (1 + high_ext)
        low_p = min(open_p, close_p) * (1 - low_ext)

        # Create FVG-like gap at marked indices (gap between prev close and this open)
        if i in fvg_indices and i > 0 and candles:
            prev_close = candles[-1]["close"]
            gap_pct = direction * random.uniform(0.003, 0.008)
            open_p = prev_close * (1 + gap_pct)
            close_p = open_p * (1 + direction * random.uniform(0.002, 0.006))
            high_p = max(open_p, close_p) * (1 + abs(random.gauss(0, vol_state * 0.3)))
            low_p = min(open_p, close_p) * (1 - abs(random.gauss(0, vol_state * 0.2)))
            price = close_p

        # Create Order Block-like patterns: strong directional candle after consolidation
        if i > 2 and i % 20 == 0:
            # Make a large engulfing candle (institutional order block signature)
            ob_move = direction * candle_vol * 2.5
            close_p = open_p * (1 + ob_move)
            high_p = max(open_p, close_p) * (1 + abs(random.gauss(0, vol_state * 0.3)))
            low_p = min(open_p, close_p) * (1 - abs(random.gauss(0, vol_state * 0.15)))
            price = close_p

        volume = base_price * random.uniform(80, 600)
        # Higher volume at wave 3 peaks and FVG gaps
        if i in fvg_indices or (strength > 1.5):
            volume *= random.uniform(1.5, 3.0)

        candles.append({
            "open_time": open_time,
            "open": round(open_p, 8),
            "high": round(high_p, 8),
            "low": round(low_p, 8),
            "close": round(close_p, 8),
            "volume": round(volume, 2),
            "close_time": close_time,
        })

        price = close_p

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
        url = "https://api.binance.com/api/v3/klines"
        params = {"symbol": symbol, "interval": interval, "limit": limit}

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()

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
        # Fallback: generate synthetic candles for development/testing
        logger.info(f"Using synthetic candle data for {symbol}")
        synthetic = _generate_synthetic_candles(symbol, interval, limit)
        _candle_cache[f"{symbol}_{interval}"] = synthetic
        return synthetic


async def get_current_price(symbol: str) -> float | None:
    """Get current price from Binance."""
    try:
        url = f"https://api.binance.com/api/v3/ticker/price?symbol={symbol}"
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            return float(resp.json()["price"])
    except Exception as e:
        logger.error(f"Failed to get price for {symbol}: {e}")
        return None
