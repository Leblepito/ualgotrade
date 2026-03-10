"""Async database layer with in-memory fallback when PostgreSQL is unavailable."""

import logging
from datetime import datetime, timezone
from threading import Lock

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
        self._lock = Lock()

    def insert_signal(self, **kwargs) -> int:
        with self._lock:
            sig_id = self._next_id
            self._next_id += 1
            row = {
                "id": sig_id,
                "created_at": datetime.now(timezone.utc),
                **kwargs,
            }
            self._signals.append(row)
            return sig_id

    def update_signal_status(self, signal_id: int, status: str):
        with self._lock:
            for sig in self._signals:
                if sig["id"] == signal_id:
                    sig["status"] = status
                    break

    def get_recent_signals(self, limit: int = 20, symbol: str | None = None, status: str | None = None) -> list[dict]:
        with self._lock:
            results = list(self._signals)
        if symbol:
            results = [s for s in results if s.get("symbol") == symbol]
        if status:
            results = [s for s in results if s.get("status") == status]
        results.sort(key=lambda s: s.get("created_at", datetime.min.replace(tzinfo=timezone.utc)), reverse=True)
        return results[:limit]

    def insert_vote(self, **kwargs):
        with self._lock:
            self._votes.append({
                "created_at": datetime.now(timezone.utc),
                **kwargs,
            })

    def upsert_heartbeat(self, agent_name: str, **kwargs):
        with self._lock:
            self._heartbeats[agent_name] = {
                "agent_name": agent_name,
                "last_heartbeat": datetime.now(timezone.utc),
                **kwargs,
            }

    def get_heartbeats(self) -> list[dict]:
        with self._lock:
            return list(self._heartbeats.values())

    def get_heartbeat(self, agent_name: str) -> dict | None:
        with self._lock:
            return self._heartbeats.get(agent_name)

    def insert_memory(self, **kwargs) -> int:
        with self._lock:
            mem_id = self._next_mem_id
            self._next_mem_id += 1
            row = {
                "id": mem_id,
                "created_at": datetime.now(timezone.utc),
                **kwargs,
            }
            self._memories.append(row)
            return mem_id

    def get_memories(self, agent_name: str, memory_type: str | None = None,
                     symbol: str | None = None, limit: int = 10) -> list[dict]:
        with self._lock:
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

    async def connect(self, dsn: str, min_size: int = 2, max_size: int = 10):
        if not dsn or asyncpg is None:
            logger.warning("No database URL or asyncpg not installed — using in-memory store")
            self._in_memory = True
            return
        try:
            self.pool = await asyncpg.create_pool(dsn, min_size=min_size, max_size=max_size)
            logger.info("Database pool connected")
            await self._ensure_tables()
        except Exception as e:
            logger.warning("Database connection failed, falling back to in-memory store: %s", e)
            self._in_memory = True

    async def _ensure_tables(self):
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
            pnl_usdt FLOAT DEFAULT 0,
            pnl_pct FLOAT DEFAULT 0,
            exit_price FLOAT DEFAULT 0,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            closed_at TIMESTAMPTZ
        );
        """
        async with self.pool.acquire() as conn:
            await conn.execute(ddl)
        logger.info("Database tables ensured (with source_agent column)")

    async def disconnect(self):
        if self.pool:
            await self.pool.close()
            self.pool = None

    async def fetch(self, query: str, *args) -> list:
        if self._should_use_memory:
            return self._mem_fetch(query, *args)
        async with self.pool.acquire() as conn:
            return await conn.fetch(query, *args)

    async def fetchrow(self, query: str, *args):
        if self._should_use_memory:
            rows = self._mem_fetch(query, *args)
            return rows[0] if rows else None
        async with self.pool.acquire() as conn:
            return await conn.fetchrow(query, *args)

    async def fetchval(self, query: str, *args):
        if self._should_use_memory:
            return self._mem_fetchval(query, *args)
        async with self.pool.acquire() as conn:
            return await conn.fetchval(query, *args)

    async def execute(self, query: str, *args) -> str:
        if self._should_use_memory:
            return self._mem_execute(query, *args)
        async with self.pool.acquire() as conn:
            return await conn.execute(query, *args)

    # -- In-memory SQL-like handlers --

    def _mem_fetch(self, query: str, *args) -> list:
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
            rows = _mem_store.get_recent_signals(limit, symbol, status)
            return [_InMemoryRow(r) for r in rows]
        if "ualgo_agent_heartbeat" in q:
            if "where" in q and args:
                hb = _mem_store.get_heartbeat(args[0])
                return [_InMemoryRow(hb)] if hb else []
            return [_InMemoryRow(h) for h in _mem_store.get_heartbeats()]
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
            rows = _mem_store.get_memories(agent_name, memory_type, symbol, limit)
            return [_InMemoryRow(r) for r in rows]
        return []

    def _mem_fetchval(self, query: str, *args):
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
            return _mem_store.insert_signal(**kwargs)
        if "insert" in q and "ualgo_agent_memory" in q and "returning id" in q:
            fields = ["agent_name", "memory_type", "symbol", "content", "importance", "ttl_hours"]
            kwargs = {}
            for i, field in enumerate(fields):
                if i < len(args):
                    kwargs[field] = args[i]
            return _mem_store.insert_memory(**kwargs)
        if "count" in q:
            return 0
        return None

    def _mem_execute(self, query: str, *args) -> str:
        q = query.lower()
        if "update" in q and "ualgo_signal" in q and "status" in q:
            if len(args) >= 2:
                _mem_store.update_signal_status(args[1], args[0])
        elif "insert" in q and "ualgo_consensus_vote" in q:
            fields = ["signal_id", "agent_name", "vote", "confidence", "reasoning"]
            kwargs = {}
            for i, field in enumerate(fields):
                if i < len(args):
                    kwargs[field] = args[i]
            _mem_store.insert_vote(**kwargs)
        elif "insert" in q and "ualgo_agent_heartbeat" in q:
            if args:
                extra: dict = {"status": "alive"}
                if len(args) > 1:
                    extra["active_tasks"] = args[1]
                if len(args) > 2:
                    extra["version"] = args[2]
                if len(args) > 3:
                    extra["uptime_seconds"] = args[3]
                _mem_store.upsert_heartbeat(args[0], **extra)
        return "OK"


db_pool = DatabasePool()
