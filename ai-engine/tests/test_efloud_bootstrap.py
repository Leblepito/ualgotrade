"""Tests for efloud schema bootstrap (self-heal at ai-engine startup)."""

from unittest.mock import AsyncMock

import pytest


@pytest.mark.asyncio
class TestEnsureEfloudTables:
    async def test_runs_each_statement_in_order(self):
        from src.services.bot.efloud.bootstrap import ensure_efloud_tables

        pool = AsyncMock()
        await ensure_efloud_tables(pool)
        # Expect 4 statements: config DDL, config seed, state DDL, state index
        assert pool.execute.await_count == 4
        sqls = [call.args[0] for call in pool.execute.await_args_list]
        assert any("CREATE TABLE IF NOT EXISTS bot_runtime_config" in s for s in sqls)
        assert any("INSERT INTO bot_runtime_config" in s for s in sqls)
        assert any("CREATE TABLE IF NOT EXISTS efloud_state" in s for s in sqls)
        assert any("CREATE INDEX IF NOT EXISTS idx_efloud_state_user" in s for s in sqls)

    async def test_swallows_exceptions(self):
        """One failing statement must not block the others."""
        from src.services.bot.efloud.bootstrap import ensure_efloud_tables

        pool = AsyncMock()
        # First statement raises, others should still run
        pool.execute.side_effect = [
            Exception("permission denied for table bot_runtime_config"),
            "INSERT 0 0",
            "CREATE TABLE",
            "CREATE INDEX",
        ]
        # Should NOT raise
        await ensure_efloud_tables(pool)
        assert pool.execute.await_count == 4

    async def test_returns_none(self):
        from src.services.bot.efloud.bootstrap import ensure_efloud_tables

        pool = AsyncMock()
        result = await ensure_efloud_tables(pool)
        assert result is None
