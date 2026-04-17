"""Signal and trade data models."""

from datetime import datetime
from enum import Enum

from pydantic import BaseModel, Field


class SignalDirection(str, Enum):
    LONG = "LONG"
    SHORT = "SHORT"
    NEUTRAL = "NEUTRAL"


class SignalStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    EXECUTED = "executed"
    EXPIRED = "expired"


class VoteType(str, Enum):
    APPROVE = "approve"
    REJECT = "reject"
    ABSTAIN = "abstain"


class Signal(BaseModel):
    id: int | None = None
    symbol: str
    direction: SignalDirection
    confidence: float = Field(ge=0.0, le=1.0)
    source_agent: str
    reasoning: dict = {}
    entry_price: float | None = None
    stop_loss: float | None = None
    take_profit: float | None = None
    tp2: float | None = None
    risk_reward: float | None = None
    timeframe: str = "1h"
    strategy_id: str = "default"
    status: SignalStatus = SignalStatus.PENDING
    created_at: datetime | None = None
    realized_pnl: float | None = None
    outcome: str | None = None  # 'won' | 'lost' | None


class ConsensusVote(BaseModel):
    signal_id: int
    agent_name: str
    vote: VoteType
    confidence: float = Field(ge=0.0, le=1.0)
    reasoning: dict = {}


class ConsensusResult(BaseModel):
    signal_id: int
    approved: bool
    total_votes: int
    approve_count: int
    reject_count: int
    abstain_count: int
    weighted_confidence: float
    votes: list[ConsensusVote] = []


class OrderSeal(BaseModel):
    """Immutable seal record — prices and quantities cannot change after creation."""
    id: int | None = None
    trade_id: str
    symbol: str
    position_side: str = "BOTH"
    sealed_at: datetime | None = None
    sealed_by: str = "consensus"
    entry_price: float
    stop_loss: float
    take_profit_1: float
    take_profit_2: float
    sl_order_id: str | None = None
    tp1_order_id: str | None = None
    tp2_order_id: str | None = None
    sl_quantity: float = 0.0
    tp1_quantity: float = 0.0
    tp2_quantity: float = 0.0
    tp1_filled: bool = False
    tp2_filled: bool = False
    is_active: bool = True
    last_placed_at: float = 0.0  # timestamp of last order placement on this seal
    seq: int = 0  # monotonic sequence number — incremented on every order change


class ReconciliationLogEntry(BaseModel):
    """Audit trail entry for reconciliation actions."""
    id: int | None = None
    seal_id: int
    action: str
    details: dict = {}
    created_at: datetime | None = None
