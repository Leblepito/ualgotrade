"""Async database layer with in-memory fallback when PostgreSQL is unavailable."""

import asyncio
import logging
from datetime import datetime, timezone

logger = logging.getLogger(__name__)

try:
    import asyncpg
except ImportError:
    asyncpg = None  # type: ignore


# ---------------------------------------------------------------------------
#  In-memory fallback store
# ---------------------------------------------------------------------------

class _InMemoryRow(dict):
    """Dict that also supports attribute-style access (like asyncpg.Record)."""
    def __getattr__(self, name: str):
        try:
            return self[name]
        except KeyError:
            raise AttributeError(name)

    def get(self, key, default=None):
        return super().get(key, default)


class InMemoryStore:
    """Simple in-memory signal/vote/memory store that replaces PostgreSQL for dev."""

    def __init__(self):
        self._signals: list[dict] = []
        self._votes: list[dict] = []
        self._heartbeats: dict[str, dict] = {}
        self._memories: list[dict] = []
        self._next_id = 1
        self._next_mem_id = 1
        self._lock = asyncio.Lock()

    async def insert_signal(self, **kwargs) -> int:
        async with self._lock:
            sig_id = self._next_id
            self._next_id += 1
            row = {
                "id": sig_id,
                "created_at": datetime.now(timezone.utc),
                **kwargs,
            }
            self._signals.append(row)
            return sig_id

    async def update_signal_status(self, signal_id: int, status: str) -> None:
        async with self._lock:
            for sig in self._signals:
                if sig["id"] == signal_id:
                    sig["status"] = status
                    break

    async def get_recent_signals(self, limit: int = 20, symbol: str | None = None, status: str | None = None) -> list[dict]:
        async with self._lock:
            results = list(self._signals)
        if symbol:
            results = [s for s in results if s.get("symbol") == symbol]
        if status:
            results = [s for s in results if s.get("status") == status]
        results.sort(key=lambda s: s.get("created_at", datetime.min.replace(tzinfo=timezone.utc)), reverse=True)
        return results[:limit]

    async def insert_vote(self, **kwargs) -> None:
        async with self._lock:
            self._votes.append({
                "created_at": datetime.now(timezone.utc),
                **kwargs,
            })

    async def upsert_heartbeat(self, agent_name: str, **kwargs) -> None:
        async with self._lock:
            self._heartbeats[agent_name] = {
                "agent_name": agent_name,
                "last_heartbeat": datetime.now(timezone.utc),
                **kwargs,
            }

    async def get_heartbeats(self) -> list[dict]:
        async with self._lock:
            return list(self._heartbeats.values())

    async def get_heartbeat(self, agent_name: str) -> dict | None:
        async with self._lock:
            return self._heartbeats.get(agent_name)

    async def insert_memory(self, **kwargs) -> int:
        async with self._lock:
            mem_id = self._next_mem_id
            self._next_mem_id += 1
            row = {
                "id": mem_id,
                "created_at": datetime.now(timezone.utc),
                **kwargs,
            }
            self._memories.append(row)
            return mem_id

    async def get_memories(self, agent_name: str, memory_type: str | None = None,
                           symbol: str | None = None, limit: int = 10) -> list[dict]:
        async with self._lock:
            results = [m for m in self._memories if m.get("agent_name") == agent_name]
        if memory_type:
            results = [m for m in results if m.get("memory_type") == memory_type]
        if symbol:
            results = [m for m in results if m.get("symbol") == symbol]
        results.sort(
            key=lambda m: (m.get("importance", 0), m.get("created_at", datetime.min.replace(tzinfo=timezone.utc))),
            reverse=True,
        )
        return results[:limit]


_mem_store = InMemoryStore()


# ---------------------------------------------------------------------------
#  Database pool with automatic fallback
# ---------------------------------------------------------------------------

class DatabasePool:
    """Manages an asyncpg connection pool with in-memory fallback."""

    def __init__(self):
        self.pool = None
        self._in_memory = False
        self._shutting_down = False
        self._dsn: str = ""
        self._mem_seals: dict = {}  # In-memory seal store: "symbol_positionSide" -> OrderSeal

    @property
    def is_in_memory(self) -> bool:
        return self._in_memory or self.pool is None

    @property
    def mem(self) -> InMemoryStore:
        return _mem_store

    @property
    def _should_use_memory(self) -> bool:
        """Return True if we should route queries through the in-memory store."""
        if self._in_memory:
            return True
        if self.pool is None:
            logger.info("Database pool not initialized — switching to in-memory store")
            self._in_memory = True
            return True
        return False

    async def connect(self, dsn: str, min_size: int = 2, max_size: int = 10) -> None:
        if not dsn or asyncpg is None:
            logger.warning("No database URL or asyncpg not installed — using in-memory store")
            self._in_memory = True
            return
        self._dsn = dsn
        try:
            self.pool = await asyncpg.create_pool(dsn, min_size=min_size, max_size=max_size)
            logger.info("Database pool connected")
            await self._ensure_tables()
        except Exception as e:
            logger.warning("Database connection failed, falling back to in-memory store: %s", e)
            self._in_memory = True

    async def _ensure_tables(self) -> None:
        """Create required tables if they don't exist."""
        ddl = """
        CREATE TABLE IF NOT EXISTS ualgo_signal (
            id SERIAL PRIMARY KEY,
            agent_name VARCHAR(50) NOT NULL DEFAULT 'orchestrator',
            symbol VARCHAR(20) NOT NULL,
            direction VARCHAR(10) NOT NULL,
            confidence FLOAT NOT NULL DEFAULT 0.5,
            source_agent VARCHAR(50) NOT NULL DEFAULT 'orchestrator',
            reasoning JSONB DEFAULT '{}',
            status VARCHAR(20) NOT NULL DEFAULT 'pending',
            strategy_id VARCHAR(50) DEFAULT 'default',
            timeframe VARCHAR(10) DEFAULT '1h',
            entry_price FLOAT,
            stop_loss FLOAT,
            take_profit FLOAT,
            risk_reward FLOAT,
            created_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS ualgo_consensus_vote (
            id SERIAL PRIMARY KEY,
            signal_id INT REFERENCES ualgo_signal(id) ON DELETE CASCADE,
            agent_name VARCHAR(50) NOT NULL,
            vote VARCHAR(10) NOT NULL,
            confidence FLOAT DEFAULT 0.5,
            reasoning JSONB DEFAULT '{}',
            created_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS ualgo_agent_heartbeat (
            agent_name VARCHAR(50) PRIMARY KEY,
            status VARCHAR(20) DEFAULT 'alive',
            active_tasks INT DEFAULT 0,
            version VARCHAR(20) DEFAULT '1.0.0',
            uptime_seconds INT DEFAULT 0,
            last_heartbeat TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS ualgo_agent_memory (
            id SERIAL PRIMARY KEY,
            agent_name VARCHAR(50) NOT NULL,
            memory_type VARCHAR(30) NOT NULL,
            symbol VARCHAR(20),
            content JSONB DEFAULT '{}',
            importance FLOAT DEFAULT 0.5,
            ttl_hours INT DEFAULT 168,
            created_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS ualgo_position (
            id SERIAL PRIMARY KEY,
            symbol VARCHAR(20) NOT NULL,
            side VARCHAR(10) NOT NULL,
            entry_price FLOAT NOT NULL,
            current_price FLOAT,
            quantity FLOAT NOT NULL DEFAULT 0,
            leverage INT DEFAULT 1,
            unrealized_pnl FLOAT DEFAULT 0,
            unrealized_pnl_pct FLOAT DEFAULT 0,
            stop_loss FLOAT,
            take_profit FLOAT,
            strategy_id VARCHAR(50) DEFAULT 'default',
            signal_id INT REFERENCES ualgo_signal(id) ON DELETE SET NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'open',
            opened_at TIMESTAMPTZ DEFAULT NOW(),
            closed_at TIMESTAMPTZ
        );

        CREATE TABLE IF NOT EXISTS ualgo_portfolio_snapshot (
            id SERIAL PRIMARY KEY,
            snapshot_date DATE NOT NULL DEFAULT CURRENT_DATE,
            total_value FLOAT NOT NULL DEFAULT 10000,
            total_pnl FLOAT DEFAULT 0,
            total_pnl_pct FLOAT DEFAULT 0,
            win_rate FLOAT,
            sharpe_ratio FLOAT,
            max_drawdown FLOAT DEFAULT 0,
            open_positions INT DEFAULT 0,
            created_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS daily_analysis (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            symbol VARCHAR(20) NOT NULL,
            timeframe VARCHAR(10) NOT NULL DEFAULT '4h',
            analysis_date DATE NOT NULL,
            smc_bias VARCHAR(20),
            order_blocks JSONB DEFAULT '[]',
            breaker_blocks JSONB DEFAULT '[]',
            fair_value_gaps JSONB DEFAULT '[]',
            liquidity_pools JSONB DEFAULT '[]',
            elliott_wave_count JSONB DEFAULT '{}',
            elliott_trend VARCHAR(30),
            entry_zones JSONB DEFAULT '[]',
            risk_level VARCHAR(20) DEFAULT 'medium',
            summary_json JSONB DEFAULT '{}',
            ai_commentary TEXT,
            required_plan VARCHAR(20) DEFAULT 'premium',
            is_published BOOLEAN DEFAULT false,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            UNIQUE (symbol, timeframe, analysis_date)
        );

        -- Add source_agent column if missing (migration for existing DBs)
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'ualgo_signal' AND column_name = 'source_agent'
            ) THEN
                ALTER TABLE ualgo_signal ADD COLUMN source_agent VARCHAR(50) NOT NULL DEFAULT 'orchestrator';
            END IF;
        END $$;

        -- Add open_positions column if missing (migration for existing DBs)
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'ualgo_portfolio_snapshot' AND column_name = 'open_positions'
            ) THEN
                ALTER TABLE ualgo_portfolio_snapshot ADD COLUMN open_positions INT DEFAULT 0;
            END IF;
        END $$;

        -- Add timeframe column to bot_trade if missing
        DO $$ BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'bot_trade' AND column_name = 'timeframe'
            ) THEN
                ALTER TABLE bot_trade ADD COLUMN timeframe VARCHAR(10) DEFAULT '1h';
            END IF;
        END $$;

        -- Kill switch state — persists across restarts
        CREATE TABLE IF NOT EXISTS ualgo_kill_switch_state (
            id SERIAL PRIMARY KEY,
            active BOOLEAN NOT NULL DEFAULT false,
            activated_at TIMESTAMPTZ,
            deactivated_at TIMESTAMPTZ,
            reason TEXT,
            activated_by TEXT DEFAULT 'system',
            created_at TIMESTAMPTZ DEFAULT NOW()
        );

        -- Trade history for completed trades
        CREATE TABLE IF NOT EXISTS ualgo_trade_history (
            id BIGSERIAL PRIMARY KEY,
            user_id UUID,
            symbol TEXT NOT NULL,
            side TEXT NOT NULL CHECK (side IN ('LONG', 'SHORT')),
            entry_price NUMERIC(20,8) NOT NULL,
            exit_price NUMERIC(20,8) NOT NULL,
            quantity NUMERIC(20,8) NOT NULL,
            realized_pnl NUMERIC(20,8) NOT NULL,
            realized_pnl_pct NUMERIC(10,4),
            fees NUMERIC(20,8) DEFAULT 0,
            strategy_id TEXT DEFAULT 'default',
            entry_time TIMESTAMPTZ NOT NULL,
            exit_time TIMESTAMPTZ NOT NULL,
            duration_seconds INTEGER,
            signal_id BIGINT,
            created_at TIMESTAMPTZ DEFAULT NOW()
        );

        -- Agent consensus weights — dynamic retuning
        CREATE TABLE IF NOT EXISTS ualgo_agent_weights (
            agent_name VARCHAR(50) PRIMARY KEY,
            weight FLOAT NOT NULL DEFAULT 0.25,
            updated_at TIMESTAMPTZ DEFAULT NOW()
        );

        -- Bot trade state — persists across deploys
        CREATE TABLE IF NOT EXISTS bot_trade (
            id SERIAL PRIMARY KEY,
            trade_id VARCHAR(100) UNIQUE NOT NULL,
            symbol VARCHAR(20) NOT NULL,
            direction VARCHAR(10) NOT NULL,
            setup_type VARCHAR(50),
            entry_price FLOAT,
            stop_loss FLOAT,
            take_profit_1 FLOAT,
            take_profit_2 FLOAT DEFAULT 0,
            take_profit_3 FLOAT DEFAULT 0,
            quantity FLOAT DEFAULT 0,
            position_size_usdt FLOAT DEFAULT 0,
            confidence FLOAT DEFAULT 0,
            score FLOAT DEFAULT 0,
            status VARCHAR(20) DEFAULT 'open',
            reasoning JSONB DEFAULT '[]',
            entries JSONB DEFAULT '[]',
            sl_order_id BIGINT DEFAULT 0,
            tp1_order_id BIGINT DEFAULT 0,
            position_side VARCHAR(10) DEFAULT '',
            timeframe VARCHAR(10) DEFAULT '1h',
            pnl_usdt FLOAT DEFAULT 0,
            pnl_pct FLOAT DEFAULT 0,
            exit_price FLOAT DEFAULT 0,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            closed_at TIMESTAMPTZ
        );

        -- Order tracking for Trade Execution Pipeline
        CREATE TABLE IF NOT EXISTS ualgo_order (
            id            BIGSERIAL PRIMARY KEY,
            trade_id      VARCHAR(100) NOT NULL,
            signal_id     BIGINT,
            symbol        VARCHAR(20) NOT NULL,
            side          VARCHAR(10) NOT NULL,
            order_type    VARCHAR(30) NOT NULL,
            purpose       VARCHAR(20) NOT NULL,
            quantity      NUMERIC(20,8) NOT NULL,
            price         NUMERIC(20,8),
            trigger_price NUMERIC(20,8),
            exchange_order_id BIGINT,
            status        VARCHAR(20) NOT NULL DEFAULT 'pending',
            error_message TEXT,
            created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            filled_at     TIMESTAMPTZ
        );

        CREATE INDEX IF NOT EXISTS idx_ualgo_order_trade_id ON ualgo_order(trade_id);
        CREATE INDEX IF NOT EXISTS idx_ualgo_order_status ON ualgo_order(status);
        CREATE INDEX IF NOT EXISTS idx_ualgo_order_symbol ON ualgo_order(symbol);

        -- Order seal — one immutable seal per trade position
        CREATE TABLE IF NOT EXISTS order_seal (
            id            BIGSERIAL PRIMARY KEY,
            trade_id      VARCHAR(100) UNIQUE NOT NULL,
            symbol        VARCHAR(20) NOT NULL,
            position_side VARCHAR(10) NOT NULL DEFAULT 'BOTH',
            sealed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            sealed_by     VARCHAR(50) NOT NULL DEFAULT 'consensus',
            entry_price   NUMERIC(20,8) NOT NULL,
            stop_loss     NUMERIC(20,8) NOT NULL,
            take_profit_1 NUMERIC(20,8) NOT NULL,
            take_profit_2 NUMERIC(20,8) NOT NULL DEFAULT 0,
            sl_order_id   VARCHAR(50),
            tp1_order_id  VARCHAR(50),
            tp2_order_id  VARCHAR(50),
            sl_quantity   NUMERIC(20,8) NOT NULL DEFAULT 0,
            tp1_quantity  NUMERIC(20,8) NOT NULL DEFAULT 0,
            tp2_quantity  NUMERIC(20,8) NOT NULL DEFAULT 0,
            tp1_filled    BOOLEAN NOT NULL DEFAULT FALSE,
            tp2_filled    BOOLEAN NOT NULL DEFAULT FALSE,
            is_active     BOOLEAN NOT NULL DEFAULT TRUE
        );

        CREATE INDEX IF NOT EXISTS idx_order_seal_symbol_side
            ON order_seal(symbol, position_side) WHERE is_active = TRUE;
        CREATE INDEX IF NOT EXISTS idx_order_seal_trade_id ON order_seal(trade_id);

        -- Reconciliation audit log
        CREATE TABLE IF NOT EXISTS reconciliation_log (
            id         BIGSERIAL PRIMARY KEY,
            seal_id    BIGINT NOT NULL REFERENCES order_seal(id),
            action     VARCHAR(100) NOT NULL,
            details    JSONB NOT NULL DEFAULT '{}',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_reconciliation_log_seal_id
            ON reconciliation_log(seal_id);
        """
        async with self.pool.acquire() as conn:
            await conn.execute(ddl)
        logger.info("Database tables ensured (with source_agent column)")

    async def disconnect(self) -> None:
        self._shutting_down = True
        if self.pool:
            await self.pool.close()
            self.pool = None

    async def fetch(self, query: str, *args) -> list:
        return await self._with_retry("fetch", self._mem_fetch, query, *args)

    async def fetchrow(self, query: str, *args) -> dict | None:
        if self._should_use_memory:
            rows = await self._mem_fetch(query, *args)
            return rows[0] if rows else None
        return await self._with_retry("fetchrow", self._async_none, query, *args)

    @staticmethod
    async def _async_none(query: str, *args) -> None:
        return None

    async def fetchval(self, query: str, *args) -> object:
        return await self._with_retry("fetchval", self._mem_fetchval, query, *args)

    async def execute(self, query: str, *args) -> str:
        return await self._with_retry("execute", self._mem_execute, query, *args)

    async def _with_retry(self, method_name: str, mem_fallback, query: str, *args):
        """Execute a pool query with single retry on connection failure."""
        if self._shutting_down:
            logger.debug("DB query skipped — shutting down")
            return None
        if self._should_use_memory:
            return await mem_fallback(query, *args)
        try:
            async with self.pool.acquire() as conn:
                return await getattr(conn, method_name)(query, *args)
        except Exception as e:
            if not self._dsn or asyncpg is None:
                logger.critical(
                    "Database connection lost, falling back to in-memory storage. DATA LOSS RISK!"
                )
                self._in_memory = True
                return await mem_fallback(query, *args)
            err_name = type(e).__name__
            if "Connection" not in err_name and "OS" not in err_name and "Interface" not in err_name:
                raise  # not a connection error — re-raise
            logger.warning("DB connection lost (%s), attempting reconnect...", e)
            if self._shutting_down:
                return None
            try:
                if self.pool:
                    await self.pool.close()
                self.pool = await asyncpg.create_pool(self._dsn, min_size=2, max_size=10)
                async with self.pool.acquire() as conn:
                    return await getattr(conn, method_name)(query, *args)
            except Exception as e2:
                logger.critical(
                    "Database reconnect failed, falling back to in-memory storage. DATA LOSS RISK! Error: %s", e2
                )
                self._in_memory = True
                return await mem_fallback(query, *args)

    # -- Kill switch persistence --

    async def get_kill_switch_state(self) -> bool:
        """Returns True if kill switch is active, False otherwise."""
        if self._should_use_memory:
            return False
        row = await self.fetchrow(
            "SELECT active FROM ualgo_kill_switch_state ORDER BY id DESC LIMIT 1"
        )
        return bool(row["active"]) if row else False

    async def set_kill_switch_state(self, active: bool, reason: str, operator: str = "system") -> None:
        """Insert a new kill switch state record (audit trail)."""
        if self._should_use_memory:
            return
        await self.execute(
            """INSERT INTO ualgo_kill_switch_state
               (active, activated_at, deactivated_at, reason, activated_by)
               VALUES ($1,
                       CASE WHEN $1 THEN NOW() ELSE NULL END,
                       CASE WHEN NOT $1 THEN NOW() ELSE NULL END,
                       $2, $3)""",
            active, reason, operator
        )

    # -- Trade history --

    async def insert_trade_history(self, trade: dict) -> None:
        """Insert a completed trade into history."""
        if self._should_use_memory:
            return
        await self.execute(
            """INSERT INTO ualgo_trade_history
               (user_id, symbol, side, entry_price, exit_price, quantity,
                realized_pnl, realized_pnl_pct, fees, strategy_id,
                entry_time, exit_time, duration_seconds, signal_id,
                exit_reason, entry_rsi, entry_ew_wave, entry_smc_zone,
                entry_market_regime, entry_funding_rate, entry_volume_ratio,
                entry_atr_pct, exit_rsi, exit_price_vs_entry_atr)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,
                       $15,$16,$17,$18,$19,$20,$21,$22,$23,$24)""",
            trade.get("user_id"), trade["symbol"], trade["side"],
            trade["entry_price"], trade["exit_price"], trade["quantity"],
            trade["realized_pnl"], trade.get("realized_pnl_pct"),
            trade.get("fees", 0), trade.get("strategy_id", "default"),
            trade["entry_time"], trade["exit_time"],
            trade.get("duration_seconds"), trade.get("signal_id"),
            trade.get("exit_reason"), trade.get("entry_rsi"),
            trade.get("entry_ew_wave"), trade.get("entry_smc_zone"),
            trade.get("entry_market_regime"), trade.get("entry_funding_rate"),
            trade.get("entry_volume_ratio"), trade.get("entry_atr_pct"),
            trade.get("exit_rsi"), trade.get("exit_price_vs_entry_atr"),
        )

    async def get_trade_history(self, user_id=None, page: int = 1, size: int = 20) -> list:
        """Get paginated trade history."""
        if self._should_use_memory:
            return []
        offset = (page - 1) * size
        if user_id:
            return await self.fetch(
                "SELECT * FROM ualgo_trade_history WHERE user_id = $1 ORDER BY exit_time DESC LIMIT $2 OFFSET $3",
                user_id, size, offset
            )
        return await self.fetch(
            "SELECT * FROM ualgo_trade_history ORDER BY exit_time DESC LIMIT $1 OFFSET $2",
            size, offset
        )

    async def get_daily_pnl(self, days: int = 30, strategy_id: str = "default") -> list:
        """Get daily PnL from portfolio snapshots."""
        if self._should_use_memory:
            return []
        return await self.fetch(
            """SELECT snapshot_date, daily_pnl, total_pnl, total_pnl_pct
               FROM ualgo_portfolio_snapshot
               WHERE snapshot_date >= CURRENT_DATE - $1::int
               ORDER BY snapshot_date ASC""",
            days
        )

    # -- Order tracking --

    async def insert_order(
        self, trade_id: str, signal_id: int | None, symbol: str,
        side: str, order_type: str, purpose: str, quantity: float,
        price: float | None = None, trigger_price: float | None = None,
    ) -> int:
        """Insert a new order record and return its ID."""
        return await self.fetchval(
            """INSERT INTO ualgo_order
               (trade_id, signal_id, symbol, side, order_type, purpose,
                quantity, price, trigger_price)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
               RETURNING id""",
            trade_id, signal_id, symbol, side, order_type, purpose,
            quantity, price, trigger_price,
        )

    async def update_order_status(
        self, order_id: int, status: str,
        exchange_order_id: int | None = None,
        error_message: str | None = None,
    ) -> None:
        """Update order status after placement or fill."""
        if status == "filled":
            await self.execute(
                """UPDATE ualgo_order
                   SET status = $2, exchange_order_id = COALESCE($3, exchange_order_id),
                       error_message = $4, updated_at = NOW(), filled_at = NOW()
                   WHERE id = $1""",
                order_id, status, exchange_order_id, error_message,
            )
        else:
            await self.execute(
                """UPDATE ualgo_order
                   SET status = $2, exchange_order_id = COALESCE($3, exchange_order_id),
                       error_message = $4, updated_at = NOW()
                   WHERE id = $1""",
                order_id, status, exchange_order_id, error_message,
            )

    async def get_orders_for_trade(self, trade_id: str) -> list:
        """Get all orders for a given trade."""
        return await self.fetch(
            """SELECT * FROM ualgo_order
               WHERE trade_id = $1 ORDER BY created_at""",
            trade_id,
        )

    # -- Order seal --

    def _row_to_seal(self, row) -> "OrderSeal":
        """Convert a DB row to an OrderSeal model."""
        from src.models.signal import OrderSeal
        return OrderSeal(
            id=row["id"],
            trade_id=row["trade_id"],
            symbol=row["symbol"],
            position_side=row["position_side"],
            sealed_at=row["sealed_at"],
            sealed_by=row["sealed_by"],
            entry_price=float(row["entry_price"]),
            stop_loss=float(row["stop_loss"]),
            take_profit_1=float(row["take_profit_1"]),
            take_profit_2=float(row["take_profit_2"]),
            sl_order_id=row["sl_order_id"],
            tp1_order_id=row["tp1_order_id"],
            tp2_order_id=row["tp2_order_id"],
            sl_quantity=float(row["sl_quantity"]),
            tp1_quantity=float(row["tp1_quantity"]),
            tp2_quantity=float(row["tp2_quantity"]),
            tp1_filled=row["tp1_filled"],
            tp2_filled=row["tp2_filled"],
            is_active=row["is_active"],
        )

    async def get_active_seal_by_symbol_side(self, symbol: str, position_side: str):
        """Return the active seal for a symbol/side pair, or None."""
        if self._should_use_memory:
            # In-memory: check _mem_seals dict
            key = f"{symbol}_{position_side}"
            return self._mem_seals.get(key)
        row = await self.fetchrow(
            "SELECT * FROM order_seal WHERE symbol=$1 AND position_side=$2 AND is_active=TRUE",
            symbol, position_side,
        )
        return self._row_to_seal(row) if row else None

    async def get_seal_by_trade(self, trade_id: str):
        """Return the seal for a given trade_id, or None."""
        if self._should_use_memory:
            # In-memory: search _mem_seals by trade_id
            for seal in self._mem_seals.values():
                if seal.trade_id == trade_id:
                    return seal
            return None
        row = await self.fetchrow(
            "SELECT * FROM order_seal WHERE trade_id=$1", trade_id,
        )
        return self._row_to_seal(row) if row else None

    async def get_active_seals(self) -> list:
        """Return all currently active seals."""
        if self._should_use_memory:
            return []
        rows = await self.fetch("SELECT * FROM order_seal WHERE is_active=TRUE")
        return [self._row_to_seal(r) for r in rows]

    async def get_active_seals_by_symbol(self, symbol: str):
        """Returns all active seals for a symbol (supports hedge mode dual-seal)."""
        if self._should_use_memory:
            return []
        rows = await self.fetch(
            "SELECT * FROM order_seal WHERE symbol=$1 AND is_active=TRUE",
            symbol
        )
        return [self._row_to_seal(r) for r in rows]

    async def insert_seal(self, seal):
        """Persist a new OrderSeal to the database, returning the seal with its generated id."""
        if self._should_use_memory:
            # In-memory: store in _mem_seals dict
            key = f"{seal.symbol}_{seal.position_side}"
            self._mem_seals[key] = seal
            return seal
        row = await self.fetchrow(
            """INSERT INTO order_seal
               (trade_id, symbol, position_side, sealed_by,
                entry_price, stop_loss, take_profit_1, take_profit_2,
                sl_order_id, tp1_order_id, tp2_order_id,
                sl_quantity, tp1_quantity, tp2_quantity)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
               RETURNING id""",
            seal.trade_id, seal.symbol, seal.position_side, seal.sealed_by,
            seal.entry_price, seal.stop_loss, seal.take_profit_1, seal.take_profit_2,
            seal.sl_order_id, seal.tp1_order_id, seal.tp2_order_id,
            seal.sl_quantity, seal.tp1_quantity, seal.tp2_quantity,
        )
        if row:
            seal.id = row["id"]
        return seal

    async def update_seal(self, seal) -> None:
        """Update mutable fields on an existing seal (order IDs, fill flags, active state)."""
        if self._should_use_memory:
            return
        await self.execute(
            """UPDATE order_seal SET
               sl_order_id=$2, tp1_order_id=$3, tp2_order_id=$4,
               sl_quantity=$5, tp1_quantity=$6, tp2_quantity=$7,
               tp1_filled=$8, tp2_filled=$9, is_active=$10
            WHERE id=$1""",
            seal.id, seal.sl_order_id, seal.tp1_order_id, seal.tp2_order_id,
            seal.sl_quantity, seal.tp1_quantity, seal.tp2_quantity,
            seal.tp1_filled, seal.tp2_filled, seal.is_active,
        )

    async def deactivate_seal(self, trade_id: str) -> None:
        """Mark a seal as inactive when its trade closes."""
        if self._should_use_memory:
            # In-memory: remove seal by trade_id
            to_remove = [k for k, s in self._mem_seals.items() if s.trade_id == trade_id]
            for k in to_remove:
                del self._mem_seals[k]
            return
        await self.execute(
            "UPDATE order_seal SET is_active=FALSE WHERE trade_id=$1", trade_id,
        )

    async def log_reconciliation(self, seal_id: int, action: str, details: dict) -> None:
        """Append a reconciliation audit entry."""
        if self._should_use_memory:
            return
        import json
        await self.execute(
            """INSERT INTO reconciliation_log (seal_id, action, details)
               VALUES ($1, $2, $3::jsonb)""",
            seal_id, action, json.dumps(details),
        )

    # -- In-memory SQL-like handlers --

    async def _mem_fetch(self, query: str, *args) -> list:
        q = query.lower()
        if "ualgo_signal" in q and "select" in q:
            # Parse limit, symbol, status from args based on query placeholders
            limit = 20
            symbol = None
            status = None
            for i, arg in enumerate(args):
                if isinstance(arg, int):
                    limit = arg
                elif isinstance(arg, str):
                    if arg in ("pending", "approved", "rejected", "executed"):
                        status = arg
                    else:
                        symbol = arg
            rows = await _mem_store.get_recent_signals(limit, symbol, status)
            return [_InMemoryRow(r) for r in rows]
        if "ualgo_agent_heartbeat" in q:
            if "where" in q and args:
                hb = await _mem_store.get_heartbeat(args[0])
                return [_InMemoryRow(hb)] if hb else []
            return [_InMemoryRow(h) for h in await _mem_store.get_heartbeats()]
        if "ualgo_agent_memory" in q and "select" in q:
            agent_name = args[0] if args else ""
            memory_type = None
            symbol = None
            limit = 10
            for arg in args[1:]:
                if isinstance(arg, int):
                    limit = arg
                elif isinstance(arg, str):
                    if memory_type is None and "memory_type" in q:
                        memory_type = arg
                    else:
                        symbol = arg
            rows = await _mem_store.get_memories(agent_name, memory_type, symbol, limit)
            return [_InMemoryRow(r) for r in rows]
        return []

    async def _mem_fetchval(self, query: str, *args):
        q = query.lower()
        if "insert" in q and "ualgo_signal" in q and "returning id" in q:
            # INSERT INTO ualgo_signal (...) VALUES ($1..$12) RETURNING id
            fields = ["symbol", "direction", "confidence", "source_agent", "reasoning",
                       "status", "strategy_id", "timeframe", "entry_price", "stop_loss",
                       "take_profit", "risk_reward"]
            kwargs = {}
            for i, field in enumerate(fields):
                if i < len(args):
                    kwargs[field] = args[i]
            return await _mem_store.insert_signal(**kwargs)
        if "insert" in q and "ualgo_agent_memory" in q and "returning id" in q:
            fields = ["agent_name", "memory_type", "symbol", "content", "importance", "ttl_hours"]
            kwargs = {}
            for i, field in enumerate(fields):
                if i < len(args):
                    kwargs[field] = args[i]
            return await _mem_store.insert_memory(**kwargs)
        if "count" in q:
            return 0
        return None

    async def _mem_execute(self, query: str, *args) -> str:
        q = query.lower()
        if "update" in q and "ualgo_signal" in q and "status" in q:
            if len(args) >= 2:
                await _mem_store.update_signal_status(args[1], args[0])
        elif "insert" in q and "ualgo_consensus_vote" in q:
            fields = ["signal_id", "agent_name", "vote", "confidence", "reasoning"]
            kwargs = {}
            for i, field in enumerate(fields):
                if i < len(args):
                    kwargs[field] = args[i]
            await _mem_store.insert_vote(**kwargs)
        elif "insert" in q and "ualgo_agent_heartbeat" in q:
            if args:
                extra: dict = {"status": "alive"}
                if len(args) > 1:
                    extra["active_tasks"] = args[1]
                if len(args) > 2:
                    extra["version"] = args[2]
                if len(args) > 3:
                    extra["uptime_seconds"] = args[3]
                await _mem_store.upsert_heartbeat(args[0], **extra)
        return "OK"


db_pool = DatabasePool()
