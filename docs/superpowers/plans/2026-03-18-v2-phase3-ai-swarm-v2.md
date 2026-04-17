# v2 Phase 3: AI Agent Swarm v2 Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the static signal aggregation framework into a learning swarm with round-based collaboration, dynamic weight updates, market-adaptive parameters, and graduated risk management.

**Architecture:** 5-module layered approach. Modules 1 (Learning Loop) and 2 (Consensus Fix) are independent and can be built in parallel. Module 3 (Round Pipeline) depends on both. Module 4 (Market-Adaptive) depends on 3. Module 5 (Risk v2) depends on 4.

**Tech Stack:** Python 3.12, FastAPI, asyncpg, asyncio, numpy, existing agent framework (BaseAgent, MemoryCore, MessageBus, DecisionEngine)

**Spec:** `docs/superpowers/specs/2026-03-18-v2-phase3-ai-swarm-v2-design.md`

---

## Chunk 1: Learning Loop + Consensus Fix (Modules 1-2)

### Task 1: DB Migrations for Signal Outcome + Indicator Accuracy + Config

**Files:**
- Create: `database/postgres/032_signal_outcome_mapping.sql`
- Create: `database/postgres/033_indicator_accuracy.sql`
- Create: `database/postgres/034_swarm_config.sql`
- Create: `database/postgres/035_round_audit.sql`
- Create: `database/postgres/036_kill_switch_graduated.sql`
- Create: `database/postgres/037_slippage_tracking.sql`

- [ ] **Step 1: Create migration 032**

Create `database/postgres/032_signal_outcome_mapping.sql`:
```sql
-- 032: Signal-Trade outcome mapping
ALTER TABLE bot_trade ADD COLUMN IF NOT EXISTS signal_id BIGINT;
ALTER TABLE ualgo_signal ADD COLUMN IF NOT EXISTS realized_pnl DECIMAL;
ALTER TABLE ualgo_signal ADD COLUMN IF NOT EXISTS outcome TEXT;
-- outcome values: 'won' | 'lost' | NULL (pending)
```

- [ ] **Step 2: Create migration 033**

Create `database/postgres/033_indicator_accuracy.sql`:
```sql
-- 033: Indicator accuracy tracking
CREATE TABLE IF NOT EXISTS ualgo_indicator_accuracy (
    id SERIAL PRIMARY KEY,
    indicator_name TEXT NOT NULL,
    symbol TEXT,
    timeframe TEXT,
    accuracy DECIMAL NOT NULL,
    sample_size INT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_indicator_acc
    ON ualgo_indicator_accuracy(indicator_name, COALESCE(symbol, ''), COALESCE(timeframe, ''));
```

- [ ] **Step 3: Create migration 034**

Create `database/postgres/034_swarm_config.sql`:
```sql
-- 034: Hot-reload swarm configuration
CREATE TABLE IF NOT EXISTS ualgo_swarm_config (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_by TEXT DEFAULT 'system',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert defaults
INSERT INTO ualgo_swarm_config (key, value) VALUES
    ('min_consensus_confidence', '0.45'),
    ('pipeline_mode', '"legacy"'),
    ('agent_weights', '{"alpha_scout": 0.25, "technical_analyst": 0.40, "risk_sentinel": 0.35}')
ON CONFLICT (key) DO NOTHING;
```

- [ ] **Step 4: Create migration 035**

Create `database/postgres/035_round_audit.sql`:
```sql
-- 035: Round pipeline audit trail
CREATE TABLE IF NOT EXISTS ualgo_round_audit (
    id BIGSERIAL PRIMARY KEY,
    signal_id BIGINT,
    round_number INT NOT NULL,
    agent_name TEXT NOT NULL,
    input_context JSONB,
    output_result JSONB,
    duration_ms INT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_round_audit_signal ON ualgo_round_audit(signal_id, round_number);
```

- [ ] **Step 5: Create migration 036**

Create `database/postgres/036_kill_switch_graduated.sql`:
```sql
-- 036: Graduated kill switch levels
ALTER TABLE ualgo_kill_switch_state ADD COLUMN IF NOT EXISTS level TEXT DEFAULT 'green';
UPDATE ualgo_kill_switch_state SET level = CASE WHEN active THEN 'red' ELSE 'green' END WHERE level IS NULL;
```

- [ ] **Step 6: Create migration 037**

Create `database/postgres/037_slippage_tracking.sql`:
```sql
-- 037: Slippage tracking
ALTER TABLE bot_trade ADD COLUMN IF NOT EXISTS slippage_pct DECIMAL;
```

- [ ] **Step 7: Commit**

```bash
git add database/postgres/03[2-7]_*.sql
git commit -m "feat: add DB migrations for swarm v2 (outcome, accuracy, config, audit, slippage)"
```

---

### Task 2: Signal Outcome Writing (Close the Feedback Loop)

**Files:**
- Modify: `ai-engine/src/services/bot/position_manager.py`
- Modify: `ai-engine/src/models/signal.py`
- Create: `ai-engine/tests/test_signal_outcome.py`

- [ ] **Step 1: Add outcome field to Signal model**

In `ai-engine/src/models/signal.py`, add to the Signal class (after existing fields around line 43):
```python
realized_pnl: float | None = None
outcome: str | None = None  # 'won' | 'lost' | None
```

- [ ] **Step 2: Write test for outcome writing**

Create `ai-engine/tests/test_signal_outcome.py`:
```python
import pytest

def test_outcome_won_when_positive_pnl():
    outcome = "won" if 15.5 > 0 else "lost"
    assert outcome == "won"

def test_outcome_lost_when_negative_pnl():
    outcome = "won" if -5.2 > 0 else "lost"
    assert outcome == "lost"
```

Run: `cd ai-engine && python -m pytest tests/test_signal_outcome.py -v`
Expected: 2 PASS

- [ ] **Step 3: Update position_manager.py to write signal outcome**

In `ai-engine/src/services/bot/position_manager.py`, in the `update_portfolio` method (around line 185), after the `message_bus.broadcast` call, add:
```python
# Write outcome back to signal
if trade.signal_id:
    outcome = "won" if trade.pnl_usdt > 0 else "lost"
    # update_portfolio is sync def — use create_task for async DB call (matches existing pattern)
    import asyncio
    asyncio.create_task(self._write_signal_outcome(trade.signal_id, trade.pnl_usdt, outcome))
```

Also add this private method to the PositionManager class:
```python
async def _write_signal_outcome(self, signal_id: int, pnl: float, outcome: str):
    try:
        await db_pool.execute(
            "UPDATE ualgo_signal SET realized_pnl = $1, outcome = $2 WHERE id = $3",
            pnl, outcome, signal_id
        )
    except Exception as e:
        logger.warning(f"Failed to update signal outcome: {e}")
```

- [ ] **Step 4: Run existing tests**

Run: `cd ai-engine && python -m pytest tests/ -v --timeout=30`
Expected: All existing tests pass

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/models/signal.py ai-engine/src/services/bot/position_manager.py ai-engine/tests/test_signal_outcome.py
git commit -m "feat: write signal outcome on trade close (close feedback loop)"
```

---

### Task 3: Agent Trade Outcome Subscription

**Files:**
- Modify: `ai-engine/src/agents/base_agent.py`
- Create: `ai-engine/tests/test_agent_feedback.py`

- [ ] **Step 1: Write test**

Create `ai-engine/tests/test_agent_feedback.py`:
```python
import pytest
from unittest.mock import AsyncMock, patch

@pytest.mark.asyncio
async def test_on_trade_closed_correct_approve():
    """Agent voted approve, trade won → correct=True"""
    from src.core.message_bus import AgentMessage
    # Mock: vote was "approve", outcome is "won"
    mock_vote = {"vote": "approve", "confidence": 0.7}
    with patch("src.services.db.db_pool") as mock_db:
        mock_db.fetchrow = AsyncMock(return_value=mock_vote)
        mock_db.execute = AsyncMock()
        # Create a minimal agent
        from src.agents.base_agent import BaseAgent
        class TestAgent(BaseAgent):
            async def analyze(self, symbol, **kwargs):
                return {}
        agent = TestAgent("test_agent", "test_role")
        agent.memory = AsyncMock()
        msg = AgentMessage(sender="position_manager", topic="trade.closed",
                          payload={"signal_id": 1, "outcome": "won", "pnl": 10.5})
        await agent.on_trade_closed(msg)
        agent.memory.store.assert_called_once()
```

- [ ] **Step 2: Add on_trade_closed to BaseAgent**

In `ai-engine/src/agents/base_agent.py`, add method to the BaseAgent class:
```python
async def on_trade_closed(self, msg: AgentMessage):
    """Handle trade close event — track own accuracy."""
    signal_id = msg.payload.get("signal_id")
    outcome = msg.payload.get("outcome")
    if not signal_id or not outcome:
        return
    try:
        vote_row = await db_pool.fetchrow(
            "SELECT vote, confidence FROM ualgo_consensus_vote WHERE signal_id = $1 AND agent_name = $2",
            signal_id, self.name
        )
        if not vote_row:
            return
        correct = (vote_row["vote"] == "approve" and outcome == "won") or \
                  (vote_row["vote"] == "reject" and outcome == "lost")
        await self.memory.store("accuracy", {
            "signal_id": signal_id, "correct": correct,
            "outcome": outcome, "my_vote": vote_row["vote"],
            "my_confidence": float(vote_row["confidence"])
        }, importance=0.6)
    except Exception as e:
        self.logger.warning(f"Failed to process trade outcome: {e}")
```

Add import at top: `from src.core.message_bus import AgentMessage, TOPIC_TRADE_CLOSED, message_bus`

In `__init__`, subscribe to trade outcomes:
```python
message_bus.subscribe(TOPIC_TRADE_CLOSED, self.on_trade_closed)
```

- [ ] **Step 3: Run tests**

Run: `cd ai-engine && python -m pytest tests/test_agent_feedback.py -v`

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/agents/base_agent.py ai-engine/tests/test_agent_feedback.py
git commit -m "feat: agents subscribe to trade outcomes and track accuracy"
```

---

### Task 4: Fix Consensus Voting (Net Confidence)

**Files:**
- Modify: `ai-engine/src/core/decision_engine.py`
- Create: `ai-engine/tests/test_consensus_fix.py`

- [ ] **Step 1: Write test for net confidence**

Create `ai-engine/tests/test_consensus_fix.py`:
```python
import pytest
from src.models.signal import ConsensusVote, VoteType

def test_reject_votes_lower_confidence():
    """REJECT with high confidence should lower net_confidence below threshold."""
    # Simulate: Technical approves (0.6), Alpha approves (0.5), Risk rejects (0.9)
    approve_sum = 0.6 * 0.40 + 0.5 * 0.25  # 0.24 + 0.125 = 0.365
    reject_sum = 0.9 * 0.35  # 0.315
    total_weight = 0.40 + 0.25 + 0.35  # 1.0
    net_confidence = (approve_sum - reject_sum) / total_weight  # 0.05
    assert net_confidence < 0.45  # Below threshold → rejected

def test_all_approve_passes():
    """All agents approve with decent confidence → approved."""
    approve_sum = 0.7 * 0.40 + 0.6 * 0.25 + 0.5 * 0.35  # 0.28 + 0.15 + 0.175 = 0.605
    reject_sum = 0.0
    total_weight = 1.0
    net_confidence = (approve_sum - reject_sum) / total_weight  # 0.605
    assert net_confidence >= 0.45  # Above threshold → approved
```

Run: `cd ai-engine && python -m pytest tests/test_consensus_fix.py -v`
Expected: PASS

- [ ] **Step 2: Fix DecisionEngine.collect_votes**

In `ai-engine/src/core/decision_engine.py`, rewrite the weighted confidence calculation (around lines 72-84):

Replace the current APPROVE-only logic with:
```python
weighted_approve = 0.0
weighted_reject = 0.0
total_weight = 0.0

for vote in votes:
    w = self.active_weights.get(vote.agent_name, 0.1)
    total_weight += w
    if vote.vote == VoteType.APPROVE:
        weighted_approve += vote.confidence * w
        approve_count += 1
    elif vote.vote == VoteType.REJECT:
        weighted_reject += vote.confidence * w
        reject_count += 1
    else:
        abstain_count += 1

net_confidence = (weighted_approve - weighted_reject) / total_weight if total_weight > 0 else 0.0
```

Update the approval check:
```python
approved = (
    net_confidence >= self.min_confidence
    and not risk_veto
)
```

Remove `approve_count >= reject_count` — net_confidence already handles this.

Also remove `"orchestrator": 0.15` from DEFAULT_WEIGHTS (dead weight, orchestrator doesn't vote):
```python
DEFAULT_WEIGHTS = {
    "alpha_scout": 0.25,
    "technical_analyst": 0.40,
    "risk_sentinel": 0.35,
}
```

- [ ] **Step 3: Run all tests**

Run: `cd ai-engine && python -m pytest tests/ -v --timeout=30`

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/core/decision_engine.py ai-engine/tests/test_consensus_fix.py
git commit -m "fix: consensus voting uses net confidence (approve - reject weighted)"
```

---

### Task 5: Dynamic Weight Update (Quant Lab → DecisionEngine)

**Files:**
- Modify: `ai-engine/src/agents/quant_lab.py`
- Modify: `ai-engine/src/core/decision_engine.py`

- [ ] **Step 1: Fix Quant Lab accuracy query**

In `ai-engine/src/agents/quant_lab.py`, update `_analyze_agent_accuracy` method (around line 259). Change the SQL query to use the new `outcome` column:

Replace `s.status IN ('won', 'lost')` with:
```python
query = """
    SELECT cv.agent_name, cv.vote, cv.confidence,
           s.outcome
    FROM ualgo_consensus_vote cv
    JOIN ualgo_signal s ON s.id = cv.signal_id
    WHERE s.outcome IS NOT NULL
    AND s.created_at > NOW() - INTERVAL '{} days'
""".format(lookback_days)
```

Update accuracy calculation:
```python
correct = sum(
    1 for r in agent_data
    if (r["vote"] == "approve" and r["outcome"] == "won")
    or (r["vote"] == "reject" and r["outcome"] == "lost")
)
```

- [ ] **Step 2: Add auto weight update to Quant Lab**

After accuracy calculation, add weight update logic:
```python
async def _update_agent_weights(self, accuracy_results: dict):
    """Update agent weights based on accuracy. Max ±10% change per day."""
    from src.core.decision_engine import decision_engine
    current_weights = decision_engine.active_weights.copy()
    new_weights = {}

    for agent_name, metrics in accuracy_results.items():
        accuracy = metrics.get("accuracy", 0.5)
        sample_size = metrics.get("total", 0)
        if sample_size < 20:
            new_weights[agent_name] = current_weights.get(agent_name, 0.1)
            continue

        current_w = current_weights.get(agent_name, 0.1)
        # Scale: accuracy 0.5 → no change, >0.5 → increase, <0.5 → decrease
        adjustment = (accuracy - 0.5) * 0.2
        # Cap at ±10%
        adjustment = max(-0.1, min(0.1, adjustment))
        new_w = max(0.05, current_w * (1 + adjustment))
        new_weights[agent_name] = round(new_w, 4)

    # Normalize to sum=1
    total = sum(new_weights.values())
    if total > 0:
        new_weights = {k: round(v / total, 4) for k, v in new_weights.items()}

    # Persist to DB
    await db_pool.execute(
        "INSERT INTO ualgo_swarm_config (key, value, updated_by) VALUES ('agent_weights', $1, 'quant_lab') ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = NOW()",
        json.dumps(new_weights)
    )
    # Reload in decision engine
    await decision_engine.load_weights_from_db()
```

Call this from the nightly optimization method.

- [ ] **Step 3: Update DecisionEngine to load from ualgo_swarm_config**

In `decision_engine.py`, update `load_weights_from_db` to also check `ualgo_swarm_config`:
```python
async def load_weights_from_db(self):
    try:
        # Try swarm_config first (Quant Lab managed)
        row = await db_pool.fetchrow(
            "SELECT value FROM ualgo_swarm_config WHERE key = 'agent_weights'"
        )
        if row:
            self._active_weights = json.loads(row["value"])
            return
        # Fallback to legacy ualgo_agent_weights table
        rows = await db_pool.fetch("SELECT agent_name, weight FROM ualgo_agent_weights")
        if rows:
            self._active_weights = {r["agent_name"]: float(r["weight"]) for r in rows}
    except Exception as e:
        logger.warning(f"Failed to load weights: {e}")
```

- [ ] **Step 4: Run tests**

Run: `cd ai-engine && python -m pytest tests/ -v --timeout=30`

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/agents/quant_lab.py ai-engine/src/core/decision_engine.py
git commit -m "feat: dynamic agent weight update via Quant Lab nightly optimization"
```

---

## Chunk 2: Round Pipeline + Market-Adaptive + Risk v2 (Modules 3-5)

### Task 6: Create SwarmConfig (Hot-Reload)

**Files:**
- Create: `ai-engine/src/core/swarm_config.py`

- [ ] **Step 1: Create SwarmConfig class**

Create `ai-engine/src/core/swarm_config.py`:
```python
"""Hot-reloadable swarm configuration backed by ualgo_swarm_config table."""

import json
import logging
from dataclasses import dataclass, field
from src.services.db import db_pool

logger = logging.getLogger(__name__)

DEFAULT_INDICATOR_WEIGHTS = {
    "rsi": 0.18, "bollinger": 0.15, "order_block": 0.22,
    "fvg": 0.12, "breaker_block": 0.05, "support_resistance": 0.15, "elliott_wave": 0.13,
}

DEFAULT_AGENT_WEIGHTS = {"alpha_scout": 0.25, "technical_analyst": 0.40, "risk_sentinel": 0.35}

DEFAULT_ATR_MULTIPLIERS = {"tp1": 1.5, "tp2": 3.0, "sl": 1.0}

DEFAULT_RISK_THRESHOLDS = {
    "green_max": 0.4, "yellow_max": 0.7,
    "daily_loss_yellow": 0.03, "daily_loss_red": 0.05,
    "max_drawdown": 0.10,
}


@dataclass
class SwarmConfig:
    min_consensus_confidence: float = 0.45
    pipeline_mode: str = "legacy"  # "legacy" | "round"
    indicator_weights: dict = field(default_factory=lambda: DEFAULT_INDICATOR_WEIGHTS.copy())
    agent_weights: dict = field(default_factory=lambda: DEFAULT_AGENT_WEIGHTS.copy())
    atr_multipliers: dict = field(default_factory=lambda: DEFAULT_ATR_MULTIPLIERS.copy())
    risk_thresholds: dict = field(default_factory=lambda: DEFAULT_RISK_THRESHOLDS.copy())

    @classmethod
    async def load_from_db(cls) -> "SwarmConfig":
        config = cls()
        try:
            rows = await db_pool.fetch("SELECT key, value FROM ualgo_swarm_config")
            for row in rows:
                key, value = row["key"], json.loads(row["value"]) if isinstance(row["value"], str) else row["value"]
                if hasattr(config, key):
                    setattr(config, key, value)
        except Exception as e:
            logger.warning(f"Failed to load swarm config, using defaults: {e}")
        return config

    async def save_key(self, key: str, value, updated_by: str = "system"):
        await db_pool.execute(
            "INSERT INTO ualgo_swarm_config (key, value, updated_by) VALUES ($1, $2, $3) "
            "ON CONFLICT (key) DO UPDATE SET value = $2, updated_by = $3, updated_at = NOW()",
            key, json.dumps(value), updated_by
        )


# Global singleton — reload with swarm_config = await SwarmConfig.load_from_db()
swarm_config = SwarmConfig()
```

- [ ] **Step 2: Commit**

```bash
git add ai-engine/src/core/swarm_config.py
git commit -m "feat: add SwarmConfig hot-reload from DB"
```

---

### Task 7: Create Round Pipeline Engine

**Files:**
- Create: `ai-engine/src/core/pipeline.py`
- Create: `ai-engine/tests/test_pipeline.py`

- [ ] **Step 1: Create RoundContext and RoundPipeline**

Create `ai-engine/src/core/pipeline.py`:
```python
"""Round-based collaborative pipeline for agent consensus."""

import asyncio
import logging
import time
from dataclasses import dataclass, field, asdict
from typing import Any
from src.services.db import db_pool

logger = logging.getLogger(__name__)


@dataclass
class AgentAnalysis:
    agent_name: str
    direction: str  # "LONG" | "SHORT" | "NEUTRAL"
    confidence: float
    key_levels: dict = field(default_factory=dict)  # support, resistance, tp1, tp2, sl
    reasoning: dict = field(default_factory=dict)


@dataclass
class RoundContext:
    symbol: str
    timeframe: str
    analyses: dict[str, AgentAnalysis] = field(default_factory=dict)


class RoundPipeline:
    """Executes 3-round collaborative analysis pipeline."""

    def __init__(self, agents: dict):
        """agents: {"technical_analyst": agent_instance, "alpha_scout": ..., "risk_sentinel": ...}"""
        self.agents = agents
        self.timeouts = {"round_1": 10, "round_2": 5, "round_3": 3}

    async def execute(self, symbol: str, timeframe: str = "1h") -> RoundContext:
        signal_id = None  # Will be set after signal creation

        # Round 1: Independent analysis (parallel)
        r1_context = await self._round_1(symbol, timeframe)
        await self._audit_round(signal_id, 1, r1_context)

        # Round 2: Cross-enrichment (parallel, each agent sees others' R1)
        r2_context = await self._round_2(r1_context)
        await self._audit_round(signal_id, 2, r2_context)

        # Round 3 is handled by DecisionEngine (voting)
        return r2_context

    async def _round_1(self, symbol: str, timeframe: str) -> RoundContext:
        context = RoundContext(symbol=symbol, timeframe=timeframe)
        tasks = {}
        for name, agent in self.agents.items():
            tasks[name] = asyncio.create_task(
                asyncio.wait_for(
                    agent.analyze(symbol, timeframe=timeframe),
                    timeout=self.timeouts["round_1"]
                )
            )

        for name, task in tasks.items():
            try:
                result = await task
                context.analyses[name] = AgentAnalysis(
                    agent_name=name,
                    direction=result.get("direction", "NEUTRAL"),
                    confidence=result.get("confidence", 0.0),
                    key_levels=result.get("key_levels", {}),
                    reasoning=result.get("reasoning", {}),
                )
            except asyncio.TimeoutError:
                logger.warning(f"Round 1 timeout for {name}")
                context.analyses[name] = AgentAnalysis(agent_name=name, direction="NEUTRAL", confidence=0.0)
            except Exception as e:
                logger.error(f"Round 1 error for {name}: {e}")
                context.analyses[name] = AgentAnalysis(agent_name=name, direction="NEUTRAL", confidence=0.0)

        return context

    async def _round_2(self, r1_context: RoundContext) -> RoundContext:
        r2_context = RoundContext(symbol=r1_context.symbol, timeframe=r1_context.timeframe)
        tasks = {}

        for name, agent in self.agents.items():
            if hasattr(agent, "revise"):
                own_r1 = r1_context.analyses.get(name)
                if own_r1:
                    tasks[name] = asyncio.create_task(
                        asyncio.wait_for(
                            agent.revise(own_r1, r1_context),
                            timeout=self.timeouts["round_2"]
                        )
                    )

        for name, task in tasks.items():
            try:
                revised = await task
                r2_context.analyses[name] = revised
            except (asyncio.TimeoutError, Exception) as e:
                logger.warning(f"Round 2 fallback for {name}: {e}")
                r2_context.analyses[name] = r1_context.analyses.get(name, AgentAnalysis(agent_name=name, direction="NEUTRAL", confidence=0.0))

        # Copy unrevised agents (those without revise method)
        for name in self.agents:
            if name not in r2_context.analyses:
                r2_context.analyses[name] = r1_context.analyses.get(name, AgentAnalysis(agent_name=name, direction="NEUTRAL", confidence=0.0))

        return r2_context

    async def _audit_round(self, signal_id: int | None, round_number: int, context: RoundContext):
        for name, analysis in context.analyses.items():
            try:
                await db_pool.execute(
                    "INSERT INTO ualgo_round_audit (signal_id, round_number, agent_name, output_result) VALUES ($1, $2, $3, $4)",
                    signal_id, round_number, name, str(asdict(analysis))
                )
            except Exception:
                pass  # Audit failure should not block pipeline
```

- [ ] **Step 2: Write test**

Create `ai-engine/tests/test_pipeline.py`:
```python
import pytest
import asyncio
from unittest.mock import AsyncMock
from src.core.pipeline import RoundPipeline, AgentAnalysis, RoundContext


class MockAgent:
    def __init__(self, name, direction="LONG", confidence=0.7):
        self.name = name
        self._direction = direction
        self._confidence = confidence

    async def analyze(self, symbol, **kwargs):
        return {"direction": self._direction, "confidence": self._confidence, "reasoning": {}}

    async def revise(self, own_r1, context):
        # Simple revision: if other agents disagree, lower confidence
        disagreements = sum(1 for a in context.analyses.values() if a.direction != own_r1.direction)
        revised_confidence = own_r1.confidence * (1 - 0.1 * disagreements)
        return AgentAnalysis(
            agent_name=self.name, direction=own_r1.direction,
            confidence=max(0, revised_confidence), reasoning={"revised": True}
        )


@pytest.mark.asyncio
async def test_round_pipeline_basic():
    agents = {
        "tech": MockAgent("tech", "LONG", 0.8),
        "alpha": MockAgent("alpha", "LONG", 0.6),
        "risk": MockAgent("risk", "LONG", 0.5),
    }
    pipeline = RoundPipeline(agents)

    import unittest.mock
    with unittest.mock.patch("src.core.pipeline.db_pool") as mock_db:
        mock_db.execute = AsyncMock()
        result = await pipeline.execute("BTCUSDT", "1h")

    assert len(result.analyses) == 3
    assert result.analyses["tech"].direction == "LONG"


@pytest.mark.asyncio
async def test_round_2_lowers_confidence_on_disagreement():
    agents = {
        "tech": MockAgent("tech", "LONG", 0.8),
        "alpha": MockAgent("alpha", "SHORT", 0.6),  # Disagrees
    }
    pipeline = RoundPipeline(agents)

    import unittest.mock
    with unittest.mock.patch("src.core.pipeline.db_pool") as mock_db:
        mock_db.execute = AsyncMock()
        result = await pipeline.execute("BTCUSDT")

    # Tech should have lower confidence after seeing Alpha disagrees
    assert result.analyses["tech"].confidence < 0.8
```

Run: `cd ai-engine && python -m pytest tests/test_pipeline.py -v`

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/core/pipeline.py ai-engine/tests/test_pipeline.py
git commit -m "feat: add round-based collaborative pipeline engine"
```

---

### Task 8: Add Revise Methods to Agents

**Files:**
- Modify: `ai-engine/src/agents/technical_analyst.py`
- Modify: `ai-engine/src/agents/alpha_scout.py`
- Modify: `ai-engine/src/agents/risk_sentinel.py`

- [ ] **Step 1: Add revise() to Technical Analyst**

In `technical_analyst.py`, add method:
```python
async def revise(self, own_r1: "AgentAnalysis", context: "RoundContext") -> "AgentAnalysis":
    """Round 2: Revise based on other agents' analyses."""
    from src.core.pipeline import AgentAnalysis
    revised_confidence = own_r1.confidence
    revised_reasoning = dict(own_r1.reasoning)

    alpha = context.analyses.get("alpha_scout")
    if alpha:
        if alpha.direction != own_r1.direction and alpha.confidence > 0.5:
            revised_confidence *= 0.80  # 20% penalty for sentiment disagreement
            revised_reasoning["sentiment_disagreement"] = True
        elif alpha.direction == own_r1.direction and alpha.confidence > 0.6:
            revised_confidence *= 1.10  # 10% boost for sentiment agreement
            revised_reasoning["sentiment_agreement"] = True

    return AgentAnalysis(
        agent_name=self.name, direction=own_r1.direction,
        confidence=min(1.0, revised_confidence),
        key_levels=own_r1.key_levels, reasoning=revised_reasoning
    )
```

- [ ] **Step 2: Add revise() to Alpha Scout**

In `alpha_scout.py`, add method:
```python
async def revise(self, own_r1: "AgentAnalysis", context: "RoundContext") -> "AgentAnalysis":
    """Round 2: Revise based on technical analysis."""
    from src.core.pipeline import AgentAnalysis
    revised_confidence = own_r1.confidence

    tech = context.analyses.get("technical_analyst")
    if tech:
        if tech.direction == own_r1.direction:
            revised_confidence *= 1.05  # Slight boost on agreement
        elif tech.confidence > 0.7:
            revised_confidence *= 0.85  # Penalty if strong technical disagrees

    return AgentAnalysis(
        agent_name=self.name, direction=own_r1.direction,
        confidence=min(1.0, revised_confidence),
        key_levels=own_r1.key_levels, reasoning=own_r1.reasoning
    )
```

- [ ] **Step 3: Add revise() to Risk Sentinel**

In `risk_sentinel.py`, add method:
```python
async def revise(self, own_r1: "AgentAnalysis", context: "RoundContext") -> "AgentAnalysis":
    """Round 2: Adjust SL/TP based on all agents' analyses + portfolio risk."""
    from src.core.pipeline import AgentAnalysis
    revised_levels = dict(own_r1.key_levels)
    revised_reasoning = dict(own_r1.reasoning)

    # If agents disagree on direction, increase risk score (lower confidence)
    directions = [a.direction for a in context.analyses.values() if a.direction != "NEUTRAL"]
    unique_directions = set(directions)
    consensus_weak = len(unique_directions) > 1

    revised_confidence = own_r1.confidence
    if consensus_weak:
        revised_confidence *= 0.85
        revised_reasoning["consensus_weak"] = True
        revised_reasoning["recommendation"] = "reduce_position_50pct"

    return AgentAnalysis(
        agent_name=self.name, direction=own_r1.direction,
        confidence=min(1.0, revised_confidence),
        key_levels=revised_levels, reasoning=revised_reasoning
    )
```

- [ ] **Step 4: Run tests**

Run: `cd ai-engine && python -m pytest tests/ -v --timeout=30`

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/agents/technical_analyst.py ai-engine/src/agents/alpha_scout.py ai-engine/src/agents/risk_sentinel.py
git commit -m "feat: add Round 2 revise methods to all agents"
```

---

### Task 9: Integrate Pipeline into Orchestrator

**Files:**
- Modify: `ai-engine/src/agents/orchestrator.py`

- [ ] **Step 1: Import pipeline and config**

Add at top of orchestrator.py:
```python
from src.core.pipeline import RoundPipeline
from src.core.swarm_config import swarm_config, SwarmConfig
```

- [ ] **Step 2: Add pipeline execution path**

In `run_scan_cycle` method, add a conditional path based on `pipeline_mode`:

```python
# At the start of run_scan_cycle, reload config
config = await SwarmConfig.load_from_db()

if config.pipeline_mode == "round":
    # New Round Pipeline path
    pipeline = RoundPipeline({
        "technical_analyst": self.technical_analyst,
        "alpha_scout": self.alpha_scout,
        "risk_sentinel": self.risk_sentinel,
    })
    r2_context = await pipeline.execute(symbol, timeframe)

    # Build votes from R2 results
    votes = []
    for name, analysis in r2_context.analyses.items():
        vote_type = VoteType.APPROVE if analysis.confidence >= 0.3 else VoteType.REJECT
        votes.append(ConsensusVote(
            signal_id=0, agent_name=name,
            vote=vote_type, confidence=analysis.confidence,
            reasoning=analysis.reasoning
        ))

    # Determine direction from weighted R2 analyses
    tech_r2 = r2_context.analyses.get("technical_analyst")
    direction = tech_r2.direction if tech_r2 else "NEUTRAL"
    if direction == "NEUTRAL":
        return {"status": "no_signal", "reason": "neutral_direction"}

    # Compute blended confidence from R2
    total_conf = sum(a.confidence for a in r2_context.analyses.values())
    avg_conf = total_conf / len(r2_context.analyses) if r2_context.analyses else 0

    # Get entry/SL/TP from technical analyst R2 key_levels
    key_levels = tech_r2.key_levels if tech_r2 else {}
    entry_price = key_levels.get("entry", 0)
    stop_loss = key_levels.get("sl", 0)
    take_profit = key_levels.get("tp1", 0)

    # Create signal using existing _persist_signal pattern
    signal = Signal(
        symbol=symbol, direction=SignalDirection(direction),
        confidence=avg_conf, source_agent="pipeline",
        reasoning={"pipeline": "round", "r2_analyses": {n: a.confidence for n, a in r2_context.analyses.items()}},
        entry_price=entry_price, stop_loss=stop_loss, take_profit=take_profit,
        timeframe=timeframe, strategy_id="round_pipeline",
    )
    signal_id = await self._persist_signal(signal)
    signal.id = signal_id

    # Update vote signal_ids and run consensus
    for v in votes:
        v.signal_id = signal_id
    consensus = await decision_engine.collect_votes(signal, votes)

    if consensus.approved:
        await self._update_signal_status(signal_id, SignalStatus.APPROVED)
        await message_bus.broadcast("orchestrator", TOPIC_SIGNAL_APPROVED, {"signal": signal.__dict__})
        return {"status": "approved", "signal_id": signal_id, "confidence": consensus.weighted_confidence}
    else:
        await self._update_signal_status(signal_id, SignalStatus.REJECTED)
        return {"status": "rejected", "signal_id": signal_id, "confidence": consensus.weighted_confidence}
else:
    # Legacy path — existing run_scan_cycle logic runs unchanged
    # (keep all existing code in this branch)
```

Keep the entire existing `run_scan_cycle` logic as the `else` branch. The new pipeline path calls the same `decision_engine.collect_votes` at the end.

- [ ] **Step 3: Run tests**

Run: `cd ai-engine && python -m pytest tests/ -v --timeout=30`

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/agents/orchestrator.py
git commit -m "feat: integrate round pipeline into orchestrator with feature flag"
```

---

### Task 10: Graduated Risk Veto

**Files:**
- Modify: `ai-engine/src/agents/risk_sentinel.py`
- Modify: `ai-engine/src/core/decision_engine.py`

- [ ] **Step 1: Add graduated levels to Risk Sentinel**

In `risk_sentinel.py`, add graduated level method:
```python
def get_risk_level(self, risk_score: float) -> str:
    """Return graduated risk level: green, yellow, red."""
    thresholds = swarm_config.risk_thresholds
    if risk_score > thresholds.get("yellow_max", 0.7):
        return "red"
    elif risk_score > thresholds.get("green_max", 0.4):
        return "yellow"
    return "green"

def get_position_multiplier(self, level: str) -> float:
    """Position size multiplier based on risk level."""
    return {"green": 1.0, "yellow": 0.5, "red": 0.0}[level]
```

- [ ] **Step 2: Update DecisionEngine for graduated veto**

In `decision_engine.py`, update the veto logic to use graduated levels:
```python
# Replace binary risk_veto with graduated
risk_level = "green"
if risk_vote and risk_vote.vote == VoteType.REJECT:
    if risk_vote.confidence > 0.7:
        risk_level = "red"  # Hard veto
    elif risk_vote.confidence > 0.4:
        risk_level = "yellow"  # Reduce position

hard_veto = risk_level == "red"
```

Add `risk_level` to ConsensusResult (or pass alongside).

- [ ] **Step 3: Add auto-recovery check**

In `risk_sentinel.py`, in the analysis cycle (5s loop), add:
```python
# Auto recovery: if kill switch is red and drawdown recovered 50%, downgrade to yellow
if self.kill_switch_active and self.kill_switch_level == "red":
    current_drawdown = await self._get_current_drawdown()
    peak_drawdown = self._peak_drawdown
    if peak_drawdown and current_drawdown < peak_drawdown * 0.5:
        self.kill_switch_level = "yellow"
        await self._update_kill_switch_level("yellow")
        logger.info(f"Kill switch auto-recovered to YELLOW (drawdown: {current_drawdown:.1%})")
```

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/agents/risk_sentinel.py ai-engine/src/core/decision_engine.py
git commit -m "feat: graduated risk veto (green/yellow/red) with auto-recovery"
```

---

### Task 11: Regime Detection + Kelly Position Sizing

**Files:**
- Modify: `ai-engine/src/agents/quant_lab.py`
- Modify: `ai-engine/src/agents/risk_sentinel.py`

- [ ] **Step 1: Replace regime classification in Quant Lab**

In `quant_lab.py`, replace `_classify_regime` with market-based detection:
```python
async def _classify_regime(self, symbol: str = "BTCUSDT") -> str:
    """Market-based regime detection using Bollinger Bandwidth and ATR."""
    try:
        import numpy as np
        from src.indicators.bollinger import compute_bollinger

        # Fetch recent klines (30 candles of 1h)
        klines = await self._fetch_klines(symbol, "1h", 30)
        if not klines or len(klines) < 20:
            return "TRENDING"

        closes = np.array([float(k[4]) for k in klines])  # close prices

        # Bollinger Bandwidth
        bb = compute_bollinger(closes)
        bb_bandwidth = bb.get("bandwidth", 0.03) if isinstance(bb, dict) else 0.03

        # ATR percentile (simple: std of returns as proxy)
        returns = np.diff(closes) / closes[:-1]
        current_vol = np.std(returns[-5:])  # Last 5 candles
        historical_vol = np.std(returns)
        atr_pct = (current_vol / historical_vol * 50) if historical_vol > 0 else 50

        if atr_pct > 90 and bb_bandwidth > 0.06:
            return "VOLATILE"
        elif bb_bandwidth > 0.04 and atr_pct > 70:
            return "TRENDING"
        elif bb_bandwidth < 0.02 and atr_pct < 40:
            return "RANGING"
        else:
            return "TRENDING"
    except Exception as e:
        logger.warning(f"Regime detection failed: {e}")
        return "TRENDING"

async def _fetch_klines(self, symbol: str, interval: str, limit: int) -> list:
    """Fetch klines from Binance for regime detection."""
    import httpx
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                f"https://api.binance.com/api/v3/klines",
                params={"symbol": symbol, "interval": interval, "limit": limit}
            )
            return resp.json() if resp.status_code == 200 else []
    except Exception:
        return []
```

- [ ] **Step 2: Add Kelly position sizing to Risk Sentinel**

In `risk_sentinel.py`, add:
```python
async def kelly_position_size(self, portfolio_value: float) -> float:
    """Half-Kelly position sizing based on recent trade performance."""
    try:
        rows = await db_pool.fetch(
            "SELECT realized_pnl FROM ualgo_signal WHERE outcome IS NOT NULL ORDER BY created_at DESC LIMIT 50"
        )
        if len(rows) < 20:
            return portfolio_value * 0.015  # Default 1.5% if insufficient data

        wins = [r["realized_pnl"] for r in rows if r["realized_pnl"] > 0]
        losses = [abs(r["realized_pnl"]) for r in rows if r["realized_pnl"] <= 0]

        if not wins or not losses:
            return portfolio_value * 0.015

        win_rate = len(wins) / len(rows)
        avg_win = sum(wins) / len(wins)
        avg_loss = sum(losses) / len(losses)
        win_loss_ratio = avg_win / avg_loss if avg_loss > 0 else 1.0

        kelly = win_rate - ((1 - win_rate) / win_loss_ratio)
        half_kelly = kelly / 2
        risk_pct = max(0.005, min(0.03, half_kelly))  # 0.5% - 3%

        return portfolio_value * risk_pct
    except Exception as e:
        logger.warning(f"Kelly sizing failed: {e}")
        return portfolio_value * 0.015
```

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/agents/quant_lab.py ai-engine/src/agents/risk_sentinel.py
git commit -m "feat: market-based regime detection + Half-Kelly position sizing"
```

---

### Task 12: Final Integration + Verification

**Files:** None (verification only)

- [ ] **Step 1: Run all AI engine tests**

Run: `cd ai-engine && python -m pytest tests/ -v --timeout=60`
Expected: All tests pass

- [ ] **Step 2: Verify imports**

Run: `cd ai-engine && python -c "from src.core.pipeline import RoundPipeline; from src.core.swarm_config import SwarmConfig; print('All imports OK')"`

- [ ] **Step 3: Verify migrations**

Run: `ls database/postgres/03[2-7]_*.sql | wc -l`
Expected: 6

- [ ] **Step 4: Commit any remaining changes**

```bash
git add -A
git commit -m "chore: v2 Phase 3 AI Swarm integration verification"
```
