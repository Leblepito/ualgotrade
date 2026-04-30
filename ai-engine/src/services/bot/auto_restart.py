"""Lifespan auto-restart helper — picks strategy + kwargs from saved config.

Lives outside main.py so it's testable in isolation. The lifespan handler
calls `load_saved_config()` then `plan_auto_restart()`, and uses the
returned `RestartPlan` to call `start_bot(strategy=..., **kwargs)`.

Backward compat: payloads written before Faz 5 had no top-level
"strategy" key — only an "ew_smc" section. Those still resolve to
`strategy="ew_smc"` so existing deployments restart unchanged.
"""

from __future__ import annotations

import json
import logging
import os
from dataclasses import dataclass, field
from typing import Any

log = logging.getLogger(__name__)


KNOWN_STRATEGIES = ("ew_smc", "efloud")


# Whitelist of kwargs that flow into start_bot for each strategy. Anything
# outside the whitelist is dropped — this keeps a corrupt or future
# payload from breaking the existing start_bot signature.
_EW_SMC_KWARGS = {
    "portfolio_usdt", "mode", "symbols", "timeframes", "leverage",
    "market_type", "hedge_mode", "auto_quote_select",
    "min_confidence", "min_risk_reward",
    "max_open_positions", "max_daily_trades",
    "scan_interval_seconds", "confluence_mode", "min_confluence",
    "max_risk_per_trade_pct", "max_position_pct",
    "reserved_balance_pct", "max_drawdown_pct",
    "cooldown_after_loss_seconds", "monthly_target_pct",
}

_EFLOUD_KWARGS = {
    "min_confluence", "min_rr", "risk_per_trade_pct",
    "daily_loss_limit_pct", "weekly_drawdown_limit_pct",
    "max_position_notional_pct",
    "daily", "htf", "mtf", "entry",
    "recency_bars", "daily_filter_strict",
    "testnet", "symbols",
}


@dataclass
class RestartPlan:
    strategy: str
    kwargs: dict[str, Any] = field(default_factory=dict)
    cooperative_mode: bool = False


def load_saved_config(path: str) -> dict | None:
    """Read the persisted bot config JSON. Returns None if absent/invalid."""
    if not os.path.exists(path):
        return None
    try:
        with open(path) as f:
            return json.load(f)
    except (OSError, json.JSONDecodeError) as exc:
        log.warning("auto_restart: failed to read %s: %s", path, exc)
        return None


def plan_auto_restart(payload: dict) -> RestartPlan:
    """Decide which strategy to start + what kwargs to pass.

    Payload schema (Faz 5):
        {
          "strategy": "ew_smc" | "efloud",
          "ew_smc": { ... start_bot kwargs ... },
          "efloud": { ... EfloudConfig knobs ... },
        }

    Pre-Faz-5 payloads omit "strategy" and only carry "ew_smc". Those
    are treated as `strategy="ew_smc"` for backward compat.
    """
    raw_strategy = payload.get("strategy")
    if raw_strategy not in KNOWN_STRATEGIES:
        raw_strategy = "ew_smc"  # legacy / corrupt fallback
    strategy = raw_strategy

    if strategy == "efloud":
        section = payload.get("efloud", {}) or {}
        whitelist = _EFLOUD_KWARGS
    else:
        section = payload.get("ew_smc", {}) or {}
        whitelist = _EW_SMC_KWARGS

    kwargs = {k: v for k, v in section.items() if k in whitelist}
    cooperative = bool(payload.get("ew_smc", {}).get("cooperative_mode"))

    return RestartPlan(
        strategy=strategy,
        kwargs=kwargs,
        cooperative_mode=cooperative,
    )
