"""Pydantic V2 config schema for the efloud SMC strategy.

Mirrors efloud-bot's config.yaml shape but enforces u2Algo invariants:
risk_per_trade_pct hard-capped at 2% (CLAUDE.md invariant #14).
"""

from pydantic import BaseModel, Field


_DEFAULT_SYMBOLS = [
    "BTCUSDT", "ETHUSDT", "XRPUSDT", "BNBUSDT", "SOLUSDT",
    "TRXUSDT", "DOGEUSDT", "ADAUSDT", "AVAXUSDT", "LINKUSDT",
    "MATICUSDT", "LTCUSDT", "DOTUSDT", "UNIUSDT", "ATOMUSDT",
    "ICPUSDT", "ARBUSDT", "OPUSDT", "INJUSDT", "RUNEUSDT",
]


class EfloudConfig(BaseModel):
    """efloud strategy parameters — runtime-mutable via /bot-deploy/bot/config."""

    min_confluence: int = Field(default=55, ge=0, le=100)
    min_rr: float = Field(default=1.8, ge=1.0, le=10.0)
    risk_per_trade_pct: float = Field(default=0.75, ge=0.1, le=2.0)
    daily_loss_limit_pct: float = Field(default=3.0, ge=0.5, le=10.0)
    weekly_drawdown_limit_pct: float = Field(default=8.0, ge=1.0, le=20.0)
    max_position_notional_pct: float = Field(default=3.0, ge=0.5, le=10.0)
    daily: str = "1d"
    htf: str = "4h"
    mtf: str = "1h"
    entry: str = "15m"
    recency_bars: int = Field(default=40, ge=10, le=200)
    daily_filter_strict: bool = False
    testnet: bool = True
    symbols: list[str] = Field(default_factory=lambda: list(_DEFAULT_SYMBOLS))
