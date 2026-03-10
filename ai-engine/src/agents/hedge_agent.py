"""Hedge Agent — Protects open positions and captures funding rate arbitrage.

Integrated into EW+SMC bot as a defensive layer:

1. Funding Rate Protection:
   - If LONG position open and funding > +0.05% → warn (paying funding)
   - If funding > +0.10% → suggest reduce or hedge
   
2. Drawdown Protection:
   - If unrealized PnL < -3% of position → suggest partial close
   - If portfolio drawdown > 5% → suggest hedge opposite positions

3. Funding Rate Arbitrage (passive income):
   - Scan all coins for extreme funding rates
   - If funding > +0.08% (shorts paying longs) → LONG opportunity
   - If funding < -0.05% (longs paying shorts) → SHORT opportunity
   - Only when no directional signal exists
"""

import logging
import time
from dataclasses import dataclass

logger = logging.getLogger(__name__)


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


class HedgeAgent:
    """Monitors open positions and suggests protective actions."""

    def __init__(self):
        self.last_scan = 0.0
        self.scan_interval = 60  # Every 60 seconds
        self.signals: list[HedgeSignal] = []

    async def analyze_positions(
        self,
        active_trades: list,
        wallet_cache: dict | None,
        funding_rates: dict,
    ) -> list[HedgeSignal]:
        """Analyze all open positions for hedge opportunities."""
        now = time.time()
        if now - self.last_scan < self.scan_interval:
            return self.signals
        self.last_scan = now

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

            # ── Check 1: Funding Rate Drag ──────────────────────────
            if side == "LONG" and fr > 0.05:
                urgency = "high" if fr > 0.10 else "medium"
                signals.append(HedgeSignal(
                    symbol=symbol,
                    action="hedge" if fr > 0.10 else "warn",
                    direction="SHORT",  # Hedge direction
                    reason=f"LONG paying {fr:.4f}% funding — costly to hold",
                    urgency=urgency,
                    suggested_size_pct=50 if fr > 0.10 else 0,
                    funding_rate=fr,
                    unrealized_pnl_pct=pnl_pct,
                ))

            elif side == "SHORT" and fr < -0.05:
                urgency = "high" if fr < -0.10 else "medium"
                signals.append(HedgeSignal(
                    symbol=symbol,
                    action="hedge" if fr < -0.10 else "warn",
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

        # ── Check 4: Funding Rate Arbitrage ─────────────────────────
        active_symbols = {t.symbol for t in active_trades}
        for symbol, fr_data in funding_rates.items():
            if symbol in active_symbols:
                continue  # Already have position

            fr = fr_data.get("rate_pct", 0)

            # Extreme positive funding → longs get paid
            if fr > 0.08:
                signals.append(HedgeSignal(
                    symbol=symbol,
                    action="funding_arb",
                    direction="LONG",
                    reason=f"Funding {fr:.4f}% — shorts paying longs, arb opportunity",
                    urgency="low",
                    suggested_size_pct=5,  # Small size for arb
                    funding_rate=fr,
                ))

            # Extreme negative funding → shorts get paid
            elif fr < -0.05:
                signals.append(HedgeSignal(
                    symbol=symbol,
                    action="funding_arb",
                    direction="SHORT",
                    reason=f"Funding {fr:.4f}% — longs paying shorts, arb opportunity",
                    urgency="low",
                    suggested_size_pct=5,
                    funding_rate=fr,
                ))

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
