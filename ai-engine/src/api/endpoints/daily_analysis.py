"""Daily Analysis API — generates SMC + Elliott Wave analysis with entry zones."""

import json
import logging
from datetime import date, datetime, timezone

import httpx
import numpy as np
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from src.services.db import db_pool
from src.indicators.smc import detect_order_blocks, detect_breaker_blocks
from src.indicators.elliott_wave import detect_elliott_wave
from src.indicators.support_resistance import detect_support_resistance

logger = logging.getLogger(__name__)

BINANCE_MIRRORS = [
    "https://data-api.binance.vision",
    "https://api.binance.com",
    "https://api1.binance.com",
]


async def fetch_ohlcv_from_binance(symbol: str, interval: str, limit: int = 200) -> list[dict]:
    """Fetch OHLCV candle data directly from Binance API."""
    async with httpx.AsyncClient(timeout=15) as client:
        for mirror in BINANCE_MIRRORS:
            try:
                url = f"{mirror}/api/v3/klines?symbol={symbol.upper()}&interval={interval}&limit={limit}"
                resp = await client.get(url)
                if resp.status_code in (451, 403):
                    continue
                resp.raise_for_status()
                data = resp.json()
                return [
                    {
                        "open": float(c[1]),
                        "high": float(c[2]),
                        "low": float(c[3]),
                        "close": float(c[4]),
                        "volume": float(c[5]),
                    }
                    for c in data
                ]
            except Exception as e:
                logger.warning("Binance mirror %s failed: %s", mirror, e)
                continue
    return []

router = APIRouter(prefix="/daily-analysis", tags=["daily-analysis"])


class AnalysisRequest(BaseModel):
    """Request to generate daily analysis."""
    symbol: str = "BTCUSDT"
    timeframe: str = "4h"


class AnalysisResponse(BaseModel):
    """Response with generated analysis."""
    symbol: str
    timeframe: str
    analysis_date: str
    smc_bias: str | None = None
    elliott_trend: str | None = None
    entry_zones: list = []
    risk_level: str = "medium"
    summary: dict = {}
    status: str = "generated"


@router.post("/generate", response_model=AnalysisResponse)
async def generate_daily_analysis(request: AnalysisRequest):
    """Generate daily analysis for a symbol using SMC + Elliott Wave indicators.

    This endpoint is called by the scheduled task or manually by admins.
    Results are stored in the daily_analysis table for premium users.
    """
    try:
        # Fetch recent OHLCV data from Binance
        candles = await fetch_ohlcv_from_binance(request.symbol, request.timeframe, limit=200)

        if len(candles) < 50:
            return AnalysisResponse(
                symbol=request.symbol,
                timeframe=request.timeframe,
                analysis_date=date.today().isoformat(),
                status="insufficient_data",
                summary={"en": "Not enough data for analysis.", "tr": "Analiz icin yeterli veri yok."},
            )

        # Convert to lists for indicator functions
        highs = [c["high"] for c in candles]
        lows = [c["low"] for c in candles]
        closes = [c["close"] for c in candles]

        # Run indicators
        ob_result = detect_order_blocks(candles)
        order_blocks = [
            {**ob, "type": "bullish"} for ob in ob_result.get("bullish", [])
        ] + [
            {**ob, "type": "bearish"} for ob in ob_result.get("bearish", [])
        ]
        breaker_blocks = detect_breaker_blocks(candles)

        elliott = detect_elliott_wave(np.array(closes))
        sr_result = detect_support_resistance(np.array(highs), np.array(lows), np.array(closes))
        # Flatten S/R into list of zone dicts for confluence checks
        sr_zones = [{"price": p, "type": "support"} for p in sr_result.get("supports", [])] + \
                   [{"price": p, "type": "resistance"} for p in sr_result.get("resistances", [])]

        # Determine SMC bias
        current_price = closes[-1]
        bullish_obs = sum(1 for ob in order_blocks if ob.get("type") == "bullish" and not ob.get("mitigated"))
        bearish_obs = sum(1 for ob in order_blocks if ob.get("type") == "bearish" and not ob.get("mitigated"))

        if bullish_obs > bearish_obs + 1:
            smc_bias = "bullish"
        elif bearish_obs > bullish_obs + 1:
            smc_bias = "bearish"
        else:
            smc_bias = "neutral"

        # Determine Elliott trend
        elliott_trend = "corrective"
        if elliott and isinstance(elliott, dict):
            wave = elliott.get("wave_count", 0)
            trend = elliott.get("trend", "unknown")
            if isinstance(wave, (int, float)):
                if wave in (1, 3, 5) and trend == "bullish":
                    elliott_trend = "impulse_up"
                elif wave in (1, 3, 5) and trend == "bearish":
                    elliott_trend = "impulse_down"

        # Generate entry zones based on confluence
        entry_zones = []
        for ob in order_blocks[:5]:
            if ob.get("mitigated"):
                continue

            ob_high = float(ob.get("high", 0))
            ob_low = float(ob.get("low", 0))
            zone_type = "long" if ob.get("type") == "bullish" else "short"

            # Check if OB aligns with S/R
            sr_confluence = False
            for zone in sr_zones:
                zone_price = float(zone.get("price", 0))
                if abs(zone_price - ob_low) / max(current_price, 1) < 0.02:
                    sr_confluence = True
                    break

            confidence = 0.6
            reasons = []
            if ob.get("type") == "bullish":
                reasons.append("Bullish OB")
            else:
                reasons.append("Bearish OB")

            if sr_confluence:
                confidence += 0.15
                reasons.append("S/R confluence")

            if (smc_bias == "bullish" and zone_type == "long") or (smc_bias == "bearish" and zone_type == "short"):
                confidence += 0.1
                reasons.append(f"Aligned with {smc_bias} bias")

            if confidence >= 0.65:
                sl_distance = abs(ob_high - ob_low) * 1.5
                entry_zones.append({
                    "type": zone_type,
                    "priceLow": round(ob_low, 2),
                    "priceHigh": round(ob_high, 2),
                    "confidence": round(confidence, 2),
                    "reasons": reasons,
                    "stopLoss": round(ob_low - sl_distance if zone_type == "long" else ob_high + sl_distance, 2),
                    "targets": [
                        round(current_price * (1.02 if zone_type == "long" else 0.98), 2),
                        round(current_price * (1.05 if zone_type == "long" else 0.95), 2),
                    ],
                })

        # Determine risk level
        if len(entry_zones) == 0:
            risk_level = "high"
        elif max((z["confidence"] for z in entry_zones), default=0) > 0.8:
            risk_level = "low"
        else:
            risk_level = "medium"

        # Store in database
        analysis_date = date.today()
        summary = {
            "en": f"{request.symbol} shows {smc_bias} SMC bias with {len(order_blocks)} active Order Blocks. "
                  f"Elliott trend: {elliott_trend}. {len(entry_zones)} potential entry zones identified.",
            "tr": f"{request.symbol} {smc_bias} SMC egilimi gosteriyor, {len(order_blocks)} aktif Order Block. "
                  f"Elliott trendi: {elliott_trend}. {len(entry_zones)} potansiyel giris bolgesi tespit edildi.",
        }

        await db_pool.execute(
            """INSERT INTO daily_analysis
               (symbol, timeframe, analysis_date, smc_bias, order_blocks, breaker_blocks,
                elliott_wave_count, elliott_trend, entry_zones, risk_level, summary_json, is_published)
               VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8, $9::jsonb, $10, $11::jsonb, true)
               ON CONFLICT (symbol, timeframe, analysis_date)
               DO UPDATE SET smc_bias = $4, order_blocks = $5::jsonb, breaker_blocks = $6::jsonb,
                  elliott_wave_count = $7::jsonb, elliott_trend = $8, entry_zones = $9::jsonb,
                  risk_level = $10, summary_json = $11::jsonb, is_published = true""",
            request.symbol,
            request.timeframe,
            analysis_date,
            smc_bias,
            json.dumps(order_blocks[:10]),
            json.dumps(breaker_blocks[:10]),
            json.dumps(elliott if isinstance(elliott, dict) else {"raw": str(elliott)}),
            elliott_trend,
            json.dumps(entry_zones),
            risk_level,
            json.dumps(summary),
        )

        return AnalysisResponse(
            symbol=request.symbol,
            timeframe=request.timeframe,
            analysis_date=analysis_date.isoformat(),
            smc_bias=smc_bias,
            elliott_trend=elliott_trend,
            entry_zones=entry_zones,
            risk_level=risk_level,
            summary=summary,
            status="generated",
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Analysis generation failed: {str(e)}")


@router.get("/latest")
async def get_latest_analysis(symbol: str = "BTCUSDT", limit: int = 7):
    """Get the latest daily analyses for a symbol."""
    rows = await db_pool.fetch(
        """SELECT id, symbol, timeframe, analysis_date, smc_bias, elliott_trend,
                  entry_zones, risk_level, summary_json, created_at
           FROM daily_analysis
           WHERE symbol = $1 AND is_published = true
           ORDER BY analysis_date DESC LIMIT $2""",
        symbol,
        limit,
    )

    return [
        {
            "id": str(r["id"]),
            "symbol": r["symbol"],
            "timeframe": r["timeframe"],
            "analysisDate": r["analysis_date"].isoformat() if r["analysis_date"] else None,
            "smcBias": r["smc_bias"],
            "elliottTrend": r["elliott_trend"],
            "entryZones": json.loads(r["entry_zones"]) if r["entry_zones"] else [],
            "riskLevel": r["risk_level"],
            "summary": json.loads(r["summary_json"]) if r["summary_json"] else {},
            "createdAt": r["created_at"].isoformat() if r["created_at"] else None,
        }
        for r in rows
    ]
