"""Round-trip serialization tests for efloud state ↔ DB JSONB.

These tests pin the serialization contract without touching Postgres:
the actual asyncpg I/O is exercised in integration tests on deploy.
"""


class TestBreakerStateSerialization:
    def test_round_trip_default_state(self):
        from src.services.bot.efloud.safety import BreakerState
        from src.services.bot.efloud.db_state import (
            breaker_state_to_dict, breaker_state_from_dict,
        )

        state = BreakerState()
        rt = breaker_state_from_dict(breaker_state_to_dict(state))
        assert rt.tripped == state.tripped
        assert rt.reason == state.reason
        assert rt.consecutive_losses == state.consecutive_losses
        assert rt.detail == state.detail

    def test_round_trip_tripped_state(self):
        from src.services.bot.efloud.safety import BreakerState
        from src.services.bot.efloud.db_state import (
            breaker_state_to_dict, breaker_state_from_dict,
        )

        state = BreakerState(
            tripped=True, reason="daily_loss",
            consecutive_losses=3,
            peak_balance=10000.0, current_balance=9650.0,
            daily_loss_pct=-3.5, weekly_drawdown_pct=2.1,
            detail="daily -3.5% exceeds -3.0%",
            history=[{"event": "trip", "ts": "2026-04-30"}],
        )
        d = breaker_state_to_dict(state)
        # JSONB-friendly: only primitives + lists + dicts
        import json
        json.dumps(d)  # must not raise

        rt = breaker_state_from_dict(d)
        assert rt.tripped is True
        assert rt.reason == "daily_loss"
        assert rt.peak_balance == 10000.0
        assert rt.detail.startswith("daily")
        assert rt.history == state.history


class TestPositionSerialization:
    def test_round_trip_open_position(self):
        from src.services.bot.efloud.lifecycle import Entry, LivePosition
        from src.services.bot.efloud.db_state import (
            position_to_dict, position_from_dict,
        )

        pos = LivePosition(
            id="abcd1234", symbol="BTCUSDT", direction="LONG",
            entries=[Entry("e1", 100.0, 1.0, "2026-04-30T00:00:00", "initial")],
            sl=95.0, tp1=105.0, tp2=110.0,
            opened_at="2026-04-30T00:00:00",
        )
        d = position_to_dict(pos)
        rt = position_from_dict(d)
        assert rt.id == pos.id
        assert rt.symbol == pos.symbol
        assert rt.direction == "LONG"
        assert len(rt.entries) == 1
        assert rt.entries[0].price == 100.0
        assert rt.is_open is True

    def test_round_trip_closed_position_with_exits(self):
        from src.services.bot.efloud.lifecycle import Entry, Exit, LivePosition
        from src.services.bot.efloud.db_state import (
            position_to_dict, position_from_dict,
        )

        pos = LivePosition(
            id="cl0sed01", symbol="ETHUSDT", direction="SHORT",
            entries=[Entry("e1", 200.0, 1.0, "ts", "initial")],
            exits=[Exit("x1", 190.0, 1.0, "ts2", "TP2", 10.0)],
            sl=210.0, tp1=195.0, tp2=190.0,
            tp2_hit=True, closed_at="2026-04-30T01:00:00",
        )
        rt = position_from_dict(position_to_dict(pos))
        assert rt.is_open is False
        assert rt.tp2_hit is True
        assert rt.realized_pnl == 10.0

    def test_position_list_round_trip(self):
        """JSONB column stores positions as a list."""
        from src.services.bot.efloud.lifecycle import Entry, LivePosition
        from src.services.bot.efloud.db_state import (
            positions_to_list, positions_from_list,
        )

        positions = [
            LivePosition(
                id=f"p{i}", symbol="BTCUSDT", direction="LONG",
                entries=[Entry(f"e{i}", 100.0 + i, 1.0, "ts", "initial")],
                sl=95.0, tp1=105.0, tp2=110.0,
            )
            for i in range(3)
        ]
        rt = positions_from_list(positions_to_list(positions))
        assert len(rt) == 3
        assert [p.entries[0].price for p in rt] == [100.0, 101.0, 102.0]


class TestBotConfigSerialization:
    def test_efloud_config_round_trip(self):
        """EfloudConfig <-> dict for bot_runtime_config row mapping."""
        from src.services.bot.efloud import EfloudConfig
        from src.services.bot.efloud.db_state import (
            efloud_config_to_dict, efloud_config_from_dict,
        )

        cfg = EfloudConfig(
            min_confluence=72,
            min_rr=2.5,
            risk_per_trade_pct=1.0,
            testnet=False,
        )
        d = efloud_config_to_dict(cfg)
        rt = efloud_config_from_dict(d)
        assert rt.min_confluence == 72
        assert rt.min_rr == 2.5
        assert rt.risk_per_trade_pct == 1.0
        assert rt.testnet is False
