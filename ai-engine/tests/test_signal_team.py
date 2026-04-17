"""Tests for SignalTeamCoordinator — parallel agents, consensus, seal."""

import asyncio
from contextlib import asynccontextmanager
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
import pytest_asyncio

from src.agents.signal_team import SignalTeamCoordinator
from src.models.signal import ConsensusResult, Signal, SignalDirection, VoteType


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_trade(status="open"):
    trade = MagicMock()
    trade.status = status
    trade.trade_id = "trade-001"
    trade.entry_price = 50_000.0
    trade.sl_order_id = "sl-001"
    trade.tp1_order_id = "tp1-001"
    trade.tp2_order_id = "tp2-001"
    trade.actual_sl_quantity = 0.01
    trade.actual_tp1_quantity = 0.005
    trade.actual_tp2_quantity = 0.005
    return trade


def _make_consensus(approved=True, confidence=0.75):
    return ConsensusResult(
        signal_id=0,
        approved=approved,
        total_votes=3,
        approve_count=3 if approved else 1,
        reject_count=0 if approved else 2,
        abstain_count=0,
        weighted_confidence=confidence,
    )


def _make_tech_result(direction="LONG"):
    return {
        "direction": direction,
        "confidence": 0.8,
        "entry_price": 50_000.0,
        "stop_loss": 49_000.0,
        "take_profit": 52_000.0,
        "risk_reward": 2.0,
    }


def _make_alpha_result():
    return {"direction": "LONG", "confidence": 0.6}


def _make_risk_result():
    return {"vote": "approve", "confidence": 0.7}


@asynccontextmanager
async def _null_lock():
    """Async context manager that does nothing — stands in for a symbol lock."""
    yield


def _build_coordinator(
    *,
    can_place=True,
    can_place_second=None,  # value returned on the SECOND call (after lock)
    tech_result=None,
    alpha_result=None,
    risk_result=None,
    consensus_approved=True,
    trade_status="open",
    bus_publish_side_effect=None,
):
    """Build a fully-mocked SignalTeamCoordinator."""
    technical = AsyncMock()
    technical.analyze.return_value = tech_result or _make_tech_result()

    alpha = AsyncMock()
    alpha.analyze.return_value = alpha_result or _make_alpha_result()

    risk = AsyncMock()
    risk.evaluate.return_value = risk_result or _make_risk_result()

    consensus = AsyncMock()
    consensus.vote.return_value = _make_consensus(approved=consensus_approved)

    # seal_guard.can_place_orders — support two-call behaviour for race tests
    seal_guard = AsyncMock()
    if can_place_second is None:
        seal_guard.can_place_orders.return_value = can_place
    else:
        seal_guard.can_place_orders.side_effect = [can_place, can_place_second]

    seal_service = AsyncMock()

    execution = AsyncMock()
    execution.execute.return_value = _make_trade(status=trade_status)

    order_placer = MagicMock()
    order_placer.get_symbol_lock.return_value = _null_lock()

    message_bus = AsyncMock()
    if bus_publish_side_effect is not None:
        message_bus.publish.side_effect = bus_publish_side_effect

    coordinator = SignalTeamCoordinator(
        technical=technical,
        alpha=alpha,
        risk=risk,
        consensus=consensus,
        seal_guard=seal_guard,
        seal_service=seal_service,
        execution=execution,
        order_placer=order_placer,
        message_bus=message_bus,
    )
    return coordinator


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------

class TestSealGuardEarlyReturn:
    @pytest.mark.asyncio
    async def test_skips_when_already_sealed(self):
        """Returns None immediately when seal_guard reports position active."""
        coord = _build_coordinator(can_place=False)
        result = await coord.run_cycle("BTCUSDT", candles=[])

        assert result is None
        coord.technical.analyze.assert_not_called()
        coord.alpha.analyze.assert_not_called()
        coord.risk.evaluate.assert_not_called()
        coord.execution.execute.assert_not_called()


class TestParallelExecution:
    @pytest.mark.asyncio
    async def test_all_three_agents_called(self):
        """technical, alpha, and risk agents must all be awaited in one cycle."""
        coord = _build_coordinator()
        await coord.run_cycle("ETHUSDT", candles=[{"close": 3000}])

        coord.technical.analyze.assert_called_once_with("ETHUSDT", [{"close": 3000}])
        coord.alpha.analyze.assert_called_once_with("ETHUSDT")
        coord.risk.evaluate.assert_called_once_with("ETHUSDT")

    @pytest.mark.asyncio
    async def test_agents_run_concurrently(self):
        """Agents must be gathered (parallel), not awaited sequentially.

        We verify this by checking asyncio.gather is invoked with all three
        coroutines — the coordinator must not await them one-by-one.
        """
        call_order: list[str] = []
        delay = 0.02  # 20 ms each

        async def slow_tech(symbol, candles):
            await asyncio.sleep(delay)
            call_order.append("tech")
            return _make_tech_result()

        async def slow_alpha(symbol):
            await asyncio.sleep(delay)
            call_order.append("alpha")
            return _make_alpha_result()

        async def slow_risk(symbol):
            await asyncio.sleep(delay)
            call_order.append("risk")
            return _make_risk_result()

        coord = _build_coordinator()
        coord.technical.analyze.side_effect = slow_tech
        coord.alpha.analyze.side_effect = slow_alpha
        coord.risk.evaluate.side_effect = slow_risk

        import time
        start = time.monotonic()
        await coord.run_cycle("BTCUSDT", candles=[])
        elapsed = time.monotonic() - start

        # If agents ran sequentially this would take ≥ 3*delay; parallel ≈ delay
        assert elapsed < delay * 2.5, (
            f"Agents appear to run sequentially: elapsed={elapsed:.3f}s"
        )
        # All three must have been called regardless
        assert set(call_order) == {"tech", "alpha", "risk"}


class TestSealAfterExecution:
    @pytest.mark.asyncio
    async def test_seal_called_with_correct_params(self):
        """seal_service.seal must receive trade data and signal levels."""
        coord = _build_coordinator()
        await coord.run_cycle("BTCUSDT", candles=[])

        coord.seal_service.seal.assert_awaited_once()
        kwargs = coord.seal_service.seal.call_args.kwargs

        assert kwargs["symbol"] == "BTCUSDT"
        assert kwargs["trade_id"] == "trade-001"
        assert kwargs["entry_price"] == 50_000.0
        assert kwargs["stop_loss"] == 49_000.0  # from tech result
        assert kwargs["tp1"] == 52_000.0        # from tech result
        assert kwargs["sl_order_id"] == "sl-001"
        assert kwargs["tp1_order_id"] == "tp1-001"

    @pytest.mark.asyncio
    async def test_seal_not_called_when_trade_not_open(self):
        """If trade status is not 'open', seal must NOT be created."""
        coord = _build_coordinator(trade_status="failed")
        await coord.run_cycle("BTCUSDT", candles=[])

        coord.seal_service.seal.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_seal_not_called_when_execution_returns_none(self):
        """If execution returns None, seal must NOT be created."""
        coord = _build_coordinator()
        coord.execution.execute.return_value = None
        await coord.run_cycle("BTCUSDT", candles=[])

        coord.seal_service.seal.assert_not_awaited()


class TestAgentFailureHandling:
    @pytest.mark.asyncio
    async def test_one_agent_failure_still_proceeds(self):
        """2/3 agents succeeding should allow the cycle to continue."""
        coord = _build_coordinator()
        coord.alpha.analyze.side_effect = RuntimeError("alpha down")

        result = await coord.run_cycle("BTCUSDT", candles=[])

        # Cycle should have produced a consensus result (not None)
        assert result is not None
        coord.consensus.vote.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_risk_failure_injects_fallback(self):
        """When risk agent fails, a cautious fallback dict must be passed to consensus."""
        coord = _build_coordinator()
        coord.risk.evaluate.side_effect = Exception("risk sentinel timeout")

        captured_results: dict = {}

        async def capture_vote(signal, results):
            captured_results.update(results)
            return _make_consensus(approved=True)

        coord.consensus.vote.side_effect = capture_vote
        await coord.run_cycle("BTCUSDT", candles=[])

        assert "risk" in captured_results
        assert captured_results["risk"]["vote"] == "reject"
        assert captured_results["risk"]["confidence"] == 0.3
        assert captured_results["risk"]["reason"] == "agent_failure_fallback"

    @pytest.mark.asyncio
    async def test_two_agent_failures_returns_none(self):
        """When 2 of 3 agents fail, cycle must return None (not crash)."""
        coord = _build_coordinator()
        coord.technical.analyze.side_effect = RuntimeError("tech down")
        coord.alpha.analyze.side_effect = RuntimeError("alpha down")

        result = await coord.run_cycle("BTCUSDT", candles=[])

        assert result is None
        coord.execution.execute.assert_not_called()

    @pytest.mark.asyncio
    async def test_all_agents_fail_returns_none(self):
        """When all 3 agents fail, cycle must return None."""
        coord = _build_coordinator()
        coord.technical.analyze.side_effect = RuntimeError("tech down")
        coord.alpha.analyze.side_effect = RuntimeError("alpha down")
        coord.risk.evaluate.side_effect = RuntimeError("risk down")

        result = await coord.run_cycle("BTCUSDT", candles=[])

        assert result is None
        coord.execution.execute.assert_not_called()


class TestAllAgentsFailedEvent:
    @pytest.mark.asyncio
    async def test_bus_event_published_on_all_fail(self):
        """signal.all_agents_failed must be published when < 2 agents succeed."""
        published_events: list[tuple] = []

        async def capture_publish(topic, payload):
            published_events.append((topic, payload))

        coord = _build_coordinator(bus_publish_side_effect=capture_publish)
        coord.technical.analyze.side_effect = RuntimeError("tech down")
        coord.alpha.analyze.side_effect = RuntimeError("alpha down")

        await coord.run_cycle("BTCUSDT", candles=[])

        # Give asyncio.ensure_future a chance to run
        await asyncio.sleep(0)

        assert len(published_events) == 1
        topic, payload = published_events[0]
        assert topic == "signal.all_agents_failed"
        assert payload["symbol"] == "BTCUSDT"
        assert "technical" in payload["failed_agents"]
        assert "alpha" in payload["failed_agents"]
        assert "risk" not in payload["failed_agents"]

    @pytest.mark.asyncio
    async def test_bus_event_lists_correct_failed_agents(self):
        """Failed agent names in the event payload must match actual failures."""
        published_events: list[tuple] = []

        async def capture_publish(topic, payload):
            published_events.append((topic, payload))

        coord = _build_coordinator(bus_publish_side_effect=capture_publish)
        coord.alpha.analyze.side_effect = RuntimeError("alpha down")
        coord.risk.evaluate.side_effect = RuntimeError("risk down")

        await coord.run_cycle("BTCUSDT", candles=[])
        await asyncio.sleep(0)

        assert len(published_events) == 1
        payload = published_events[0][1]
        assert set(payload["failed_agents"]) == {"alpha", "risk"}


class TestRaceConditionPrevention:
    @pytest.mark.asyncio
    async def test_double_check_seal_after_lock_skips_execution(self):
        """If seal_guard returns False on the SECOND check (inside lock),
        execution must be skipped but the consensus result is still returned."""
        # First call (before gather): True — passes initial guard
        # Second call (inside lock): False — concurrent cycle sealed it
        coord = _build_coordinator(can_place=True, can_place_second=False)

        result = await coord.run_cycle("BTCUSDT", candles=[])

        # Consensus was reached and returned
        assert result is not None
        assert result.approved is True

        # But execution must NOT have been called
        coord.execution.execute.assert_not_called()
        coord.seal_service.seal.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_symbol_lock_acquired_before_execution(self):
        """get_symbol_lock must be called with the correct symbol."""
        coord = _build_coordinator()
        await coord.run_cycle("SOLUSDT", candles=[])

        coord.order_placer.get_symbol_lock.assert_called_once_with("SOLUSDT")


class TestRejectedConsensus:
    @pytest.mark.asyncio
    async def test_rejected_consensus_does_not_execute(self):
        """When consensus rejects a signal, execution must not be called."""
        coord = _build_coordinator(consensus_approved=False)
        result = await coord.run_cycle("BTCUSDT", candles=[])

        assert result is not None
        assert result.approved is False
        coord.execution.execute.assert_not_called()
        coord.seal_service.seal.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_rejected_consensus_returns_consensus_result(self):
        """Rejected cycle must return the ConsensusResult, not None."""
        coord = _build_coordinator(consensus_approved=False)
        result = await coord.run_cycle("BTCUSDT", candles=[])

        assert isinstance(result, ConsensusResult)
        assert result.approved is False


class TestBuildSignal:
    def test_direction_string_converted_to_enum(self):
        """_build_signal must coerce string directions to SignalDirection enum."""
        coord = _build_coordinator()
        signal = coord._build_signal("BTCUSDT", {
            "technical": _make_tech_result(direction="SHORT"),
            "alpha": _make_alpha_result(),
            "risk": _make_risk_result(),
        })
        assert signal.direction == SignalDirection.SHORT

    def test_unknown_direction_falls_back_to_neutral(self):
        """_build_signal must default to NEUTRAL for unrecognised direction strings."""
        coord = _build_coordinator()
        signal = coord._build_signal("BTCUSDT", {
            "technical": {**_make_tech_result(), "direction": "SIDEWAYS"},
            "alpha": _make_alpha_result(),
            "risk": _make_risk_result(),
        })
        assert signal.direction == SignalDirection.NEUTRAL

    def test_confidence_blend_weighted_70_30(self):
        """Confidence must be 70% technical + 30% alpha."""
        coord = _build_coordinator()
        signal = coord._build_signal("BTCUSDT", {
            "technical": {**_make_tech_result(), "confidence": 0.8},
            "alpha": {**_make_alpha_result(), "confidence": 0.6},
            "risk": _make_risk_result(),
        })
        expected = 0.8 * 0.7 + 0.6 * 0.3
        assert abs(signal.confidence - expected) < 1e-9

    def test_source_agent_is_signal_team(self):
        """source_agent field must always be 'signal_team'."""
        coord = _build_coordinator()
        signal = coord._build_signal("ETHUSDT", {
            "technical": _make_tech_result(),
            "alpha": _make_alpha_result(),
            "risk": _make_risk_result(),
        })
        assert signal.source_agent == "signal_team"

    def test_missing_alpha_defaults_confidence_to_zero(self):
        """When alpha key is absent, alpha confidence defaults to 0.0."""
        coord = _build_coordinator()
        signal = coord._build_signal("BTCUSDT", {
            "technical": {**_make_tech_result(), "confidence": 0.8},
            "risk": _make_risk_result(),
        })
        expected = 0.8 * 0.7 + 0.0 * 0.3
        assert abs(signal.confidence - expected) < 1e-9
