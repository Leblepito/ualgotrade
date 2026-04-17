"""Strategy data models for AI-generated trading strategies."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from typing import Any


class StrategyStatus(str, Enum):
    DRAFT = "draft"
    BACKTESTED = "backtested"
    LIVE = "live"
    STOPPED = "stopped"


@dataclass
class StrategyParameter:
    """A single tunable parameter for a generated strategy."""
    name: str
    type: str  # "float" | "int" | "bool" | "str"
    default: Any
    min: Any = None
    max: Any = None
    description: str = ""


@dataclass
class Strategy:
    """Represents an AI-generated trading strategy."""
    user_id: str
    prompt: str
    id: str | None = None
    name: str = "Untitled Strategy"
    generated_python: str | None = None
    generated_js: str | None = None
    parameters: dict[str, Any] = field(default_factory=dict)
    conversation_history: list[dict] = field(default_factory=list)
    status: StrategyStatus = StrategyStatus.DRAFT
    model_used: str | None = None
    version: int = 1
    created_at: datetime | None = None
    updated_at: datetime | None = None

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "name": self.name,
            "prompt": self.prompt,
            "generated_python": self.generated_python,
            "generated_js": self.generated_js,
            "parameters": self.parameters,
            "conversation_history": self.conversation_history,
            "status": self.status.value if isinstance(self.status, StrategyStatus) else self.status,
            "model_used": self.model_used,
            "version": self.version,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


@dataclass
class BacktestResult:
    """Results from running a strategy backtest."""
    strategy_id: str
    symbol: str
    timeframe: str
    start_date: datetime
    end_date: datetime
    id: str | None = None
    total_return: float | None = None
    sharpe_ratio: float | None = None
    max_drawdown: float | None = None
    win_rate: float | None = None
    total_trades: int | None = None
    profit_factor: float | None = None
    equity_curve: list[dict] = field(default_factory=list)
    trade_log: list[dict] = field(default_factory=list)
    execution_time_ms: int | None = None
    created_at: datetime | None = None

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "strategy_id": self.strategy_id,
            "symbol": self.symbol,
            "timeframe": self.timeframe,
            "start_date": self.start_date.isoformat() if self.start_date else None,
            "end_date": self.end_date.isoformat() if self.end_date else None,
            "total_return": self.total_return,
            "sharpe_ratio": self.sharpe_ratio,
            "max_drawdown": self.max_drawdown,
            "win_rate": self.win_rate,
            "total_trades": self.total_trades,
            "profit_factor": self.profit_factor,
            "equity_curve": self.equity_curve,
            "trade_log": self.trade_log,
            "execution_time_ms": self.execution_time_ms,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
