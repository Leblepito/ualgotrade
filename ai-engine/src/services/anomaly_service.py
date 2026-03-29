"""Anomaly Detection Service — identifies unusual market behavior.

Checks for: volume spikes, Bollinger Band deviation, extreme funding rates,
and rapid price changes. Returns structured anomaly list with severity scoring.
"""

import logging
from datetime import datetime, timezone

import httpx
import numpy as np

from src.indicators.bollinger import compute_bollinger
from src.services.funding_rate import get_funding_rate

logger = logging.getLogger(__name__)

BINANCE_KLINES_URL = "https://api.binance.com/api/v3/klines"


class AnomalyService:
    """Detects market anomalies for a given symbol."""

    async def detect(self, symbol: str) -> dict:
        """Run all anomaly checks for a symbol.

        Checks:
        1. Volume spike: > 3x 20-bar average
        2. BB deviation: %B > 1.0 or < 0.0
        3. Funding rate: > 0.1% or < -0.1%
        4. Rapid price change: > 2% in 5 minutes

        Returns:
            dict with: symbol, anomalies list, total_anomalies, checked_at
        """
        anomalies: list[dict] = []

        # Fetch 5m candles for rapid price check + volume
        candles_5m = await self._fetch_klines(symbol, "5m", 25)
        # Fetch 1h candles for BB analysis
        candles_1h = await self._fetch_klines(symbol, "1h", 30)

        # Check 1: Volume spike (5m candles)
        if candles_5m:
            vol_anomaly = self._check_volume_spike(candles_5m)
            if vol_anomaly:
                anomalies.append(vol_anomaly)

        # Check 2: Bollinger Band deviation (1h candles)
        if candles_1h:
            bb_anomaly = self._check_bb_deviation(candles_1h)
            if bb_anomaly:
                anomalies.append(bb_anomaly)

        # Check 3: Funding rate
        fr_anomaly = await self._check_funding_rate(symbol)
        if fr_anomaly:
            anomalies.append(fr_anomaly)

        # Check 4: Rapid price change (5m candles, last 5 bars = ~25min)
        if candles_5m:
            rapid_anomaly = self._check_rapid_price_change(candles_5m)
            if rapid_anomaly:
                anomalies.append(rapid_anomaly)

        return {
            "symbol": symbol.upper(),
            "anomalies": anomalies,
            "total_anomalies": len(anomalies),
            "has_critical": any(a["severity"] == "CRITICAL" for a in anomalies),
            "checked_at": datetime.now(timezone.utc).isoformat(),
        }

    def _check_volume_spike(self, candles: list[dict]) -> dict | None:
        """Volume spike: current volume > 3x average of last 20 bars."""
        if len(candles) < 21:
            return None
        volumes = [float(c["volume"]) for c in candles]
        avg_vol = float(np.mean(volumes[:-1]))  # exclude current bar
        current_vol = volumes[-1]

        if avg_vol <= 0:
            return None

        ratio = current_vol / avg_vol
        if ratio >= 3.0:
            severity = "CRITICAL" if ratio >= 5.0 else "HIGH" if ratio >= 4.0 else "WARNING"
            return {
                "type": "volume_spike",
                "severity": severity,
                "value": round(ratio, 2),
                "threshold": 3.0,
                "description": f"Volume is {ratio:.1f}x the 20-bar average ({current_vol:.0f} vs avg {avg_vol:.0f})",
            }
        return None

    def _check_bb_deviation(self, candles: list[dict]) -> dict | None:
        """Bollinger Band deviation: %B > 1.0 or < 0.0."""
        closes = np.array([float(c["close"]) for c in candles], dtype=float)
        bb = compute_bollinger(closes)
        pct_b = bb["percent_b"]

        if pct_b > 1.0:
            severity = "CRITICAL" if pct_b > 1.5 else "HIGH" if pct_b > 1.2 else "WARNING"
            return {
                "type": "bb_upper_deviation",
                "severity": severity,
                "value": round(pct_b, 4),
                "threshold": 1.0,
                "description": f"Price above upper Bollinger Band (%B={pct_b:.2f}). Potential reversal or breakout.",
            }
        elif pct_b < 0.0:
            severity = "CRITICAL" if pct_b < -0.5 else "HIGH" if pct_b < -0.2 else "WARNING"
            return {
                "type": "bb_lower_deviation",
                "severity": severity,
                "value": round(pct_b, 4),
                "threshold": 0.0,
                "description": f"Price below lower Bollinger Band (%B={pct_b:.2f}). Potential reversal or breakdown.",
            }
        return None

    async def _check_funding_rate(self, symbol: str) -> dict | None:
        """Extreme funding rate: > 0.1% or < -0.1%."""
        fr = await get_funding_rate(symbol)
        rate_pct = fr["rate_pct"]

        if abs(rate_pct) > 0.1:
            direction = "positive (longs pay)" if rate_pct > 0 else "negative (shorts pay)"
            severity = "CRITICAL" if abs(rate_pct) > 0.3 else "HIGH" if abs(rate_pct) > 0.2 else "WARNING"
            return {
                "type": "extreme_funding_rate",
                "severity": severity,
                "value": round(rate_pct, 4),
                "threshold": 0.1,
                "description": f"Extreme funding rate: {rate_pct:.4f}% ({direction}). High leverage liquidation risk.",
            }
        return None

    def _check_rapid_price_change(self, candles: list[dict]) -> dict | None:
        """Rapid price change: > 2% in last 5 bars (25 minutes for 5m candles)."""
        if len(candles) < 6:
            return None
        recent = candles[-5:]
        price_start = float(recent[0]["open"])
        price_end = float(recent[-1]["close"])

        if price_start <= 0:
            return None

        change_pct = abs(price_end - price_start) / price_start * 100
        direction = "up" if price_end > price_start else "down"

        if change_pct >= 2.0:
            severity = "CRITICAL" if change_pct >= 5.0 else "HIGH" if change_pct >= 3.0 else "WARNING"
            return {
                "type": "rapid_price_change",
                "severity": severity,
                "value": round(change_pct, 4),
                "threshold": 2.0,
                "description": f"Price moved {change_pct:.2f}% {direction} in ~25 minutes ({price_start:.2f} -> {price_end:.2f})",
            }
        return None

    async def _fetch_klines(self, symbol: str, interval: str, limit: int) -> list[dict]:
        """Fetch OHLCV candles from Binance."""
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(
                    BINANCE_KLINES_URL,
                    params={"symbol": symbol.upper(), "interval": interval, "limit": limit},
                )
                if resp.status_code != 200:
                    return []
                klines = resp.json()
                return [
                    {
                        "open": float(k[1]),
                        "high": float(k[2]),
                        "low": float(k[3]),
                        "close": float(k[4]),
                        "volume": float(k[5]),
                    }
                    for k in klines
                ]
        except Exception as e:
            logger.warning("Kline fetch failed for %s %s: %s", symbol, interval, e)
            return []


anomaly_service = AnomalyService()
