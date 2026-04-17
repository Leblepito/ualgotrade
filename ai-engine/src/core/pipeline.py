"""Round-based collaborative pipeline for agent consensus."""
import asyncio
import logging
import time
import json
from dataclasses import dataclass, field, asdict
from typing import Any
from src.services.db import db_pool

logger = logging.getLogger(__name__)

@dataclass
class AgentAnalysis:
    agent_name: str
    direction: str  # "LONG" | "SHORT" | "NEUTRAL"
    confidence: float
    key_levels: dict = field(default_factory=dict)
    reasoning: dict = field(default_factory=dict)

@dataclass
class RoundContext:
    symbol: str
    timeframe: str
    analyses: dict = field(default_factory=dict)

class RoundPipeline:
    def __init__(self, agents: dict):
        self.agents = agents
        self.timeouts = {"round_1": 10, "round_2": 5, "round_3": 3}

    async def execute(self, symbol: str, timeframe: str = "1h") -> RoundContext:
        r1_context = await self._round_1(symbol, timeframe)
        await self._audit_round(None, 1, r1_context)
        r2_context = await self._round_2(r1_context)
        await self._audit_round(None, 2, r2_context)
        return r2_context

    async def _round_1(self, symbol: str, timeframe: str) -> RoundContext:
        context = RoundContext(symbol=symbol, timeframe=timeframe)
        tasks = {}
        for name, agent in self.agents.items():
            tasks[name] = asyncio.create_task(
                asyncio.wait_for(agent.analyze(symbol, timeframe=timeframe), timeout=self.timeouts["round_1"])
            )
        for name, task in tasks.items():
            try:
                result = await task
                context.analyses[name] = AgentAnalysis(
                    agent_name=name, direction=result.get("direction", "NEUTRAL"),
                    confidence=result.get("confidence", 0.0),
                    key_levels=result.get("key_levels", {}), reasoning=result.get("reasoning", {}),
                )
            except (asyncio.TimeoutError, Exception) as e:
                logger.warning(f"Round 1 error for {name}: {e}")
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
                        asyncio.wait_for(agent.revise(own_r1, r1_context), timeout=self.timeouts["round_2"])
                    )
        for name, task in tasks.items():
            try:
                r2_context.analyses[name] = await task
            except (asyncio.TimeoutError, Exception) as e:
                logger.warning(f"Round 2 fallback for {name}: {e}")
                r2_context.analyses[name] = r1_context.analyses.get(name, AgentAnalysis(agent_name=name, direction="NEUTRAL", confidence=0.0))
        for name in self.agents:
            if name not in r2_context.analyses:
                r2_context.analyses[name] = r1_context.analyses.get(name, AgentAnalysis(agent_name=name, direction="NEUTRAL", confidence=0.0))
        return r2_context

    async def _audit_round(self, signal_id, round_number, context):
        for name, analysis in context.analyses.items():
            try:
                await db_pool.execute(
                    "INSERT INTO ualgo_round_audit (signal_id, round_number, agent_name, output_result) VALUES ($1, $2, $3, $4)",
                    signal_id, round_number, name, json.dumps(asdict(analysis))
                )
            except Exception as e:
                logger.warning(f"Audit insert failed: {e}")
