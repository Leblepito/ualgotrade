"""Pure unit tests for efloud sizing math (Chunk 3 Task 2.1).

No exchange I/O, no DB. Just risk-based qty calculation.

Design notes (matters for tests):
  - EfloudConfig.max_position_notional_pct is constrained to [0.5, 10].
    With $10K balance and entry=$100, that means notional cap is $50–$1000
    → notional_qty cap is 0.5–10. The risk math ($75 risk / SL distance)
    typically dominates when SL distance is wide (> ~7.5); the notional
    cap dominates when SL distance is tight (< ~7.5). Tests hit each
    regime explicitly.
"""
from __future__ import annotations

import pytest

from src.services.bot.efloud._sizing import compute_order_qty
from src.services.bot.efloud.config import EfloudConfig
from src.services.bot.efloud.signals import SignalResult


def _signal(direction: str = "long", entry: float = 100.0, sl: float = 98.0) -> SignalResult:
    return SignalResult(
        symbol="BTCUSDT",
        direction=direction,
        confluence_score=70,
        entry_price=entry,
        stop_loss=sl,
        take_profit_1=110.0,
        take_profit_2=120.0,
        risk_reward=5.0,
        timestamp_ms=0,
        reasons=[],
    )


class TestComputeOrderQty:
    def test_risk_math_binds_when_sl_distance_wide(self):
        # Wide SL (distance=10) → risk_qty < notional_qty, so risk binds.
        # balance=10000, risk_pct=0.75 → risk_usdt=75
        # sl_distance=10 → risk_qty=7.5
        # max_notional=10% → max_notional_usdt=1000, entry=100 → notional_qty=10
        # min(7.5, 10) = 7.5
        cfg = EfloudConfig(risk_per_trade_pct=0.75, max_position_notional_pct=10.0)
        sig = _signal(entry=100.0, sl=90.0)
        qty = compute_order_qty(sig, cfg, account_balance_usdt=10000)
        assert qty == pytest.approx(7.5, rel=0.01)

    def test_short_uses_absolute_sl_distance(self):
        cfg = EfloudConfig(risk_per_trade_pct=0.75, max_position_notional_pct=10.0)
        # SHORT: entry=100, sl=110 (above) → distance 10, same as long sl=90
        sig = _signal(direction="short", entry=100.0, sl=110.0)
        qty = compute_order_qty(sig, cfg, account_balance_usdt=10000)
        assert qty == pytest.approx(7.5, rel=0.01)

    def test_notional_cap_binds_when_sl_distance_tight(self):
        # Tight SL (distance=2) → risk_qty=37.5 (huge), notional_qty=10 (cap binds)
        cfg = EfloudConfig(risk_per_trade_pct=0.75, max_position_notional_pct=10.0)
        sig = _signal(entry=100.0, sl=98.0)
        qty = compute_order_qty(sig, cfg, account_balance_usdt=10000)
        # max_notional = 10000 * 10% = $1000, entry=100 → 10
        assert qty == pytest.approx(10.0, rel=0.01)
        # And notional should not exceed cap
        assert qty * 100.0 <= 1000.01

    def test_zero_balance_returns_zero(self):
        qty = compute_order_qty(_signal(), EfloudConfig(), account_balance_usdt=0)
        assert qty == 0.0

    def test_negative_balance_returns_zero(self):
        qty = compute_order_qty(_signal(), EfloudConfig(), account_balance_usdt=-100)
        assert qty == 0.0

    def test_zero_sl_distance_returns_zero(self):
        sig = _signal(entry=100.0, sl=100.0)
        qty = compute_order_qty(sig, EfloudConfig(), account_balance_usdt=10000)
        assert qty == 0.0

    def test_zero_entry_price_returns_zero(self):
        # Defensive: shouldn't happen in practice but pure math should not divide by zero.
        sig = _signal(entry=0.0, sl=98.0)  # sl_distance > 0 still
        qty = compute_order_qty(sig, EfloudConfig(), account_balance_usdt=10000)
        assert qty == 0.0

    def test_higher_risk_pct_proportional_when_risk_binds(self):
        # Wide SL so risk_qty < notional_qty in both configs.
        cfg_low = EfloudConfig(risk_per_trade_pct=0.5, max_position_notional_pct=10.0)
        cfg_high = EfloudConfig(risk_per_trade_pct=1.5, max_position_notional_pct=10.0)
        sig = _signal(entry=100.0, sl=90.0)  # distance 10
        # cfg_low: risk_usdt=50 → risk_qty=5. Notional cap=10. Risk binds at 5.
        # cfg_high: risk_usdt=150 → risk_qty=15. Notional cap=10. NOTIONAL binds at 10.
        # So we don't get a 3x ratio; we get min(15,10)/min(5,10)=10/5=2.
        # Adjust: lower the high to one where risk still binds.
        cfg_high2 = EfloudConfig(risk_per_trade_pct=0.9, max_position_notional_pct=10.0)
        # cfg_high2: risk_usdt=90 → risk_qty=9. Notional cap=10. Risk binds at 9.
        qty_low = compute_order_qty(sig, cfg_low, account_balance_usdt=10000)
        qty_high2 = compute_order_qty(sig, cfg_high2, account_balance_usdt=10000)
        # 0.5 → 0.9 is 1.8x; expect proportional
        assert qty_high2 == pytest.approx(qty_low * 1.8, rel=0.02)
