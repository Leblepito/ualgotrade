#!/usr/bin/env python3
"""
Test suite for trading module.

Tests for Position, RiskManager, and PaperTrader classes.
"""

import sys
from pathlib import Path
import pytest
from datetime import datetime, timedelta
import numpy as np
import pandas as pd

# Add project root to path
PROJECT_ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from trading.position import Position, PositionSide, PositionStatus
from trading.risk_manager import RiskManager
from trading.paper_trader import PaperTrader
from utils.helpers import load_config


# ============================================================================
# Test Fixtures
# ============================================================================

@pytest.fixture
def sample_config():
    """Sample configuration for testing."""
    return {
        'trading': {
            'mode': 'paper',
            'symbols': ['BTC/USDT', 'ETH/USDT'],
            'timeframe': '1h',
            'analysis_interval_seconds': 60
        },
        'account': {
            'initial_balance': 10000.0,
            'currency': 'USDT',
            'leverage': 1
        },
        'risk': {
            'max_open_positions': 3,
            'max_daily_loss_pct': 5.0,
            'max_position_size_pct': 2.0,
            'stop_loss_pct': 2.0,
            'take_profit_pct': 6.0,
            'risk_per_trade_pct': 2.0,
            'max_leverage': 1
        },
        'signals': {
            'min_final_score': 65,
            'min_ew_score': 50,
            'min_smc_score': 40,
            'min_ai_confidence': 0.70
        }
    }


@pytest.fixture
def sample_signal():
    """Sample trading signal for testing."""
    return {
        'symbol': 'BTC/USDT',
        'timestamp': datetime.now(),
        'signal': 'BUY',
        'final_score': 75.0,
        'ew_score': 70.0,
        'smc_score': 65.0,
        'ai_confidence': 0.85,
        'entry_price': 50000.0,
        'stop_loss': 49000.0,
        'take_profit': 53000.0,
        'position_size': 0.02
    }


class MockExchange:
    """Mock exchange for testing."""
    
    def __init__(self):
        self.prices = {
            'BTC/USDT': 50000.0,
            'ETH/USDT': 3000.0
        }
    
    def fetch_ticker(self, symbol):
        return {
            'symbol': symbol,
            'last': self.prices.get(symbol, 50000.0),
            'bid': self.prices.get(symbol, 50000.0) - 10,
            'ask': self.prices.get(symbol, 50000.0) + 10
        }
    
    def set_price(self, symbol, price):
        self.prices[symbol] = price


# ============================================================================
# Test Position Class
# ============================================================================

class TestPosition:
    """Tests for Position class."""
    
    def test_position_creation(self):
        """Test position creation."""
        position = Position(
            id='TEST_001',
            symbol='BTC/USDT',
            side=PositionSide.LONG,
            entry_price=50000.0,
            size=0.1,
            stop_loss=49000.0,
            take_profit=53000.0,
            entry_time=datetime.now()
        )
        
        assert position.id == 'TEST_001'
        assert position.symbol == 'BTC/USDT'
        assert position.side == PositionSide.LONG
        assert position.entry_price == 50000.0
        assert position.size == 0.1
        assert position.status == PositionStatus.OPEN
        assert position.pnl == 0.0
    
    def test_long_pnl_calculation_profit(self):
        """Test PnL calculation for LONG position in profit."""
        position = Position(
            id='TEST_002',
            symbol='BTC/USDT',
            side=PositionSide.LONG,
            entry_price=50000.0,
            size=0.1,
            stop_loss=49000.0,
            take_profit=53000.0,
            entry_time=datetime.now()
        )
        
        # Price goes up
        position.update_pnl(51000.0)
        
        expected_pnl = (51000.0 - 50000.0) * 0.1  # $100
        expected_pct = ((51000.0 - 50000.0) / 50000.0) * 100  # 2%
        
        assert position.pnl == pytest.approx(expected_pnl, 0.01)
        assert position.pnl_pct == pytest.approx(expected_pct, 0.01)
    
    def test_long_pnl_calculation_loss(self):
        """Test PnL calculation for LONG position in loss."""
        position = Position(
            id='TEST_003',
            symbol='BTC/USDT',
            side=PositionSide.LONG,
            entry_price=50000.0,
            size=0.1,
            stop_loss=49000.0,
            take_profit=53000.0,
            entry_time=datetime.now()
        )
        
        # Price goes down
        position.update_pnl(49500.0)
        
        expected_pnl = (49500.0 - 50000.0) * 0.1  # -$50
        
        assert position.pnl == pytest.approx(expected_pnl, 0.01)
        assert position.pnl < 0
    
    def test_short_pnl_calculation_profit(self):
        """Test PnL calculation for SHORT position in profit."""
        position = Position(
            id='TEST_004',
            symbol='BTC/USDT',
            side=PositionSide.SHORT,
            entry_price=50000.0,
            size=0.1,
            stop_loss=51000.0,
            take_profit=47000.0,
            entry_time=datetime.now()
        )
        
        # Price goes down (profit for short)
        position.update_pnl(49000.0)
        
        expected_pnl = (50000.0 - 49000.0) * 0.1  # $100
        
        assert position.pnl == pytest.approx(expected_pnl, 0.01)
        assert position.pnl > 0
    
    def test_short_pnl_calculation_loss(self):
        """Test PnL calculation for SHORT position in loss."""
        position = Position(
            id='TEST_005',
            symbol='BTC/USDT',
            side=PositionSide.SHORT,
            entry_price=50000.0,
            size=0.1,
            stop_loss=51000.0,
            take_profit=47000.0,
            entry_time=datetime.now()
        )
        
        # Price goes up (loss for short)
        position.update_pnl(50500.0)
        
        expected_pnl = (50000.0 - 50500.0) * 0.1  # -$50
        
        assert position.pnl == pytest.approx(expected_pnl, 0.01)
        assert position.pnl < 0
    
    def test_check_exit_conditions_long_sl(self):
        """Test SL trigger for LONG position."""
        position = Position(
            id='TEST_006',
            symbol='BTC/USDT',
            side=PositionSide.LONG,
            entry_price=50000.0,
            size=0.1,
            stop_loss=49000.0,
            take_profit=53000.0,
            entry_time=datetime.now()
        )
        
        # Price above SL
        assert position.check_exit_conditions(49500.0) is None
        
        # Price at SL
        assert position.check_exit_conditions(49000.0) == 'SL'
        
        # Price below SL
        assert position.check_exit_conditions(48500.0) == 'SL'
    
    def test_check_exit_conditions_long_tp(self):
        """Test TP trigger for LONG position."""
        position = Position(
            id='TEST_007',
            symbol='BTC/USDT',
            side=PositionSide.LONG,
            entry_price=50000.0,
            size=0.1,
            stop_loss=49000.0,
            take_profit=53000.0,
            entry_time=datetime.now()
        )
        
        # Price below TP
        assert position.check_exit_conditions(52500.0) is None
        
        # Price at TP
        assert position.check_exit_conditions(53000.0) == 'TP'
        
        # Price above TP
        assert position.check_exit_conditions(54000.0) == 'TP'
    
    def test_check_exit_conditions_short_sl(self):
        """Test SL trigger for SHORT position."""
        position = Position(
            id='TEST_008',
            symbol='BTC/USDT',
            side=PositionSide.SHORT,
            entry_price=50000.0,
            size=0.1,
            stop_loss=51000.0,
            take_profit=47000.0,
            entry_time=datetime.now()
        )
        
        # Price below SL
        assert position.check_exit_conditions(50500.0) is None
        
        # Price at SL
        assert position.check_exit_conditions(51000.0) == 'SL'
        
        # Price above SL
        assert position.check_exit_conditions(52000.0) == 'SL'
    
    def test_check_exit_conditions_short_tp(self):
        """Test TP trigger for SHORT position."""
        position = Position(
            id='TEST_009',
            symbol='BTC/USDT',
            side=PositionSide.SHORT,
            entry_price=50000.0,
            size=0.1,
            stop_loss=51000.0,
            take_profit=47000.0,
            entry_time=datetime.now()
        )
        
        # Price above TP
        assert position.check_exit_conditions(48000.0) is None
        
        # Price at TP
        assert position.check_exit_conditions(47000.0) == 'TP'
        
        # Price below TP
        assert position.check_exit_conditions(46000.0) == 'TP'
    
    def test_position_to_dict(self):
        """Test position serialization."""
        position = Position(
            id='TEST_010',
            symbol='BTC/USDT',
            side=PositionSide.LONG,
            entry_price=50000.0,
            size=0.1,
            stop_loss=49000.0,
            take_profit=53000.0,
            entry_time=datetime.now(),
            ew_score=70.0,
            smc_score=65.0
        )
        
        data = position.to_dict()
        
        assert data['id'] == 'TEST_010'
        assert data['symbol'] == 'BTC/USDT'
        assert data['side'] == 'LONG'
        assert data['entry_price'] == 50000.0
        assert 'risk_reward_ratio' in data
    
    def test_position_from_dict(self):
        """Test position deserialization."""
        data = {
            'id': 'TEST_011',
            'symbol': 'ETH/USDT',
            'side': 'SHORT',
            'entry_price': 3000.0,
            'size': 1.0,
            'stop_loss': 3100.0,
            'take_profit': 2700.0,
            'entry_time': datetime.now().isoformat(),
            'status': 'OPEN'
        }
        
        position = Position.from_dict(data)
        
        assert position.id == 'TEST_011'
        assert position.side == PositionSide.SHORT
        assert position.status == PositionStatus.OPEN
    
    def test_risk_reward_ratio(self):
        """Test risk/reward ratio calculation."""
        position = Position(
            id='TEST_012',
            symbol='BTC/USDT',
            side=PositionSide.LONG,
            entry_price=50000.0,
            size=0.1,
            stop_loss=49000.0,  # $1000 risk
            take_profit=53000.0,  # $3000 reward
            entry_time=datetime.now()
        )
        
        rr = position.get_risk_reward_ratio()
        assert rr == pytest.approx(3.0, 0.01)  # 3:1 RR


# ============================================================================
# Test RiskManager Class
# ============================================================================

class TestRiskManager:
    """Tests for RiskManager class."""
    
    def test_risk_manager_initialization(self, sample_config):
        """Test RiskManager initialization."""
        rm = RiskManager(sample_config)
        
        assert rm.max_open_positions == 3
        assert rm.max_daily_loss_pct == 5.0
        assert rm.max_position_size_pct == 2.0
    
    def test_validate_trade_success(self, sample_config, sample_signal):
        """Test trade validation - success case."""
        rm = RiskManager(sample_config)
        
        is_valid, reason = rm.validate_trade(
            signal=sample_signal,
            balance=10000.0,
            open_positions=[]
        )
        
        assert is_valid is True
        assert reason == "OK"
    
    def test_validate_trade_max_positions(self, sample_config, sample_signal):
        """Test trade rejection due to max positions."""
        rm = RiskManager(sample_config)
        
        # Create 3 open positions
        open_positions = []
        for i in range(3):
            pos = Position(
                id=f'POS_{i}',
                symbol=f'SYMBOL{i}/USDT',
                side=PositionSide.LONG,
                entry_price=50000.0,
                size=0.01,
                stop_loss=49000.0,
                take_profit=53000.0,
                entry_time=datetime.now()
            )
            open_positions.append(pos)
        
        is_valid, reason = rm.validate_trade(
            signal=sample_signal,
            balance=10000.0,
            open_positions=open_positions
        )
        
        assert is_valid is False
        assert "Max open positions" in reason
    
    def test_validate_trade_duplicate_symbol(self, sample_config, sample_signal):
        """Test trade rejection due to duplicate symbol."""
        rm = RiskManager(sample_config)
        
        # Create position with same symbol
        open_positions = [
            Position(
                id='POS_BTC',
                symbol='BTC/USDT',  # Same as signal
                side=PositionSide.LONG,
                entry_price=50000.0,
                size=0.01,
                stop_loss=49000.0,
                take_profit=53000.0,
                entry_time=datetime.now()
            )
        ]
        
        is_valid, reason = rm.validate_trade(
            signal=sample_signal,
            balance=10000.0,
            open_positions=open_positions
        )
        
        assert is_valid is False
        assert "open position for BTC/USDT" in reason
    
    def test_validate_trade_low_score(self, sample_config):
        """Test trade rejection due to low signal score."""
        rm = RiskManager(sample_config)
        
        low_score_signal = {
            'symbol': 'BTC/USDT',
            'signal': 'BUY',
            'final_score': 50.0,  # Below min_final_score of 65
            'entry_price': 50000.0,
            'stop_loss': 49000.0,
            'position_size': 0.02
        }
        
        is_valid, reason = rm.validate_trade(
            signal=low_score_signal,
            balance=10000.0,
            open_positions=[]
        )
        
        assert is_valid is False
        assert "score too low" in reason
    
    def test_calculate_position_size(self, sample_config):
        """Test position size calculation."""
        rm = RiskManager(sample_config)
        
        # 2% risk on $10,000 = $200
        # SL distance = $1000 (50000 - 49000)
        # Position size = 200 / 1000 = 0.2 BTC
        # BUT: max_position_value = 10000 * 2% * 5 = $1000
        # max_size = 1000 / 50000 = 0.02 BTC (capped)
        
        size = rm.calculate_position_size(
            balance=10000.0,
            entry_price=50000.0,
            stop_loss=49000.0
        )
        
        # Size is capped by max position value
        assert size == pytest.approx(0.02, 0.001)
    
    def test_calculate_position_size_zero_sl(self, sample_config):
        """Test position size with zero SL distance."""
        rm = RiskManager(sample_config)
        
        size = rm.calculate_position_size(
            balance=10000.0,
            entry_price=50000.0,
            stop_loss=50000.0  # Same as entry (0 distance)
        )
        
        assert size == 0.0
    
    def test_daily_loss_calculation(self, sample_config):
        """Test daily loss calculation."""
        rm = RiskManager(sample_config)
        
        today = datetime.now()
        yesterday = today - timedelta(days=1)
        
        positions = [
            # Today's losing trade
            Position(
                id='POS_1',
                symbol='BTC/USDT',
                side=PositionSide.LONG,
                entry_price=50000.0,
                size=0.1,
                stop_loss=49000.0,
                take_profit=53000.0,
                entry_time=today,
                status=PositionStatus.CLOSED,
                exit_time=today,
                pnl=-100.0
            ),
            # Yesterday's losing trade (shouldn't count)
            Position(
                id='POS_2',
                symbol='ETH/USDT',
                side=PositionSide.LONG,
                entry_price=3000.0,
                size=1.0,
                stop_loss=2900.0,
                take_profit=3300.0,
                entry_time=yesterday,
                status=PositionStatus.CLOSED,
                exit_time=yesterday,
                pnl=-50.0
            ),
            # Today's winning trade (shouldn't count as loss)
            Position(
                id='POS_3',
                symbol='SOL/USDT',
                side=PositionSide.LONG,
                entry_price=100.0,
                size=10.0,
                stop_loss=95.0,
                take_profit=115.0,
                entry_time=today,
                status=PositionStatus.CLOSED,
                exit_time=today,
                pnl=150.0
            )
        ]
        
        daily_loss = rm._calculate_daily_loss(positions)
        
        assert daily_loss == pytest.approx(100.0, 0.01)  # Only today's loss


# ============================================================================
# Test PaperTrader Class
# ============================================================================

class TestPaperTrader:
    """Tests for PaperTrader class."""
    
    def test_paper_trader_initialization(self, sample_config):
        """Test PaperTrader initialization."""
        exchange = MockExchange()
        pt = PaperTrader(sample_config, exchange)
        
        assert pt.balance == 10000.0
        assert pt.initial_balance == 10000.0
        assert len(pt.positions) == 0
        assert len(pt.open_positions) == 0
    
    def test_execute_signal_buy(self, sample_config, sample_signal):
        """Test executing a BUY signal."""
        exchange = MockExchange()
        pt = PaperTrader(sample_config, exchange)
        
        initial_balance = pt.balance
        
        position = pt.execute_signal(sample_signal)
        
        assert position is not None
        assert position.side == PositionSide.LONG
        assert position.symbol == 'BTC/USDT'
        assert len(pt.open_positions) == 1
        assert pt.total_trades == 1
        
        # Balance should decrease
        assert pt.balance < initial_balance
    
    def test_execute_signal_sell(self, sample_config):
        """Test executing a SELL signal."""
        exchange = MockExchange()
        pt = PaperTrader(sample_config, exchange)
        
        sell_signal = {
            'symbol': 'BTC/USDT',
            'timestamp': datetime.now(),
            'signal': 'SELL',
            'final_score': 75.0,
            'ew_score': 70.0,
            'smc_score': 65.0,
            'ai_confidence': 0.85,
            'entry_price': 50000.0,
            'stop_loss': 51000.0,
            'take_profit': 47000.0,
            'position_size': 0.02
        }
        
        position = pt.execute_signal(sell_signal)
        
        assert position is not None
        assert position.side == PositionSide.SHORT
    
    def test_execute_signal_neutral(self, sample_config):
        """Test executing a NEUTRAL signal (should not open position)."""
        exchange = MockExchange()
        pt = PaperTrader(sample_config, exchange)
        
        neutral_signal = {
            'symbol': 'BTC/USDT',
            'signal': 'NEUTRAL',
            'final_score': 50.0
        }
        
        position = pt.execute_signal(neutral_signal)
        
        assert position is None
        assert len(pt.open_positions) == 0
    
    def test_update_positions_sl_trigger(self, sample_config):
        """Test position update with SL trigger."""
        exchange = MockExchange()
        pt = PaperTrader(sample_config, exchange)
        
        # Open a position
        position = Position(
            id='TEST_SL',
            symbol='BTC/USDT',
            side=PositionSide.LONG,
            entry_price=50000.0,
            size=0.1,
            stop_loss=49000.0,
            take_profit=53000.0,
            entry_time=datetime.now()
        )
        
        pt.positions.append(position)
        pt.open_positions.append(position)
        pt.balance -= position.entry_price * position.size
        
        # Set price below SL
        exchange.set_price('BTC/USDT', 48500.0)
        
        closed = pt.update_positions()
        
        assert len(closed) == 1
        assert closed[0].exit_reason == 'SL'
        assert closed[0].status == PositionStatus.CLOSED
        assert len(pt.open_positions) == 0
    
    def test_update_positions_tp_trigger(self, sample_config):
        """Test position update with TP trigger."""
        exchange = MockExchange()
        pt = PaperTrader(sample_config, exchange)
        
        # Open a position
        position = Position(
            id='TEST_TP',
            symbol='BTC/USDT',
            side=PositionSide.LONG,
            entry_price=50000.0,
            size=0.1,
            stop_loss=49000.0,
            take_profit=53000.0,
            entry_time=datetime.now()
        )
        
        pt.positions.append(position)
        pt.open_positions.append(position)
        pt.balance -= position.entry_price * position.size
        
        # Set price above TP
        exchange.set_price('BTC/USDT', 54000.0)
        
        closed = pt.update_positions()
        
        assert len(closed) == 1
        assert closed[0].exit_reason == 'TP'
        assert closed[0].pnl > 0
        assert pt.winning_trades == 1
    
    def test_performance_summary(self, sample_config):
        """Test performance summary calculation."""
        exchange = MockExchange()
        pt = PaperTrader(sample_config, exchange)
        
        # Simulate some trades
        pt.winning_trades = 7
        pt.losing_trades = 3
        pt.total_trades = 10
        pt.total_pnl = 500.0
        pt.balance = 10500.0
        
        perf = pt.get_performance_summary()
        
        assert perf['total_trades'] == 10
        assert perf['win_rate'] == 70.0
        assert perf['total_pnl'] == 500.0
        assert perf['total_return_pct'] == pytest.approx(5.0, 0.1)
    
    def test_close_all_positions(self, sample_config):
        """Test closing all positions."""
        exchange = MockExchange()
        pt = PaperTrader(sample_config, exchange)
        
        # Create some open positions
        for i in range(2):
            pos = Position(
                id=f'POS_{i}',
                symbol='BTC/USDT',
                side=PositionSide.LONG,
                entry_price=50000.0,
                size=0.1,
                stop_loss=49000.0,
                take_profit=53000.0,
                entry_time=datetime.now()
            )
            pt.positions.append(pos)
            pt.open_positions.append(pos)
        
        closed_count = pt.close_all_positions('MANUAL')
        
        assert closed_count == 2
        assert len(pt.open_positions) == 0


# ============================================================================
# Integration Tests
# ============================================================================

class TestIntegration:
    """Integration tests for the trading module."""
    
    def test_full_trading_cycle(self, sample_config, sample_signal):
        """Test a complete trading cycle: open, update, close."""
        exchange = MockExchange()
        pt = PaperTrader(sample_config, exchange)
        
        initial_balance = pt.balance
        
        # 1. Open position
        position = pt.execute_signal(sample_signal)
        assert position is not None
        assert pt.balance < initial_balance
        
        # 2. Update with profitable price
        exchange.set_price('BTC/USDT', 52000.0)
        pt.update_positions()
        assert pt.open_positions[0].pnl > 0
        
        # 3. Update with TP hit
        exchange.set_price('BTC/USDT', 54000.0)
        closed = pt.update_positions()
        
        assert len(closed) == 1
        assert pt.winning_trades == 1
        assert pt.total_pnl > 0
        assert pt.balance > initial_balance
    
    def test_risk_limits_enforcement(self, sample_config, sample_signal):
        """Test that risk limits are properly enforced."""
        exchange = MockExchange()
        pt = PaperTrader(sample_config, exchange)
        
        # Open max positions
        for i in range(3):
            signal = sample_signal.copy()
            signal['symbol'] = f'COIN{i}/USDT'
            pos = Position(
                id=f'POS_{i}',
                symbol=f'COIN{i}/USDT',
                side=PositionSide.LONG,
                entry_price=50000.0,
                size=0.01,
                stop_loss=49000.0,
                take_profit=53000.0,
                entry_time=datetime.now()
            )
            pt.positions.append(pos)
            pt.open_positions.append(pos)
        
        # Try to open another position - should fail
        new_signal = sample_signal.copy()
        new_signal['symbol'] = 'NEW/USDT'
        
        position = pt.execute_signal(new_signal)
        
        assert position is None  # Should be rejected
        assert len(pt.open_positions) == 3


# ============================================================================
# Run Tests
# ============================================================================

def run_all_tests():
    """Run all tests and print results."""
    print("\n" + "="*60)
    print("🧪 Running Trading Module Tests")
    print("="*60)
    
    test_classes = [
        TestPosition,
        TestRiskManager,
        TestPaperTrader,
        TestIntegration
    ]
    
    total_tests = 0
    passed_tests = 0
    failed_tests = []
    
    # Create fixtures
    sample_config = {
        'trading': {'mode': 'paper', 'symbols': ['BTC/USDT']},
        'account': {'initial_balance': 10000.0, 'currency': 'USDT'},
        'risk': {
            'max_open_positions': 3,
            'max_daily_loss_pct': 5.0,
            'max_position_size_pct': 2.0,
            'stop_loss_pct': 2.0,
            'risk_per_trade_pct': 2.0
        },
        'signals': {'min_final_score': 65}
    }
    
    sample_signal = {
        'symbol': 'BTC/USDT',
        'timestamp': datetime.now(),
        'signal': 'BUY',
        'final_score': 75.0,
        'ew_score': 70.0,
        'smc_score': 65.0,
        'ai_confidence': 0.85,
        'entry_price': 50000.0,
        'stop_loss': 49000.0,
        'take_profit': 53000.0,
        'position_size': 0.02
    }
    
    for test_class in test_classes:
        print(f"\n📋 {test_class.__name__}")
        
        instance = test_class()
        
        for method_name in dir(instance):
            if method_name.startswith('test_'):
                total_tests += 1
                try:
                    method = getattr(instance, method_name)
                    
                    # Check method signature for fixtures
                    import inspect
                    sig = inspect.signature(method)
                    params = sig.parameters
                    
                    kwargs = {}
                    if 'sample_config' in params:
                        kwargs['sample_config'] = sample_config
                    if 'sample_signal' in params:
                        kwargs['sample_signal'] = sample_signal
                    
                    method(**kwargs)
                    
                    passed_tests += 1
                    print(f"   ✅ {method_name}")
                except Exception as e:
                    failed_tests.append((test_class.__name__, method_name, str(e)))
                    print(f"   ❌ {method_name}: {e}")
    
    print("\n" + "="*60)
    print(f"🏁 Results: {passed_tests}/{total_tests} tests passed")
    
    if failed_tests:
        print(f"\n❌ Failed tests:")
        for class_name, method, error in failed_tests:
            print(f"   - {class_name}.{method}: {error}")
    else:
        print("✨ All tests passed!")
    
    print("="*60 + "\n")
    
    return len(failed_tests) == 0


if __name__ == "__main__":
    success = run_all_tests()
    sys.exit(0 if success else 1)
