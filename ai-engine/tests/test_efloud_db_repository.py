"""Repository tests for efloud DB I/O — uses an in-process fake pool.

The real asyncpg pool is exercised by deploy-time integration tests; here
we just verify SQL shape, parameter binding order, and the repo's
EfloudConfig ↔ row mapping.
"""

from unittest.mock import AsyncMock

import pytest


class FakePool:
    """Mimics src.services.db.db_pool surface; records every call."""

    def __init__(self, *, fetchrow=None, fetchval=None):
        self.fetchrow = AsyncMock(return_value=fetchrow)
        self.fetchval = AsyncMock(return_value=fetchval)
        self.fetch = AsyncMock(return_value=[])
        self.execute = AsyncMock(return_value="UPDATE 1")


@pytest.mark.asyncio
class TestBotConfigRepo:
    async def test_load_returns_default_when_row_missing(self):
        from src.services.bot.efloud.db_repository import load_bot_config

        pool = FakePool(fetchrow=None)
        cfg = await load_bot_config(pool)
        # Defaults from EfloudConfig
        assert cfg.min_confluence == 55
        assert cfg.min_rr == 1.8

    async def test_load_returns_row_values_when_present(self):
        from src.services.bot.efloud.db_repository import load_bot_config

        row = {
            "strategy": "efloud",
            "min_confluence": 72,
            "min_rr": 2.5,
            "risk_per_trade_pct": 1.0,
            "daily_loss_limit_pct": 3.0,
            "weekly_drawdown_limit_pct": 8.0,
            "max_position_notional_pct": 3.0,
            "testnet": False,
            "extra": {},
        }
        pool = FakePool(fetchrow=row)
        cfg = await load_bot_config(pool)
        assert cfg.min_confluence == 72
        assert cfg.min_rr == 2.5
        assert cfg.testnet is False

    async def test_save_runs_upsert_with_strategy(self):
        from src.services.bot.efloud import EfloudConfig
        from src.services.bot.efloud.db_repository import save_bot_config

        pool = FakePool()
        cfg = EfloudConfig(min_confluence=72, min_rr=2.5)
        await save_bot_config(pool, strategy="efloud", config=cfg)

        pool.execute.assert_awaited_once()
        sql = pool.execute.call_args.args[0]
        assert "bot_runtime_config" in sql
        assert "INSERT" in sql.upper() or "UPDATE" in sql.upper()
        # Verify strategy got bound (positional or named)
        bound = pool.execute.call_args.args
        assert "efloud" in bound

    async def test_load_active_strategy_returns_default_for_empty(self):
        from src.services.bot.efloud.db_repository import load_active_strategy

        pool = FakePool(fetchval=None)
        s = await load_active_strategy(pool)
        assert s == "ew_smc"  # plan default until cutover

    async def test_load_active_strategy_returns_db_value(self):
        from src.services.bot.efloud.db_repository import load_active_strategy

        pool = FakePool(fetchval="efloud")
        assert await load_active_strategy(pool) == "efloud"

    async def test_set_active_strategy_validates_known(self):
        from src.services.bot.efloud.db_repository import set_active_strategy

        pool = FakePool()
        with pytest.raises(ValueError, match="strategy"):
            await set_active_strategy(pool, "nonsense")
        pool.execute.assert_not_called()


@pytest.mark.asyncio
class TestEfloudStateRepo:
    async def test_load_state_returns_empty_on_missing(self):
        from src.services.bot.efloud.db_repository import load_efloud_state

        pool = FakePool(fetchrow=None)
        snap = await load_efloud_state(pool, user_id="00000000-0000-0000-0000-000000000001")
        assert snap.breaker_state.tripped is False
        assert snap.positions == []

    async def test_save_state_writes_jsonb(self):
        import json
        from src.services.bot.efloud.lifecycle import Entry, LivePosition
        from src.services.bot.efloud.safety import BreakerState
        from src.services.bot.efloud.db_repository import (
            save_efloud_state, EfloudStateSnapshot,
        )

        pool = FakePool()
        snap = EfloudStateSnapshot(
            breaker_state=BreakerState(tripped=True, reason="manual"),
            positions=[
                LivePosition(
                    id="p1", symbol="BTCUSDT", direction="LONG",
                    entries=[Entry("e1", 100.0, 1.0, "t0")],
                    sl=95.0, tp1=105.0, tp2=110.0,
                ),
            ],
            trades_today=[{"pnl": -50.0}],
            telemetry={"cycle_count": 12},
        )
        await save_efloud_state(pool, user_id="00000000-0000-0000-0000-000000000001", snapshot=snap)

        pool.execute.assert_awaited_once()
        bound = pool.execute.call_args.args
        # First positional after the SQL is user_id, then JSONB blobs
        assert "00000000-0000-0000-0000-000000000001" in bound
        # Find the JSONB strings; they should be valid JSON
        json_args = [a for a in bound if isinstance(a, str) and a.startswith("{") or (isinstance(a, str) and a.startswith("["))]
        for a in json_args:
            json.loads(a)  # must not raise