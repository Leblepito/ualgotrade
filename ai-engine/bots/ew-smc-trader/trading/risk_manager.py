"""
Risk Management module for uAlgoTrade Bot.

Handles trade validation, position sizing, and risk controls.
"""

from datetime import datetime
from typing import List, Tuple, Dict, Any
from loguru import logger

from .position import Position, PositionStatus, PositionSide


class RiskManager:
    """
    Risk management class that validates trades and enforces risk rules.
    
    Risk Rules:
    1. Maximum open positions limit
    2. No duplicate positions on same symbol
    3. Daily loss limit
    4. Maximum position size
    5. Stop loss distance validation
    6. Leverage limits
    """
    
    def __init__(self, config: dict):
        """
        Initialize RiskManager with configuration.
        
        Args:
            config: Configuration dictionary containing risk parameters
        """
        self.config = config
        self.risk_params = config.get('risk', {})
        
        # Extract risk parameters with defaults
        self.max_open_positions = self.risk_params.get('max_open_positions', 3)
        self.max_daily_loss_pct = self.risk_params.get('max_daily_loss_pct', 5.0)
        self.max_position_size_pct = self.risk_params.get('max_position_size_pct', 2.0)
        self.stop_loss_pct = self.risk_params.get('stop_loss_pct', 2.0)
        self.max_leverage = self.risk_params.get('max_leverage', 1)
        self.risk_per_trade_pct = self.risk_params.get('risk_per_trade_pct', 2.0)
        
        logger.info(f"RiskManager initialized with max_positions={self.max_open_positions}, "
                   f"max_daily_loss={self.max_daily_loss_pct}%, max_position={self.max_position_size_pct}%")
    
    def validate_trade(self, signal: dict, balance: float, 
                       open_positions: List[Position]) -> Tuple[bool, str]:
        """
        Validate if a trade meets all risk criteria.
        
        Args:
            signal: Signal dictionary with trade details
            balance: Current account balance
            open_positions: List of currently open positions
            
        Returns:
            Tuple of (is_valid: bool, reason: str)
        """
        # 1. Check maximum open positions
        if len(open_positions) >= self.max_open_positions:
            return False, f"Max open positions reached ({self.max_open_positions})"
        
        # 2. Check for duplicate position on same symbol
        for pos in open_positions:
            if pos.symbol == signal.get('symbol') and pos.status == PositionStatus.OPEN:
                return False, f"Already have open position for {signal.get('symbol')}"
        
        # 3. Check daily loss limit
        daily_loss = self._calculate_daily_loss(open_positions)
        max_daily_loss = balance * (self.max_daily_loss_pct / 100)
        if daily_loss >= max_daily_loss:
            return False, f"Daily loss limit reached (${daily_loss:.2f} >= ${max_daily_loss:.2f})"
        
        # 4. Check position size
        entry_price = signal.get('entry_price', 0)
        position_size = signal.get('position_size', 0)
        position_value = entry_price * position_size
        max_position_value = balance * (self.max_position_size_pct / 100) * 10  # Allow 10x the risk amount
        
        if position_value > max_position_value:
            return False, f"Position size too large (${position_value:.2f} > ${max_position_value:.2f})"
        
        # 5. Check stop loss distance
        stop_loss = signal.get('stop_loss', 0)
        if entry_price > 0 and stop_loss > 0:
            sl_distance_pct = abs((entry_price - stop_loss) / entry_price) * 100
            max_sl_distance = self.stop_loss_pct * 2.5  # Allow 2.5x the default SL
            
            if sl_distance_pct > max_sl_distance:
                return False, f"Stop loss too wide ({sl_distance_pct:.2f}% > {max_sl_distance:.2f}%)"
        
        # 6. Check minimum balance
        min_balance = 100  # Minimum $100 to trade
        if balance < min_balance:
            return False, f"Insufficient balance (${balance:.2f} < ${min_balance})"
        
        # 7. Check signal quality
        final_score = signal.get('final_score', 0)
        min_score = self.config.get('signals', {}).get('min_final_score', 65)
        if final_score < min_score:
            return False, f"Signal score too low ({final_score} < {min_score})"
        
        return True, "OK"
    
    def calculate_position_size(self, balance: float, entry_price: float, 
                                 stop_loss: float, leverage: float = 1.0) -> float:
        """
        Calculate optimal position size based on risk parameters.
        
        Uses fixed percentage risk model:
        Position Size = (Balance * Risk%) / (Entry - StopLoss)
        
        Args:
            balance: Account balance
            entry_price: Entry price
            stop_loss: Stop loss price
            leverage: Leverage multiplier (default 1.0)
            
        Returns:
            Position size in base currency (coins)
        """
        if entry_price <= 0 or stop_loss <= 0:
            logger.warning("Invalid prices for position size calculation")
            return 0.0
        
        # Risk amount (e.g., 2% of balance)
        risk_amount = balance * (self.risk_per_trade_pct / 100)
        
        # Stop loss distance
        sl_distance = abs(entry_price - stop_loss)
        
        if sl_distance == 0:
            logger.warning("Stop loss distance is zero")
            return 0.0
        
        # Calculate position size
        position_size = (risk_amount * leverage) / sl_distance
        
        # Cap position value at max allowed
        max_position_value = balance * (self.max_position_size_pct / 100) * 5
        position_value = position_size * entry_price
        
        if position_value > max_position_value:
            position_size = max_position_value / entry_price
            logger.info(f"Position size capped at max value: {position_size:.6f}")
        
        return position_size
    
    def _calculate_daily_loss(self, positions: List[Position]) -> float:
        """
        Calculate total losses from positions closed today.
        
        Args:
            positions: List of all positions (including closed)
            
        Returns:
            Total daily loss amount (positive number)
        """
        today = datetime.now().date()
        daily_loss = 0.0
        
        for pos in positions:
            if pos.status == PositionStatus.CLOSED:
                if pos.exit_time and pos.exit_time.date() == today:
                    if pos.pnl < 0:
                        daily_loss += abs(pos.pnl)
        
        return daily_loss
    
    def calculate_daily_stats(self, positions: List[Position]) -> Dict[str, Any]:
        """
        Calculate daily trading statistics.
        
        Args:
            positions: List of all positions
            
        Returns:
            Dictionary with daily statistics
        """
        today = datetime.now().date()
        
        daily_trades = []
        for pos in positions:
            if pos.status == PositionStatus.CLOSED and pos.exit_time:
                if pos.exit_time.date() == today:
                    daily_trades.append(pos)
        
        if not daily_trades:
            return {
                'trades_today': 0,
                'daily_pnl': 0.0,
                'daily_win_rate': 0.0,
                'daily_winners': 0,
                'daily_losers': 0
            }
        
        daily_pnl = sum(pos.pnl for pos in daily_trades)
        winners = sum(1 for pos in daily_trades if pos.pnl > 0)
        losers = sum(1 for pos in daily_trades if pos.pnl < 0)
        
        return {
            'trades_today': len(daily_trades),
            'daily_pnl': daily_pnl,
            'daily_win_rate': (winners / len(daily_trades)) * 100 if daily_trades else 0.0,
            'daily_winners': winners,
            'daily_losers': losers
        }
    
    def get_risk_metrics(self, balance: float, positions: List[Position]) -> Dict[str, Any]:
        """
        Get current risk metrics.
        
        Args:
            balance: Current balance
            positions: List of positions
            
        Returns:
            Dictionary with risk metrics
        """
        open_positions = [p for p in positions if p.status == PositionStatus.OPEN]
        
        # Calculate total exposure
        total_exposure = sum(p.get_position_value() for p in open_positions)
        
        # Calculate total risk at stop loss
        total_risk = sum(p.get_risk_amount() for p in open_positions)
        
        # Calculate unrealized PnL
        unrealized_pnl = sum(p.pnl for p in open_positions)
        
        # Daily stats
        daily_stats = self.calculate_daily_stats(positions)
        
        return {
            'open_positions': len(open_positions),
            'max_positions': self.max_open_positions,
            'total_exposure': total_exposure,
            'exposure_pct': (total_exposure / balance * 100) if balance > 0 else 0,
            'total_risk': total_risk,
            'risk_pct': (total_risk / balance * 100) if balance > 0 else 0,
            'unrealized_pnl': unrealized_pnl,
            'daily_loss': daily_stats['daily_pnl'] if daily_stats['daily_pnl'] < 0 else 0,
            'daily_loss_limit': balance * (self.max_daily_loss_pct / 100),
            **daily_stats
        }
    
    def should_stop_trading(self, balance: float, initial_balance: float,
                            positions: List[Position]) -> Tuple[bool, str]:
        """
        Check if trading should be stopped due to risk limits.
        
        Args:
            balance: Current balance
            initial_balance: Starting balance
            positions: List of positions
            
        Returns:
            Tuple of (should_stop: bool, reason: str)
        """
        # Check daily loss limit
        daily_loss = self._calculate_daily_loss(positions)
        max_daily_loss = initial_balance * (self.max_daily_loss_pct / 100)
        
        if daily_loss >= max_daily_loss:
            return True, f"Daily loss limit reached (${daily_loss:.2f})"
        
        # Check total drawdown (10% max)
        total_drawdown = initial_balance - balance
        max_drawdown = initial_balance * 0.10
        
        if total_drawdown >= max_drawdown:
            return True, f"Maximum drawdown reached ({(total_drawdown/initial_balance)*100:.1f}%)"
        
        return False, "OK"
