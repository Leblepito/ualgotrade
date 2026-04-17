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
    "daily_loss_yellow": 0.03, "daily_loss_red": 0.05, "max_drawdown": 0.10,
}

@dataclass
class SwarmConfig:
    min_consensus_confidence: float = 0.45
    pipeline_mode: str = "legacy"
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
                key = row["key"]
                value = json.loads(row["value"]) if isinstance(row["value"], str) else row["value"]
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

swarm_config = SwarmConfig()
