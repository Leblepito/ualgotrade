"""
Position management data classes for uAlgoTrade Bot.

Handles position tracking, PnL calculation, and exit condition checking.
"""

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from typing import Optional


class PositionSide(Enum):
    """Position direction"""
    LONG = "LONG"
    SHORT = "SHORT"


class PositionStatus(Enum):
    """Position status"""
    OPEN = "OPEN"
    CLOSED = "CLOSED"


@dataclass
class Position:
    """
    Represents a trading position with full tracking capabilities.
    
    Attributes:
        id: Unique position identifier
        symbol: Trading pair (e.g., 'BTC/USDT')
        side: LONG or SHORT
        entry_price: Price at which position was opened
        size: Position size in base currency (coin amount)
        stop_loss: Stop loss price level
        take_profit: Take profit price level
        entry_time: Timestamp when position was opened
        status: OPEN or CLOSED
        exit_price: Price at which position was closed
        exit_time: Timestamp when position was closed
        pnl: Profit/Loss in quote currency (USDT)
        pnl_pct: Profit/Loss as percentage
        exit_reason: Reason for closing ('TP', 'SL', 'MANUAL', 'SIGNAL')
        
        Signal details for ML/analysis:
        ew_score: Elliott Wave analysis score
        smc_score: SMC analysis score
        final_score: Combined final score
        ai_confidence: AI model confidence
    """
    id: str
    symbol: str
    side: PositionSide
    entry_price: float
    size: float  # Position size in coins
    stop_loss: float
    take_profit: float
    entry_time: datetime
    status: PositionStatus = PositionStatus.OPEN
    exit_price: Optional[float] = None
    exit_time: Optional[datetime] = None
    pnl: float = 0.0
    pnl_pct: float = 0.0
    exit_reason: Optional[str] = None  # 'TP', 'SL', 'MANUAL', 'SIGNAL'
    
    # Signal details for tracking and ML
    ew_score: float = 0.0
    smc_score: float = 0.0
    final_score: float = 0.0
    ai_confidence: float = 0.0
    
    # Additional tracking
    leverage: float = 1.0
    fees_paid: float = 0.0
    max_drawdown: float = 0.0
    max_profit: float = 0.0
    
    def update_pnl(self, current_price: float) -> None:
        """
        Calculate PnL based on current market price.
        
        Args:
            current_price: Current market price
        """
        if self.side == PositionSide.LONG:
            self.pnl = (current_price - self.entry_price) * self.size
            self.pnl_pct = ((current_price - self.entry_price) / self.entry_price) * 100
        else:  # SHORT
            self.pnl = (self.entry_price - current_price) * self.size
            self.pnl_pct = ((self.entry_price - current_price) / self.entry_price) * 100
        
        # Track max profit and drawdown
        if self.pnl > self.max_profit:
            self.max_profit = self.pnl
        if self.pnl < -self.max_drawdown:
            self.max_drawdown = abs(self.pnl)
    
    def check_exit_conditions(self, current_price: float) -> Optional[str]:
        """
        Check if SL or TP has been hit.
        
        Args:
            current_price: Current market price
            
        Returns:
            'SL' if stop loss hit, 'TP' if take profit hit, None otherwise
        """
        if self.side == PositionSide.LONG:
            if current_price <= self.stop_loss:
                return 'SL'
            elif current_price >= self.take_profit:
                return 'TP'
        else:  # SHORT
            if current_price >= self.stop_loss:
                return 'SL'
            elif current_price <= self.take_profit:
                return 'TP'
        return None
    
    def get_position_value(self, current_price: Optional[float] = None) -> float:
        """
        Calculate current position value.
        
        Args:
            current_price: Current price (uses entry_price if None)
            
        Returns:
            Position value in quote currency
        """
        price = current_price if current_price else self.entry_price
        return price * self.size
    
    def get_risk_amount(self) -> float:
        """
        Calculate the risk amount (potential loss at SL).
        
        Returns:
            Risk amount in quote currency
        """
        sl_distance = abs(self.entry_price - self.stop_loss)
        return sl_distance * self.size
    
    def get_reward_amount(self) -> float:
        """
        Calculate the reward amount (potential profit at TP).
        
        Returns:
            Reward amount in quote currency
        """
        tp_distance = abs(self.take_profit - self.entry_price)
        return tp_distance * self.size
    
    def get_risk_reward_ratio(self) -> float:
        """
        Calculate risk/reward ratio.
        
        Returns:
            Risk/reward ratio (higher is better)
        """
        risk = self.get_risk_amount()
        if risk == 0:
            return 0.0
        return self.get_reward_amount() / risk
    
    def to_dict(self) -> dict:
        """
        Convert position to dictionary for serialization.
        
        Returns:
            Dictionary representation of position
        """
        return {
            'id': self.id,
            'symbol': self.symbol,
            'side': self.side.value,
            'entry_price': self.entry_price,
            'exit_price': self.exit_price,
            'size': self.size,
            'stop_loss': self.stop_loss,
            'take_profit': self.take_profit,
            'status': self.status.value,
            'pnl': self.pnl,
            'pnl_pct': self.pnl_pct,
            'entry_time': self.entry_time.isoformat() if self.entry_time else None,
            'exit_time': self.exit_time.isoformat() if self.exit_time else None,
            'exit_reason': self.exit_reason,
            'ew_score': self.ew_score,
            'smc_score': self.smc_score,
            'final_score': self.final_score,
            'ai_confidence': self.ai_confidence,
            'leverage': self.leverage,
            'fees_paid': self.fees_paid,
            'max_drawdown': self.max_drawdown,
            'max_profit': self.max_profit,
            'risk_reward_ratio': self.get_risk_reward_ratio()
        }
    
    @classmethod
    def from_dict(cls, data: dict) -> 'Position':
        """
        Create Position from dictionary.
        
        Args:
            data: Dictionary with position data
            
        Returns:
            Position instance
        """
        return cls(
            id=data['id'],
            symbol=data['symbol'],
            side=PositionSide(data['side']),
            entry_price=data['entry_price'],
            size=data['size'],
            stop_loss=data['stop_loss'],
            take_profit=data['take_profit'],
            entry_time=datetime.fromisoformat(data['entry_time']) if data.get('entry_time') else datetime.now(),
            status=PositionStatus(data.get('status', 'OPEN')),
            exit_price=data.get('exit_price'),
            exit_time=datetime.fromisoformat(data['exit_time']) if data.get('exit_time') else None,
            pnl=data.get('pnl', 0.0),
            pnl_pct=data.get('pnl_pct', 0.0),
            exit_reason=data.get('exit_reason'),
            ew_score=data.get('ew_score', 0.0),
            smc_score=data.get('smc_score', 0.0),
            final_score=data.get('final_score', 0.0),
            ai_confidence=data.get('ai_confidence', 0.0),
            leverage=data.get('leverage', 1.0),
            fees_paid=data.get('fees_paid', 0.0),
            max_drawdown=data.get('max_drawdown', 0.0),
            max_profit=data.get('max_profit', 0.0)
        )
    
    def __str__(self) -> str:
        """String representation of position."""
        status_emoji = "🟢" if self.status == PositionStatus.OPEN else "🔴"
        pnl_emoji = "📈" if self.pnl >= 0 else "📉"
        return (
            f"{status_emoji} {self.side.value} {self.symbol} | "
            f"Entry: {self.entry_price:.2f} | Size: {self.size:.6f} | "
            f"{pnl_emoji} PnL: ${self.pnl:.2f} ({self.pnl_pct:.2f}%)"
        )
