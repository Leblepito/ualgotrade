"""
Paper Trading Engine for uAlgoTrade Bot.

Simulates trading without real money for strategy testing and validation.
"""

import json
import time
import csv
from datetime import datetime
from pathlib import Path
from typing import List, Dict, Any, Optional
from loguru import logger

from .position import Position, PositionSide, PositionStatus
from .risk_manager import RiskManager


class PaperTrader:
    """
    Paper trading simulation engine.
    
    Simulates trade execution, position management, and performance tracking
    without risking real capital.
    """
    
    def __init__(self, config: dict, exchange_manager, data_manager=None):
        """
        Initialize PaperTrader.
        
        Args:
            config: Configuration dictionary
            exchange_manager: Exchange manager for price data
            data_manager: Data manager (optional)
        """
        self.config = config
        self.exchange = exchange_manager
        self.data_manager = data_manager
        self.risk_manager = RiskManager(config)
        
        # Paper trading state
        account_config = config.get('account', {})
        self.initial_balance = account_config.get('initial_balance', 10000.0)
        self.balance = self.initial_balance
        self.currency = account_config.get('currency', 'USDT')
        
        # Position tracking
        self.positions: List[Position] = []  # All positions (open + closed)
        self.open_positions: List[Position] = []  # Only open positions
        
        # Performance tracking
        self.total_trades = 0
        self.winning_trades = 0
        self.losing_trades = 0
        self.total_pnl = 0.0
        self.largest_win = 0.0
        self.largest_loss = 0.0
        self.consecutive_wins = 0
        self.consecutive_losses = 0
        self.max_consecutive_wins = 0
        self.max_consecutive_losses = 0
        self.peak_balance = self.initial_balance
        self.max_drawdown = 0.0
        
        # Session tracking
        self.start_time = datetime.now()
        self.last_update = datetime.now()
        
        logger.info(f"📊 PaperTrader initialized with ${self.initial_balance:.2f} {self.currency}")
    
    def execute_signal(self, signal: dict) -> Optional[Position]:
        """
        Execute a trading signal (open a position).
        
        Args:
            signal: Signal dictionary from SignalGenerator
            
        Returns:
            Position if opened, None otherwise
        """
        if signal.get('signal') == 'NEUTRAL' or signal.get('signal') is None:
            return None
        
        # Validate through risk manager
        is_valid, reason = self.risk_manager.validate_trade(
            signal, self.balance, self.open_positions
        )
        
        if not is_valid:
            logger.warning(f"⚠️ Trade rejected: {reason}")
            return None
        
        # Determine position side
        side = PositionSide.LONG if signal['signal'] == 'BUY' else PositionSide.SHORT
        
        # Get entry details
        entry_price = signal.get('entry_price', 0)
        position_size = signal.get('position_size', 0)
        stop_loss = signal.get('stop_loss', 0)
        take_profit = signal.get('take_profit', 0)
        
        # Recalculate position size if needed
        if position_size <= 0:
            position_size = self.risk_manager.calculate_position_size(
                self.balance, entry_price, stop_loss
            )
        
        if position_size <= 0:
            logger.warning("Invalid position size calculated")
            return None
        
        # Create position
        timestamp = signal.get('timestamp', datetime.now())
        if isinstance(timestamp, str):
            timestamp = datetime.fromisoformat(timestamp)
        
        position = Position(
            id=f"{signal['symbol']}_{int(time.time() * 1000)}",
            symbol=signal['symbol'],
            side=side,
            entry_price=entry_price,
            size=position_size,
            stop_loss=stop_loss,
            take_profit=take_profit,
            entry_time=timestamp,
            ew_score=signal.get('ew_score', 0.0),
            smc_score=signal.get('smc_score', 0.0),
            final_score=signal.get('final_score', 0.0),
            ai_confidence=signal.get('ai_confidence', 0.0)
        )
        
        # Deduct position value from balance (simulate margin)
        position_value = position.entry_price * position.size
        self.balance -= position_value
        
        # Track position
        self.positions.append(position)
        self.open_positions.append(position)
        self.total_trades += 1
        
        logger.info(f"✅ Opened {position.side.value} position: {position.symbol} @ ${position.entry_price:.2f}")
        logger.info(f"   Size: {position.size:.6f} | SL: ${position.stop_loss:.2f} | TP: ${position.take_profit:.2f}")
        logger.info(f"   Balance: ${self.balance:.2f}")
        
        return position
    
    def update_positions(self) -> List[Position]:
        """
        Update all open positions with current prices and check exit conditions.
        
        Returns:
            List of positions that were closed
        """
        closed_positions = []
        
        for position in self.open_positions[:]:
            try:
                # Get current price
                ticker = self.exchange.fetch_ticker(position.symbol)
                current_price = ticker.get('last', 0)
                
                if current_price <= 0:
                    continue
                
                # Update PnL
                position.update_pnl(current_price)
                
                # Check exit conditions
                exit_reason = position.check_exit_conditions(current_price)
                
                if exit_reason:
                    self._close_position(position, current_price, exit_reason)
                    closed_positions.append(position)
                    
            except Exception as e:
                logger.error(f"Error updating position {position.id}: {e}")
        
        self.last_update = datetime.now()
        return closed_positions
    
    def _close_position(self, position: Position, exit_price: float, reason: str) -> None:
        """
        Close a position.
        
        Args:
            position: Position to close
            exit_price: Exit price
            reason: Reason for closing ('TP', 'SL', 'MANUAL', 'SIGNAL')
        """
        # Update position
        position.status = PositionStatus.CLOSED
        position.exit_price = exit_price
        position.exit_time = datetime.now()
        position.exit_reason = reason
        position.update_pnl(exit_price)
        
        # Return position value to balance
        position_value = exit_price * position.size
        self.balance += position_value
        
        # Update statistics
        self.total_pnl += position.pnl
        
        if position.pnl > 0:
            self.winning_trades += 1
            self.consecutive_wins += 1
            self.consecutive_losses = 0
            self.max_consecutive_wins = max(self.max_consecutive_wins, self.consecutive_wins)
            if position.pnl > self.largest_win:
                self.largest_win = position.pnl
        else:
            self.losing_trades += 1
            self.consecutive_losses += 1
            self.consecutive_wins = 0
            self.max_consecutive_losses = max(self.max_consecutive_losses, self.consecutive_losses)
            if position.pnl < self.largest_loss:
                self.largest_loss = position.pnl
        
        # Update peak balance and drawdown
        if self.balance > self.peak_balance:
            self.peak_balance = self.balance
        current_drawdown = (self.peak_balance - self.balance) / self.peak_balance * 100
        if current_drawdown > self.max_drawdown:
            self.max_drawdown = current_drawdown
        
        # Remove from open positions
        if position in self.open_positions:
            self.open_positions.remove(position)
        
        # Log closure
        pnl_emoji = "🟢" if position.pnl >= 0 else "🔴"
        logger.info(f"{pnl_emoji} Closed {position.side.value} {position.symbol} @ ${exit_price:.2f}")
        logger.info(f"   PnL: ${position.pnl:.2f} ({position.pnl_pct:.2f}%) | Reason: {reason}")
        logger.info(f"   Balance: ${self.balance:.2f}")
    
    def close_position_manual(self, position_id: str, reason: str = 'MANUAL') -> bool:
        """
        Manually close a position by ID.
        
        Args:
            position_id: Position ID to close
            reason: Reason for closing
            
        Returns:
            True if closed, False otherwise
        """
        for position in self.open_positions:
            if position.id == position_id:
                try:
                    ticker = self.exchange.fetch_ticker(position.symbol)
                    current_price = ticker.get('last', position.entry_price)
                    self._close_position(position, current_price, reason)
                    return True
                except Exception as e:
                    logger.error(f"Error closing position: {e}")
                    return False
        return False
    
    def close_all_positions(self, reason: str = 'MANUAL') -> int:
        """
        Close all open positions.
        
        Args:
            reason: Reason for closing
            
        Returns:
            Number of positions closed
        """
        closed_count = 0
        for position in self.open_positions[:]:
            try:
                ticker = self.exchange.fetch_ticker(position.symbol)
                current_price = ticker.get('last', position.entry_price)
                self._close_position(position, current_price, reason)
                closed_count += 1
            except Exception as e:
                logger.error(f"Error closing position {position.id}: {e}")
        return closed_count
    
    def get_performance_summary(self) -> Dict[str, Any]:
        """
        Get comprehensive performance summary.
        
        Returns:
            Dictionary with performance metrics
        """
        closed_trades = self.winning_trades + self.losing_trades
        win_rate = (self.winning_trades / closed_trades * 100) if closed_trades > 0 else 0
        total_return_pct = ((self.balance - self.initial_balance) / self.initial_balance) * 100
        
        # Calculate average win/loss
        winning_pnl = sum(p.pnl for p in self.positions if p.status == PositionStatus.CLOSED and p.pnl > 0)
        losing_pnl = sum(p.pnl for p in self.positions if p.status == PositionStatus.CLOSED and p.pnl < 0)
        
        avg_win = winning_pnl / self.winning_trades if self.winning_trades > 0 else 0
        avg_loss = losing_pnl / self.losing_trades if self.losing_trades > 0 else 0
        
        # Profit factor
        profit_factor = abs(winning_pnl / losing_pnl) if losing_pnl != 0 else float('inf') if winning_pnl > 0 else 0
        
        # Session duration
        duration = datetime.now() - self.start_time
        hours = duration.total_seconds() / 3600
        
        # Unrealized PnL
        unrealized_pnl = sum(p.pnl for p in self.open_positions)
        
        return {
            # Balance
            'initial_balance': self.initial_balance,
            'current_balance': self.balance,
            'total_pnl': self.total_pnl,
            'unrealized_pnl': unrealized_pnl,
            'total_return_pct': total_return_pct,
            
            # Trade statistics
            'total_trades': self.total_trades,
            'closed_trades': closed_trades,
            'winning_trades': self.winning_trades,
            'losing_trades': self.losing_trades,
            'win_rate': win_rate,
            'open_positions': len(self.open_positions),
            
            # Win/Loss metrics
            'avg_win': avg_win,
            'avg_loss': avg_loss,
            'largest_win': self.largest_win,
            'largest_loss': self.largest_loss,
            'profit_factor': profit_factor,
            
            # Streaks
            'consecutive_wins': self.consecutive_wins,
            'consecutive_losses': self.consecutive_losses,
            'max_consecutive_wins': self.max_consecutive_wins,
            'max_consecutive_losses': self.max_consecutive_losses,
            
            # Risk metrics
            'peak_balance': self.peak_balance,
            'max_drawdown_pct': self.max_drawdown,
            
            # Session info
            'session_hours': hours,
            'trades_per_hour': self.total_trades / hours if hours > 0 else 0,
            'start_time': self.start_time.isoformat(),
            'last_update': self.last_update.isoformat()
        }
    
    def save_trade_history(self, filepath: str = 'data/trade_history.json') -> None:
        """
        Save trade history to JSON file for ML analysis.
        
        Args:
            filepath: Path to save the file
        """
        Path(filepath).parent.mkdir(parents=True, exist_ok=True)
        
        trades = []
        for pos in self.positions:
            if pos.status == PositionStatus.CLOSED:
                trades.append(pos.to_dict())
        
        with open(filepath, 'w') as f:
            json.dump({
                'trades': trades,
                'summary': self.get_performance_summary(),
                'exported_at': datetime.now().isoformat()
            }, f, indent=2)
        
        logger.info(f"📁 Trade history saved: {filepath} ({len(trades)} trades)")
    
    def save_performance_log(self, filepath: str = 'data/performance_log.csv') -> None:
        """
        Append current performance to CSV log.
        
        Args:
            filepath: Path to the CSV file
        """
        Path(filepath).parent.mkdir(parents=True, exist_ok=True)
        
        summary = self.get_performance_summary()
        
        # Check if file exists
        file_exists = Path(filepath).exists()
        
        with open(filepath, 'a', newline='') as f:
            writer = csv.DictWriter(f, fieldnames=[
                'timestamp', 'balance', 'total_pnl', 'return_pct',
                'total_trades', 'win_rate', 'open_positions', 'max_drawdown_pct'
            ])
            
            if not file_exists:
                writer.writeheader()
            
            writer.writerow({
                'timestamp': datetime.now().isoformat(),
                'balance': round(summary['current_balance'], 2),
                'total_pnl': round(summary['total_pnl'], 2),
                'return_pct': round(summary['total_return_pct'], 2),
                'total_trades': summary['total_trades'],
                'win_rate': round(summary['win_rate'], 2),
                'open_positions': summary['open_positions'],
                'max_drawdown_pct': round(summary['max_drawdown_pct'], 2)
            })
        
        logger.debug(f"Performance logged to {filepath}")
    
    def load_state(self, filepath: str = 'data/paper_trader_state.json') -> bool:
        """
        Load saved state from file.
        
        Args:
            filepath: Path to state file
            
        Returns:
            True if loaded successfully
        """
        try:
            if not Path(filepath).exists():
                return False
            
            with open(filepath, 'r') as f:
                state = json.load(f)
            
            self.balance = state.get('balance', self.initial_balance)
            self.total_trades = state.get('total_trades', 0)
            self.winning_trades = state.get('winning_trades', 0)
            self.losing_trades = state.get('losing_trades', 0)
            self.total_pnl = state.get('total_pnl', 0.0)
            self.peak_balance = state.get('peak_balance', self.initial_balance)
            self.max_drawdown = state.get('max_drawdown', 0.0)
            
            # Load positions
            for pos_data in state.get('positions', []):
                position = Position.from_dict(pos_data)
                self.positions.append(position)
                if position.status == PositionStatus.OPEN:
                    self.open_positions.append(position)
            
            logger.info(f"📂 State loaded from {filepath}")
            return True
            
        except Exception as e:
            logger.error(f"Error loading state: {e}")
            return False
    
    def save_state(self, filepath: str = 'data/paper_trader_state.json') -> None:
        """
        Save current state to file.
        
        Args:
            filepath: Path to save state
        """
        Path(filepath).parent.mkdir(parents=True, exist_ok=True)
        
        state = {
            'balance': self.balance,
            'initial_balance': self.initial_balance,
            'total_trades': self.total_trades,
            'winning_trades': self.winning_trades,
            'losing_trades': self.losing_trades,
            'total_pnl': self.total_pnl,
            'peak_balance': self.peak_balance,
            'max_drawdown': self.max_drawdown,
            'positions': [pos.to_dict() for pos in self.positions],
            'saved_at': datetime.now().isoformat()
        }
        
        with open(filepath, 'w') as f:
            json.dump(state, f, indent=2)
        
        logger.info(f"💾 State saved to {filepath}")
    
    def print_status(self) -> None:
        """
        Print current trading status to console.
        """
        perf = self.get_performance_summary()
        
        print("\n" + "="*60)
        print("📊 PAPER TRADING STATUS")
        print("="*60)
        print(f"💰 Balance: ${perf['current_balance']:.2f} ({perf['total_return_pct']:+.2f}%)")
        print(f"📈 Total PnL: ${perf['total_pnl']:.2f}")
        print(f"📉 Max Drawdown: {perf['max_drawdown_pct']:.2f}%")
        print(f"")
        print(f"📊 Trades: {perf['total_trades']} total | {perf['winning_trades']}W / {perf['losing_trades']}L")
        print(f"🎯 Win Rate: {perf['win_rate']:.1f}%")
        print(f"📌 Open Positions: {perf['open_positions']}")
        
        if self.open_positions:
            print("\n📌 OPEN POSITIONS:")
            for pos in self.open_positions:
                print(f"   {pos}")
        
        print("="*60 + "\n")
