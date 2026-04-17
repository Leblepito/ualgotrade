"""Hedge Agent — Protects open positions from funding rate drag and drawdown.

Integrated into EW+SMC bot as a defensive layer:

1. Funding Rate Protection:
   - If LONG position open and funding > +0.05% → warn (paying funding)
   - If funding > +0.10% → suggest hedge (downgraded to warn if already hedged)

2. Drawdown Protection:
   - If unrealized PnL < -3% of position → suggest partial close
   - If portfolio drawdown > 5% → suggest hedge opposite positions

Note: Funding rate arbitrage signals are handled separately by the arbitrage bot.
"""

import logging
import os
import time
from collections import defaultdict
from dataclasses import dataclass

logger = logging.getLogger(__name__)

# ── Conflict Resolution Priority (lower = higher priority) ────────────
HEDGE_TRIGGER_PRIORITY = {
    "kill_switch": 1,
    "wave5_protective": 2,
    "range_break": 3,
    "correlation": 4,
    "funding_drag": 5,
}


def resolve_hedge_conflicts(signals: list) -> list:
    """Keep only the highest-priority signal per symbol.

    Priority is determined by matching the reason prefix (before ':')
    against HEDGE_TRIGGER_PRIORITY. Unknown prefixes get priority 99.
    """
    if not signals:
        return []

    by_symbol: dict[str, list] = defaultdict(list)
    for sig in signals:
        by_symbol[sig.symbol].append(sig)

    result = []
    for symbol, group in by_symbol.items():
        best = min(
            group,
            key=lambda s: HEDGE_TRIGGER_PRIORITY.get(
                s.reason.split(":")[0].strip(), 99
            ),
        )
        result.append(best)
    return result


class HedgeCooldownTracker:
    """Prevents rapid-fire hedge triggers on the same symbol."""

    def __init__(self, cooldown_seconds: int | None = None):
        self._cooldown = cooldown_seconds or int(os.getenv("HEDGE_COOLDOWN_SECONDS", "300"))
        self._last_trigger: dict[str, float] = {}

    def can_trigger(self, symbol: str) -> bool:
        last = self._last_trigger.get(symbol)
        if last is None:
            return True
        return (time.time() - last) >= self._cooldown

    def record(self, symbol: str) -> None:
        self._last_trigger[symbol] = time.time()


@dataclass
class HedgeSignal:
    """A hedge recommendation."""
    symbol: str
    action: str          # "hedge", "reduce", "close", "funding_arb"
    direction: str       # LONG or SHORT
    reason: str
    urgency: str         # "low", "medium", "high"
    suggested_size_pct: float  # % of position to hedge/reduce
    funding_rate: float = 0.0
    unrealized_pnl_pct: float = 0.0
    reduce_pct: int = 0


class HedgeAgent:
    """Monitors open positions and suggests protective actions."""

    def __init__(self):
        self.signals: list[HedgeSignal] = []

    async def analyze_positions(
        self,
        active_trades: list,
        wallet_cache: dict | None,
        funding_rates: dict,
        active_hedges: list | None = None,
        wave_context: dict | None = None,
    ) -> list[HedgeSignal]:
        """Analyze all open positions for hedge opportunities. Runs every call — no delay."""
        signals: list[HedgeSignal] = []
        positions = wallet_cache.get("positions", []) if wallet_cache else []
        total_balance = wallet_cache.get("total_wallet_balance", 0) if wallet_cache else 0

        for pos in positions:
            symbol = pos.get("symbol", "")
            side = pos.get("side", "")
            pnl = pos.get("unrealized_pnl", 0)
            entry = pos.get("entry_price", 0)
            qty = pos.get("position_amt", 0)
            leverage = pos.get("leverage", 1)
            notional = qty * entry

            if notional <= 0:
                continue

            # Unrealized PnL as % of margin
            margin = notional / max(1, leverage)
            pnl_pct = (pnl / margin * 100) if margin > 0 else 0

            # Funding rate for this symbol
            fr_data = funding_rates.get(symbol, {})
            fr = fr_data.get("rate_pct", 0)

            # ── Proactive A: Wave Context Hedge ────────────────────────
            if wave_context and symbol in wave_context:
                wc = wave_context[symbol]
                wave_count = wc.get("wave_count", 0)
                wave_dir = wc.get("direction", "")
                wave_conf = wc.get("confidence", 0)

                if wave_count == 5 and wave_conf >= 0.60:
                    # Wave 5 bullish + LONG → protective hedge
                    # Wave 5 bearish + SHORT → protective hedge
                    if (wave_dir == "bullish" and side == "LONG") or \
                       (wave_dir == "bearish" and side == "SHORT"):
                        signals.append(HedgeSignal(
                            symbol=symbol,
                            action="hedge",
                            direction="SHORT" if side == "LONG" else "LONG",
                            reason=f"wave5_protective: {wave_dir} wave 5 complete — reversal risk",
                            urgency="high",
                            suggested_size_pct=30,
                            reduce_pct=30,
                            unrealized_pnl_pct=pnl_pct,
                        ))

            # ── Proactive B: Funding Rate TP Tightening ───────────────
            if (fr > 0.03 and side == "LONG") or (fr < -0.03 and side == "SHORT"):
                signals.append(HedgeSignal(
                    symbol=symbol,
                    action="tighten",
                    direction=side,
                    reason=f"funding_drag: {fr:+.4f}% rate eroding profit — tighten TP",
                    urgency="medium",
                    suggested_size_pct=0,
                    funding_rate=fr,
                    unrealized_pnl_pct=pnl_pct,
                ))

            # ── Check 1: Funding Rate Drag ──────────────────────────
            if side == "LONG" and fr > 0.05:
                urgency = "high" if fr > 0.10 else "medium"
                action = "hedge" if fr > 0.10 else "warn"

                # Downgrade to warn if already hedged on this symbol
                if action == "hedge" and active_hedges:
                    already_hedged = any(
                        h.symbol == symbol and h.direction == "SHORT"
                        for h in active_hedges
                        if hasattr(h, 'symbol')
                    )
                    if already_hedged:
                        action = "warn"

                signals.append(HedgeSignal(
                    symbol=symbol,
                    action=action,
                    direction="SHORT",
                    reason=f"LONG paying {fr:.4f}% funding — costly to hold",
                    urgency=urgency,
                    suggested_size_pct=50 if fr > 0.10 else 0,
                    funding_rate=fr,
                    unrealized_pnl_pct=pnl_pct,
                ))

            elif side == "SHORT" and fr < -0.05:
                urgency = "high" if fr < -0.10 else "medium"
                action = "hedge" if fr < -0.10 else "warn"

                if action == "hedge" and active_hedges:
                    already_hedged = any(
                        h.symbol == symbol and h.direction == "LONG"
                        for h in active_hedges
                        if hasattr(h, 'symbol')
                    )
                    if already_hedged:
                        action = "warn"

                signals.append(HedgeSignal(
                    symbol=symbol,
                    action=action,
                    direction="LONG",
                    reason=f"SHORT paying {abs(fr):.4f}% funding — costly to hold",
                    urgency=urgency,
                    suggested_size_pct=50 if fr < -0.10 else 0,
                    funding_rate=fr,
                    unrealized_pnl_pct=pnl_pct,
                ))

            # ── Check 2: Drawdown Protection ────────────────────────
            if pnl_pct < -5:
                signals.append(HedgeSignal(
                    symbol=symbol,
                    action="reduce",
                    direction=side,
                    reason=f"Position down {pnl_pct:.1f}% — consider partial close",
                    urgency="high",
                    suggested_size_pct=25,  # Reduce 25%
                    unrealized_pnl_pct=pnl_pct,
                ))
            elif pnl_pct < -3:
                signals.append(HedgeSignal(
                    symbol=symbol,
                    action="warn",
                    direction=side,
                    reason=f"Position down {pnl_pct:.1f}% — approaching risk limit",
                    urgency="medium",
                    suggested_size_pct=0,
                    unrealized_pnl_pct=pnl_pct,
                ))

        # ── Check 3: Portfolio-level drawdown ───────────────────────
        if total_balance > 0 and wallet_cache:
            available = wallet_cache.get("available_balance", 0)
            total_unrealized = sum(p.get("unrealized_pnl", 0) for p in positions)
            portfolio_dd = (total_unrealized / total_balance * 100) if total_balance > 0 else 0

            if portfolio_dd < -5:
                signals.append(HedgeSignal(
                    symbol="PORTFOLIO",
                    action="reduce_all",
                    direction="",
                    reason=f"Portfolio drawdown {portfolio_dd:.1f}% — reduce exposure",
                    urgency="high",
                    suggested_size_pct=30,
                    unrealized_pnl_pct=portfolio_dd,
                ))

        # Funding rate arbitrage disabled — arbitrage bot handles this separately

        self.signals = signals
        if signals:
            logger.info("[hedge] Generated %d signals: %s",
                        len(signals),
                        ", ".join(f"{s.symbol}:{s.action}" for s in signals[:5]))
        return signals

    def get_status(self) -> dict:
        return {
            "active_signals": len(self.signals),
            "signals": [
                {
                    "symbol": s.symbol,
                    "action": s.action,
                    "direction": s.direction,
                    "reason": s.reason,
                    "urgency": s.urgency,
                    "funding_rate": s.funding_rate,
                    "pnl_pct": s.unrealized_pnl_pct,
                }
                for s in self.signals
            ],
        }
