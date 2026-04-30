"""Pure sizing math for efloud entry orders.

Inputs are config + signal + balance; output is a float qty in base asset
units. No exchange I/O — quantization to lot/min-notional happens in the
executor where it has access to symbol filters.
"""
from __future__ import annotations

from .config import EfloudConfig
from .signals import SignalResult


def compute_order_qty(
    signal: SignalResult,
    config: EfloudConfig,
    *,
    account_balance_usdt: float,
) -> float:
    """Risk-based qty: balance × risk_per_trade% / sl_distance, capped by max notional.

    Returns 0.0 for any non-actionable input (zero/negative balance, zero
    SL distance). Caller is expected to skip entry placement on 0.0.
    """
    if account_balance_usdt <= 0:
        return 0.0
    sl_distance = abs(signal.entry_price - signal.stop_loss)
    if sl_distance <= 0:
        return 0.0
    risk_usdt = account_balance_usdt * (config.risk_per_trade_pct / 100.0)
    risk_qty = risk_usdt / sl_distance
    if signal.entry_price <= 0:
        return 0.0
    max_notional_usdt = account_balance_usdt * (config.max_position_notional_pct / 100.0)
    notional_qty = max_notional_usdt / signal.entry_price
    return min(risk_qty, notional_qty)
