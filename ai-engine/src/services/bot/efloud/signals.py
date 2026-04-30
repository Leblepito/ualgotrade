"""efloud 4-timeframe confluence signal pipeline.

Currently a skeleton that pins the public interface. The full algorithm
(daily macro filter -> 4h HTF bias -> 1h MTF confirmation -> 15m entry)
is ported from efloud-bot/engine/signals.py in a follow-up commit.
"""

from dataclasses import dataclass
from typing import Literal

from .config import EfloudConfig

Direction = Literal["long", "short"]


@dataclass
class SignalResult:
    """A confluence-scored entry signal ready for risk validation + execution."""

    symbol: str
    direction: Direction
    confluence_score: int
    entry_price: float
    stop_loss: float
    take_profit_1: float
    take_profit_2: float
    risk_reward: float
    timestamp_ms: int
    reasons: list[str]


def compute_signal(
    symbol: str,
    ohlcv_by_tf: dict[str, list],
    config: EfloudConfig,
) -> SignalResult | None:
    """Run the 4-TF confluence pipeline for a single symbol.

    `ohlcv_by_tf` keys: '1d', '4h', '1h', '15m' (each a list of OHLCV bars).
    Returns None if the symbol has no qualifying signal under `config`.

    Skeleton: returns None until the full pipeline is ported. Tests here
    pin the interface so the porting commit has a green target.
    """
    if not ohlcv_by_tf:
        return None
    return None
