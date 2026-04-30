"""Executor: SignalResult → opened position with SL/TP/seal.

Live mode requires (client, gateway, seal_service). If any of those is
None, the executor falls into PAPER mode: positions are recorded in
self.paper_ledger and self.lifecycle but no exchange API is called.

The live path mirrors BotOrchestrator's executor pattern:
  1. fetch account balance
  2. compute risk-based qty (via _sizing.compute_order_qty)
  3. round qty against exchange info
  4. place entry market order via OrderGateway
  5. place SL (full qty) + TP1 (60%) + TP2 (40%) via OrderGateway
  6. seal the trade via OrderSealService
  7. record LivePosition in self.lifecycle

A failure at step 5 (SL/TP placement) leaves the position open without
protection — logged but not aborted, since closing the entry would
require yet another order. Step 6 (seal) failure also logs and continues
— the orders are placed, only the immutability tracking is missing.
Both failure modes are intended to be surfaced by reconciliation in a
later chunk.
"""
from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass, field
from typing import Any, Optional

from .config import EfloudConfig
from .lifecycle import LivePosition, PositionLifecycle
from .signals import SignalResult
from ._sizing import compute_order_qty

log = logging.getLogger(__name__)


@dataclass
class _PaperLedger:
    """In-memory record of paper trades (testnet without real orders)."""

    entries: list[dict[str, Any]] = field(default_factory=list)


class EfloudExecutor:
    """Opens positions on signal — live or paper mode.

    Paper mode trips when ANY of (client, gateway, seal_service) is None.
    All three are required for live execution; partial deps fall back to
    paper as a safety default.
    """

    def __init__(self, client, gateway, seal_service):
        self.client = client
        self.gateway = gateway
        self.seal_service = seal_service
        self.lifecycle = PositionLifecycle()
        self.paper_ledger = _PaperLedger()
        self._is_paper = client is None or gateway is None or seal_service is None
        if self._is_paper:
            log.info(
                "EfloudExecutor in PAPER mode (client=%s gateway=%s seal=%s)",
                client is not None, gateway is not None, seal_service is not None,
            )

    async def open_position(
        self,
        signal: SignalResult,
        config: EfloudConfig,
    ) -> Optional[LivePosition]:
        if self._is_paper:
            return self._open_paper(signal, config)
        return await self._open_live(signal, config)

    # ── Paper path ─────────────────────────────────────────────────────

    def _open_paper(
        self,
        signal: SignalResult,
        config: EfloudConfig,
    ) -> Optional[LivePosition]:
        # Use a fixed paper balance so sizing math runs the same code path.
        qty = compute_order_qty(signal, config, account_balance_usdt=10000.0)
        if qty <= 0:
            log.info("PAPER skip: qty=0 for %s", signal.symbol)
            return None
        direction = "LONG" if signal.direction == "long" else "SHORT"
        pos = self.lifecycle.open_position(
            symbol=signal.symbol,
            direction=direction,
            entry_price=signal.entry_price,
            size=qty,
            sl=signal.stop_loss,
            tp1=signal.take_profit_1,
            tp2=signal.take_profit_2,
            scenario_id=f"paper-{uuid.uuid4().hex[:8]}",
        )
        self.paper_ledger.entries.append({
            "symbol": signal.symbol,
            "direction": direction,
            "entry": signal.entry_price,
            "size": qty,
            "sl": signal.stop_loss,
            "tp1": signal.take_profit_1,
            "tp2": signal.take_profit_2,
            "position_id": pos.id,
        })
        log.info(
            "PAPER: opened %s %s qty=%.6f entry=%.4f sl=%.4f tp1=%.4f tp2=%.4f",
            signal.symbol, direction, qty, signal.entry_price,
            signal.stop_loss, signal.take_profit_1, signal.take_profit_2,
        )
        return pos

    # ── Live path ──────────────────────────────────────────────────────

    async def _open_live(
        self,
        signal: SignalResult,
        config: EfloudConfig,
    ) -> Optional[LivePosition]:
        # 1. Balance
        try:
            acct = await self.client.get_account()
            balance = float(acct.get("availableBalance", 0))
        except Exception as exc:
            log.warning("efloud open: account fetch failed for %s: %s — abort", signal.symbol, exc)
            return None

        # 2. Sizing
        qty = compute_order_qty(signal, config, account_balance_usdt=balance)
        if qty <= 0:
            log.info(
                "efloud open: qty=0 for %s (balance=%.2f sl_distance=%.4f) — skip",
                signal.symbol, balance, abs(signal.entry_price - signal.stop_loss),
            )
            return None

        # 3. Quantize against exchange info
        info: dict[str, Any] = {}
        try:
            info = await self.client.get_exchange_info(signal.symbol)
            qty = self.client.round_quantity(qty, info)
        except Exception:
            log.warning("efloud open: exchange info unavailable for %s — using raw qty", signal.symbol)
        if qty <= 0:
            log.info("efloud open: rounded qty=0 for %s — skip", signal.symbol)
            return None

        is_long = signal.direction == "long"
        direction_pos_side = "LONG" if is_long else "SHORT"
        entry_side = "BUY" if is_long else "SELL"
        close_side = "SELL" if is_long else "BUY"

        # 4. Entry via gateway
        entry = await self.gateway.place_entry_order(
            symbol=signal.symbol,
            side=entry_side,
            quantity=qty,
            position_side=direction_pos_side,
            caller="efloud_entry",
        )
        if entry.get("rejected"):
            log.warning(
                "efloud entry rejected for %s: %s",
                signal.symbol, entry.get("reason"),
            )
            return None

        actual_qty = float(entry.get("executedQty", qty)) or qty
        actual_price = float(entry.get("avgPrice", signal.entry_price)) or signal.entry_price

        # 5. SL + TP1 + TP2 (best-effort: log and continue on individual failures)
        sl_oid = ""
        tp1_oid = ""
        tp2_oid = ""
        sl_qty = 0.0
        tp1_qty = 0.0
        tp2_qty = 0.0
        try:
            sl_price = self.client.round_price(signal.stop_loss, info) if info else signal.stop_loss
            sl_o = await self.gateway.place_sl_order(
                symbol=signal.symbol,
                side=close_side,
                quantity=actual_qty,
                stop_price=sl_price,
                position_side=direction_pos_side,
                caller="efloud_initial_sl",
            )
            if not sl_o.get("rejected"):
                sl_oid = str(sl_o.get("orderId", ""))
                sl_qty = actual_qty

            tp1_qty_raw = actual_qty * 0.6
            tp2_qty_raw = actual_qty - tp1_qty_raw
            if info:
                tp1_qty = self.client.round_quantity(tp1_qty_raw, info)
                tp2_qty = self.client.round_quantity(tp2_qty_raw, info)
            else:
                tp1_qty = tp1_qty_raw
                tp2_qty = tp2_qty_raw

            tp1_price = self.client.round_price(signal.take_profit_1, info) if info else signal.take_profit_1
            tp1_o = await self.gateway.place_tp_order(
                symbol=signal.symbol,
                side=close_side,
                quantity=tp1_qty,
                stop_price=tp1_price,
                position_side=direction_pos_side,
                caller="efloud_initial_tp1",
            )
            if not tp1_o.get("rejected"):
                tp1_oid = str(tp1_o.get("orderId", ""))

            tp2_price = self.client.round_price(signal.take_profit_2, info) if info else signal.take_profit_2
            tp2_o = await self.gateway.place_tp_order(
                symbol=signal.symbol,
                side=close_side,
                quantity=tp2_qty,
                stop_price=tp2_price,
                position_side=direction_pos_side,
                caller="efloud_initial_tp2",
            )
            if not tp2_o.get("rejected"):
                tp2_oid = str(tp2_o.get("orderId", ""))
        except Exception:
            log.exception(
                "efloud SL/TP placement raised for %s — entry filled but protection partial",
                signal.symbol,
            )

        # 6. Seal (best-effort: log and continue; reconciliation will catch unsealed trades)
        trade_id = f"efloud-{signal.symbol}-{uuid.uuid4().hex[:8]}"
        try:
            await self.seal_service.seal(
                trade_id=trade_id,
                symbol=signal.symbol,
                position_side=direction_pos_side,
                entry_price=actual_price,
                stop_loss=signal.stop_loss,
                tp1=signal.take_profit_1,
                tp2=signal.take_profit_2,
                sl_order_id=sl_oid,
                tp1_order_id=tp1_oid,
                tp2_order_id=tp2_oid,
                actual_sl_qty=sl_qty,
                actual_tp1_qty=tp1_qty,
                actual_tp2_qty=tp2_qty,
            )
        except Exception:
            log.exception(
                "efloud seal failed for %s trade=%s — orders placed but unsealed",
                signal.symbol, trade_id,
            )

        # 7. Record LivePosition
        pos = self.lifecycle.open_position(
            symbol=signal.symbol,
            direction=direction_pos_side,
            entry_price=actual_price,
            size=actual_qty,
            sl=signal.stop_loss,
            tp1=signal.take_profit_1,
            tp2=signal.take_profit_2,
            scenario_id=trade_id,
        )
        log.info(
            "efloud LIVE: opened %s %s qty=%.6f entry=%.4f sl=%.4f tp1=%.4f tp2=%.4f trade=%s",
            signal.symbol, direction_pos_side, actual_qty, actual_price,
            signal.stop_loss, signal.take_profit_1, signal.take_profit_2, trade_id,
        )
        return pos
