"""SignalTeamCoordinator — parallel agent execution with consensus and seal."""

import asyncio
import logging

from src.models.signal import Signal, SignalDirection

logger = logging.getLogger(__name__)


def _get_agent_method(agent, method_name: str):
    """Return a real agent method without triggering AsyncMock child creation."""
    mock_children = getattr(agent, "_mock_children", None)
    if isinstance(mock_children, dict):
        method = mock_children.get(method_name)
        if callable(method):
            return method

    method = agent.__dict__.get(method_name)
    if callable(method):
        return method

    class_method = getattr(type(agent), method_name, None)
    if callable(class_method):
        return getattr(agent, method_name)

    return None


async def _run_agent(agent, symbol: str, *args, **kwargs):
    """Compatibility wrapper for agents exposing either evaluate() or analyze()."""
    evaluate = _get_agent_method(agent, "evaluate")
    if callable(evaluate):
        try:
            return await evaluate(symbol, *args, **kwargs)
        except TypeError:
            logger.debug("Agent evaluate() signature mismatch, falling back to analyze()", exc_info=True)

    analyze = _get_agent_method(agent, "analyze")
    if callable(analyze):
        return await analyze(symbol, *args, **kwargs)

    raise AttributeError(f"{agent.__class__.__name__} exposes neither evaluate() nor analyze()")


class SignalTeamCoordinator:
    """Runs analysis agents in parallel, votes via consensus, seals orders."""

    def __init__(self, technical, alpha, risk, consensus,
                 seal_guard, seal_service, execution, order_placer, message_bus):
        self.technical = technical
        self.alpha = alpha
        self.risk = risk
        self.consensus = consensus
        self.seal_guard = seal_guard
        self.seal_service = seal_service
        self.execution = execution
        self.order_placer = order_placer
        self._bus = message_bus

    async def analyze(self, symbol: str, **kwargs):
        """BaseAgent-compatible entry point for call sites expecting analyze()."""
        candles = kwargs.pop("candles", None)
        if candles is None:
            candles = []
        position_side = kwargs.pop("position_side", "BOTH")
        return await self.run_cycle(symbol, candles, position_side=position_side)

    async def evaluate(self, symbol: str, **kwargs):
        """Compatibility alias for call sites expecting evaluate()."""
        return await self.analyze(symbol, **kwargs)

    async def run_cycle(self, symbol: str, candles: list, position_side: str = "BOTH"):
        # STEP 1: Seal guard — skip if already sealed
        if not await self.seal_guard.can_place_orders(symbol, position_side):
            logger.info(f"SEALED: {symbol}/{position_side} already has active position, skipping")
            return None

        # STEP 2: Run all agents in PARALLEL
        results_raw = await asyncio.gather(
            _run_agent(self.technical, symbol, candles),
            _run_agent(self.alpha, symbol),
            _run_agent(self.risk, symbol),
            return_exceptions=True,
        )

        # STEP 3: Handle failures — minimum 2/3 agents must succeed
        results = self._handle_failures(symbol, *results_raw)
        if not results:
            return None

        # STEP 4: Build signal + consensus vote
        signal = self._build_signal(symbol, results)
        consensus_result = await self.consensus.vote(signal, results)

        if not consensus_result.approved:
            logger.info(
                f"REJECTED: {symbol} consensus={consensus_result.weighted_confidence:.2f}"
            )
            return consensus_result

        # STEP 5: Execute + seal ATOMICALLY under symbol lock
        async with self.order_placer.get_symbol_lock(symbol):
            # Double-check seal after acquiring lock (prevents race)
            if not await self.seal_guard.can_place_orders(symbol, position_side):
                logger.info(f"SEALED: {symbol} sealed by concurrent cycle, skipping")
                return consensus_result

            trade = await self.execution.execute(signal)
            if trade and getattr(trade, 'status', None) == "open":
                total_qty = float(getattr(trade, 'quantity', 0) or 0)
                tp1_qty = float(getattr(trade, 'tp1_quantity', total_qty * 0.6) or total_qty * 0.6)
                tp2_qty = float(getattr(trade, 'tp2_quantity', total_qty * 0.4) or total_qty * 0.4)
                await self.seal_service.seal(
                    trade_id=trade.trade_id,
                    symbol=symbol,
                    position_side=position_side,
                    entry_price=trade.entry_price,
                    stop_loss=signal.stop_loss,
                    tp1=signal.take_profit,
                    tp2=getattr(signal, 'tp2', None) or signal.take_profit,
                    sl_order_id=str(getattr(trade, 'sl_order_id', '')),
                    tp1_order_id=str(getattr(trade, 'tp1_order_id', '')),
                    tp2_order_id=str(getattr(trade, 'tp2_order_id', '')),
                    actual_sl_qty=total_qty,
                    actual_tp1_qty=tp1_qty,
                    actual_tp2_qty=tp2_qty,
                )

        return consensus_result

    def _handle_failures(self, symbol, tech, alpha, risk):
        successful = {}
        for name, result in [("technical", tech), ("alpha", alpha), ("risk", risk)]:
            if isinstance(result, Exception):
                logger.warning(f"Agent {name} failed for {symbol}: {result}")
            else:
                successful[name] = result

        if len(successful) < 2:
            logger.error(f"ALL_AGENTS_FAILED: {symbol} — {3 - len(successful)} failures")
            task = asyncio.create_task(self._bus.publish("signal.all_agents_failed", {
                "symbol": symbol,
                "failed_agents": [n for n, r in [("technical", tech), ("alpha", alpha), ("risk", risk)]
                                  if isinstance(r, Exception)],
            }))
            task.add_done_callback(lambda t: logger.warning("bus publish failed: %s", t.exception()) if t.exception() else None)
            return None

        # If risk failed, use cautious fallback
        if "risk" not in successful:
            successful["risk"] = {
                "vote": "reject", "confidence": 0.3, "reason": "agent_failure_fallback"
            }

        return successful

    def _build_signal(self, symbol, results):
        tech = results.get("technical", {})
        alpha = results.get("alpha", {})
        direction = tech.get("direction", "NEUTRAL")
        if isinstance(direction, str):
            try:
                direction = SignalDirection(direction)
            except ValueError:
                direction = SignalDirection.NEUTRAL

        return Signal(
            symbol=symbol,
            direction=direction,
            confidence=tech.get("confidence", 0.0) * 0.7 + alpha.get("confidence", 0.0) * 0.3,
            source_agent="signal_team",
            entry_price=tech.get("entry_price", 0.0),
            stop_loss=tech.get("stop_loss", 0.0),
            take_profit=tech.get("take_profit", 0.0),
            tp2=tech.get("tp2", tech.get("take_profit", 0.0)),
            risk_reward=tech.get("risk_reward", 0.0),
        )
