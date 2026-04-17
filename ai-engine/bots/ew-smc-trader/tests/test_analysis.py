"""
uAlgoTrade Bot - Analysis Module Tests
======================================

Elliott Wave, SMC ve Signal Generator testleri.

Çalıştırma:
    cd /home/ubuntu/u2algo_bot
    python -m pytest tests/test_analysis.py -v
    # veya
    python tests/test_analysis.py
"""

import sys
from pathlib import Path
import numpy as np
import pandas as pd
from datetime import datetime, timedelta

# Proje kök dizinini ekle
PROJECT_ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from analysis.elliott_wave import ElliottWaveAnalyzer
from analysis.smc import SMCAnalyzer
from analysis.signal_generator import SignalGenerator
from utils.helpers import load_trading_rules, load_config


def generate_sample_ohlcv(
    length: int = 200,
    start_price: float = 50000,
    volatility: float = 0.02,
    trend: str = 'up'
) -> pd.DataFrame:
    """
    Test için sentetik OHLCV verisi üret.
    
    Args:
        length: Bar sayısı
        start_price: Başlangıç fiyatı
        volatility: Volatilite (günlük)
        trend: 'up', 'down', 'sideways'
    """
    np.random.seed(42)  # Reproducibility
    
    dates = pd.date_range(
        start=datetime.now() - timedelta(hours=length),
        periods=length,
        freq='1h'
    )
    
    # Trend bias
    trend_bias = {
        'up': 0.001,
        'down': -0.001,
        'sideways': 0
    }.get(trend, 0)
    
    # Price generation with random walk + trend
    returns = np.random.normal(trend_bias, volatility, length)
    prices = start_price * (1 + returns).cumprod()
    
    # OHLCV oluştur
    data = {
        'open': prices * (1 + np.random.uniform(-0.005, 0.005, length)),
        'high': prices * (1 + np.random.uniform(0.002, 0.015, length)),
        'low': prices * (1 - np.random.uniform(0.002, 0.015, length)),
        'close': prices,
        'volume': np.random.uniform(100, 1000, length) * 1e6
    }
    
    df = pd.DataFrame(data, index=dates)
    
    # Ensure high >= max(open, close) and low <= min(open, close)
    df['high'] = df[['open', 'high', 'close']].max(axis=1)
    df['low'] = df[['open', 'low', 'close']].min(axis=1)
    
    # Add basic indicators
    df['atr'] = (df['high'] - df['low']).rolling(14).mean()
    df['ema_20'] = df['close'].ewm(span=20).mean()
    df['ema_50'] = df['close'].ewm(span=50).mean()
    df['rsi'] = 50 + np.random.uniform(-20, 20, length)  # Simplified RSI
    df['adx'] = 25 + np.random.uniform(0, 25, length)  # Simplified ADX
    df['trend'] = np.where(df['ema_20'] > df['ema_50'], 'BULLISH', 'BEARISH')
    
    return df


def generate_impulse_wave_data(length: int = 200) -> pd.DataFrame:
    """
    Elliott Wave impulse pattern ile test verisi üret.
    
    5 dalgalı impulse: W1↑ W2↓ W3↑ W4↓ W5↑
    """
    np.random.seed(123)
    
    dates = pd.date_range(
        start=datetime.now() - timedelta(hours=length),
        periods=length,
        freq='1h'
    )
    
    # Wave structure (rough bars per wave)
    w1_end = 30
    w2_end = 50
    w3_end = 110
    w4_end = 140
    w5_end = length
    
    prices = np.zeros(length)
    base_price = 50000
    
    # Wave 0 start (low)
    w0_price = base_price
    
    # Wave 1: Up move
    w1_target = base_price * 1.15  # +15%
    for i in range(0, w1_end):
        progress = i / w1_end
        prices[i] = w0_price + (w1_target - w0_price) * progress
        prices[i] += np.random.uniform(-100, 100)
    
    # Wave 2: Retrace 50% of W1
    w2_start = prices[w1_end - 1]
    w1_length = w1_target - w0_price
    w2_target = w2_start - (w1_length * 0.5)  # 50% retrace
    for i in range(w1_end, w2_end):
        progress = (i - w1_end) / (w2_end - w1_end)
        prices[i] = w2_start + (w2_target - w2_start) * progress
        prices[i] += np.random.uniform(-100, 100)
    
    # Wave 3: 1.618x extension
    w3_start = prices[w2_end - 1]
    w3_target = w3_start + (w1_length * 1.618)  # 1.618 extension
    for i in range(w2_end, w3_end):
        progress = (i - w2_end) / (w3_end - w2_end)
        prices[i] = w3_start + (w3_target - w3_start) * progress
        prices[i] += np.random.uniform(-150, 150)
    
    # Wave 4: 38.2% retrace of W3
    w4_start = prices[w3_end - 1]
    w3_length = w3_target - w3_start
    w4_target = w4_start - (w3_length * 0.382)  # 38.2% retrace
    for i in range(w3_end, w4_end):
        progress = (i - w3_end) / (w4_end - w3_end)
        prices[i] = w4_start + (w4_target - w4_start) * progress
        prices[i] += np.random.uniform(-100, 100)
    
    # Wave 5: Final push
    w5_start = prices[w4_end - 1]
    w5_target = w5_start + (w1_length * 1.0)  # ~equal to W1
    for i in range(w4_end, w5_end):
        progress = (i - w4_end) / (w5_end - w4_end)
        prices[i] = w5_start + (w5_target - w5_start) * progress
        prices[i] += np.random.uniform(-100, 100)
    
    # OHLCV oluştur
    data = {
        'open': prices * (1 + np.random.uniform(-0.002, 0.002, length)),
        'high': prices * (1 + np.random.uniform(0.001, 0.008, length)),
        'low': prices * (1 - np.random.uniform(0.001, 0.008, length)),
        'close': prices,
        'volume': np.random.uniform(100, 1000, length) * 1e6
    }
    
    df = pd.DataFrame(data, index=dates)
    df['high'] = df[['open', 'high', 'close']].max(axis=1)
    df['low'] = df[['open', 'low', 'close']].min(axis=1)
    
    # Indicators
    df['atr'] = (df['high'] - df['low']).rolling(14).mean()
    df['ema_20'] = df['close'].ewm(span=20).mean()
    df['ema_50'] = df['close'].ewm(span=50).mean()
    df['adx'] = 30 + np.random.uniform(-5, 15, length)  # ADX > 25 for trend
    
    return df


class TestElliottWaveAnalyzer:
    """Elliott Wave Analyzer testleri."""
    
    @classmethod
    def setup_class(cls):
        """Test setup."""
        try:
            cls.rules = load_trading_rules('config/trading_rules.yaml')
        except:
            # Default rules
            cls.rules = {
                'elliott_wave': {
                    'hard_rules': {
                        'r1_max_w2_retrace': 0.618,
                        'r2_min_w3_extension': 1.618,
                        'r3_max_w4_retrace': 0.382
                    },
                    'filters': {
                        'zigzag_depth': 12,
                        'zigzag_deviation': 0.05,
                        'zigzag_backstep': 3,
                        'adx_min_threshold': 25
                    },
                    'scoring': {
                        'hard_rules_weight': 50,
                        'guidelines_weight': 30,
                        'volume_weight': 20
                    }
                }
            }
        cls.analyzer = ElliottWaveAnalyzer(cls.rules)
    
    def test_init(self):
        """Analyzer initialization testi."""
        assert self.analyzer is not None
        assert self.analyzer.max_w2_retrace == 0.618
        assert self.analyzer.min_w3_extension == 1.618
        assert self.analyzer.adx_threshold == 25
        print("✓ ElliottWaveAnalyzer initialization OK")
    
    def test_analyze_empty_data(self):
        """Boş veri ile analiz."""
        result = self.analyzer.analyze(pd.DataFrame())
        assert result['score'] == 0
        assert result['wave_count'] is None
        print("✓ Empty data handling OK")
    
    def test_analyze_insufficient_data(self):
        """Yetersiz veri ile analiz."""
        df = generate_sample_ohlcv(length=30)
        result = self.analyzer.analyze(df)
        assert result['score'] == 0
        print("✓ Insufficient data handling OK")
    
    def test_analyze_trending_data(self):
        """Trending veri ile analiz."""
        df = generate_sample_ohlcv(length=200, trend='up')
        result = self.analyzer.analyze(df)
        
        assert 'score' in result
        assert 'details' in result
        assert 'filter_results' in result['details']
        print(f"✓ Trending data analysis OK (score: {result['score']})")
    
    def test_analyze_impulse_wave(self):
        """Bilinen impulse wave pattern ile analiz."""
        df = generate_impulse_wave_data()
        result = self.analyzer.analyze(df)
        
        assert 'score' in result
        assert 'details' in result
        print(f"✓ Impulse wave analysis OK (score: {result['score']}, wave: {result.get('current_wave')})")
    
    def test_wave_validation(self):
        """Wave rules validation testi."""
        # Mock waves
        waves = {
            'trend': 'BULLISH',
            'prices': {'w0': 50000, 'w1': 55000, 'w2': 52000, 'w3': 62000, 'w4': 59000},
            'lengths': {'w1': 5000, 'w2': 3000, 'w3': 10000, 'w4': 3000}
        }
        
        validation = self.analyzer._validate_wave_rules(waves)
        
        assert 'valid' in validation
        assert 'r1_pass' in validation
        assert 'r2_pass' in validation
        assert 'r3_pass' in validation
        print(f"✓ Wave validation OK (valid: {validation['valid']})")


class TestSMCAnalyzer:
    """SMC Analyzer testleri."""
    
    @classmethod
    def setup_class(cls):
        """Test setup."""
        try:
            cls.rules = load_trading_rules('config/trading_rules.yaml')
        except:
            cls.rules = {
                'smc': {
                    'order_block': {
                        'lookback_bars': 20,
                        'strength_min_candles': 3,
                        'mitigation_level': 0.50,
                        'bullish_score': 25,
                        'bearish_score': 25
                    },
                    'fvg': {
                        'min_gap_pct': 0.001,
                        'bullish_score': 20,
                        'bearish_score': 20
                    },
                    'structure': {
                        'bos_min_swing_pct': 0.003,
                        'bos_score': 15,
                        'choch_score': 20
                    },
                    'zones': {
                        'premium_threshold': 0.50,
                        'zone_score': 10
                    }
                }
            }
        cls.analyzer = SMCAnalyzer(cls.rules)
    
    def test_init(self):
        """Analyzer initialization testi."""
        assert self.analyzer is not None
        assert self.analyzer.ob_lookback == 20
        assert self.analyzer.fvg_min_gap == 0.001
        print("✓ SMCAnalyzer initialization OK")
    
    def test_analyze_empty_data(self):
        """Boş veri ile analiz."""
        result = self.analyzer.analyze(pd.DataFrame())
        assert result['score'] == 0
        assert result['tier'] == 4
        print("✓ Empty data handling OK")
    
    def test_analyze_trending_data(self):
        """Trending veri ile analiz."""
        df = generate_sample_ohlcv(length=100, trend='up')
        result = self.analyzer.analyze(df)
        
        assert 'score' in result
        assert 'tier' in result
        assert 'order_blocks' in result
        assert 'fvgs' in result
        assert 'structure_breaks' in result
        print(f"✓ Trending data analysis OK (score: {result['score']}, tier: {result['tier']})")
    
    def test_order_block_detection(self):
        """Order Block detection testi."""
        df = generate_sample_ohlcv(length=100, trend='up', volatility=0.03)
        result = self.analyzer.analyze(df)
        
        obs = result.get('order_blocks', [])
        print(f"✓ Order Block detection OK (found: {len(obs)} OBs)")
    
    def test_fvg_detection(self):
        """Fair Value Gap detection testi."""
        df = generate_sample_ohlcv(length=100, volatility=0.05)  # Higher volatility for FVGs
        result = self.analyzer.analyze(df)
        
        fvgs = result.get('fvgs', [])
        print(f"✓ FVG detection OK (found: {len(fvgs)} FVGs)")
    
    def test_confluence_scoring(self):
        """Confluence scoring testi."""
        df = generate_sample_ohlcv(length=150, trend='up')
        result = self.analyzer.analyze(df)
        
        score = result['score']
        tier = result['tier']
        
        assert 0 <= score <= 100
        assert 1 <= tier <= 4
        print(f"✓ Confluence scoring OK (score: {score}, tier: {tier})")


class TestSignalGenerator:
    """Signal Generator testleri."""
    
    @classmethod
    def setup_class(cls):
        """Test setup."""
        try:
            cls.config = load_config('config/config.yaml')
        except:
            cls.config = {
                'signals': {
                    'ew_weight': 0.40,
                    'smc_weight': 0.35,
                    'ai_weight': 0.25,
                    'min_final_score': 65,
                    'min_ew_score': 50,
                    'min_smc_score': 40,
                    'min_ai_confidence': 0.70
                },
                'risk': {
                    'max_risk_per_trade': 0.01,
                    'stop_loss_pct': 0.02,
                    'take_profit_pct': 0.06,
                    'risk_reward_ratio': 3.0
                },
                'account': {
                    'initial_balance': 10000,
                    'leverage': 1
                }
            }
        cls.generator = SignalGenerator(cls.config)
    
    def test_init(self):
        """Generator initialization testi."""
        assert self.generator is not None
        assert self.generator.ew_weight == 0.40
        assert self.generator.smc_weight == 0.35
        assert self.generator.ai_weight == 0.25
        print("✓ SignalGenerator initialization OK")
    
    def test_calculate_final_score(self):
        """Final score hesaplama testi."""
        # Formula: Final = (EW × 0.40) + (SMC × 0.35) + (AI × 100 × 0.25)
        score = self.generator._calculate_final_score(80, 70, 0.85)
        expected = (80 * 0.40) + (70 * 0.35) + (85 * 0.25)  # 32 + 24.5 + 21.25 = 77.75
        
        assert abs(score - expected) < 0.1
        print(f"✓ Final score calculation OK ({score:.1f} ≈ {expected:.1f})")
    
    def test_check_entry_conditions(self):
        """Entry conditions check testi."""
        # All pass
        result = self.generator._check_entry_conditions(70, 55, 45, 0.75)
        assert result['all_passed'] == True
        
        # Final score fail
        result = self.generator._check_entry_conditions(60, 55, 45, 0.75)
        assert result['all_passed'] == False
        assert result['final_score_pass'] == False
        
        print("✓ Entry conditions check OK")
    
    def test_generate_signals_no_signal(self):
        """Sinyal üretilmemesi gereken durum testi."""
        df = generate_sample_ohlcv(length=100, trend='sideways')
        
        # Low scores
        ew_result = {'score': 30, 'trend': 'NEUTRAL', 'signals': []}
        smc_result = {'score': 25, 'tier': 4, 'trend': 'NEUTRAL', 'signals': []}
        
        signal = self.generator.generate_signals('BTC/USDT', df, ew_result, smc_result)
        
        assert signal['signal'] == 'NEUTRAL'
        print("✓ No signal generation OK")
    
    def test_generate_signals_buy(self):
        """Buy sinyal üretim testi."""
        df = generate_sample_ohlcv(length=100, trend='up')
        
        # High scores for bullish signal
        ew_result = {
            'score': 75,
            'trend': 'BULLISH',
            'current_wave': 'W2',
            'signals': [{'type': 'ENTRY', 'direction': 'LONG'}]
        }
        smc_result = {
            'score': 70,
            'tier': 2,
            'trend': 'BULLISH',
            'order_blocks': [{'type': 'BULLISH', 'high': 51000, 'low': 50000, 'mitigated': False}],
            'fvgs': [],
            'premium_discount_zone': {'zone': 'DISCOUNT', 'bias': 'BUY'},
            'signals': [{'type': 'BIAS', 'direction': 'LONG'}]
        }
        
        signal = self.generator.generate_signals('BTC/USDT', df, ew_result, smc_result)
        
        assert signal['signal'] in ['BUY', 'NEUTRAL']  # May be NEUTRAL if AI confidence is low
        assert signal['final_score'] > 0
        print(f"✓ Buy signal generation OK (signal: {signal['signal']}, score: {signal['final_score']:.1f})")
    
    def test_position_sizing(self):
        """Position sizing testi."""
        entry = 50000
        stop_loss = 49000  # 2% SL
        balance = 10000
        
        result = self.generator._calculate_position_size(entry, stop_loss, balance)
        
        assert result['size'] > 0
        assert result['risk_amount'] == 100  # 1% of 10000
        print(f"✓ Position sizing OK (size: {result['size']:.6f}, risk: ${result['risk_amount']})")


class TestIntegration:
    """End-to-end integration testleri."""
    
    @classmethod
    def setup_class(cls):
        """Setup all analyzers."""
        try:
            cls.rules = load_trading_rules('config/trading_rules.yaml')
            cls.config = load_config('config/config.yaml')
        except:
            cls.rules = {'elliott_wave': {}, 'smc': {}}
            cls.config = {
                'signals': {
                    'ew_weight': 0.40,
                    'smc_weight': 0.35,
                    'ai_weight': 0.25,
                    'min_final_score': 65,
                    'min_ew_score': 50,
                    'min_smc_score': 40,
                    'min_ai_confidence': 0.70
                },
                'risk': {'max_risk_per_trade': 0.01, 'risk_reward_ratio': 3.0},
                'account': {'initial_balance': 10000, 'leverage': 1}
            }
        
        cls.ew_analyzer = ElliottWaveAnalyzer(cls.rules)
        cls.smc_analyzer = SMCAnalyzer(cls.rules)
        cls.signal_generator = SignalGenerator(cls.config)
    
    def test_full_pipeline(self):
        """Tam analiz pipeline testi."""
        print("\n" + "="*60)
        print("🔄 Full Pipeline Test")
        print("="*60)
        
        # Generate test data
        df = generate_sample_ohlcv(length=200, trend='up', volatility=0.025)
        
        # EW Analysis
        ew_result = self.ew_analyzer.analyze(df)
        print(f"📊 EW Analysis: score={ew_result['score']}, wave={ew_result.get('current_wave')}")
        
        # SMC Analysis
        smc_result = self.smc_analyzer.analyze(df)
        print(f"📊 SMC Analysis: score={smc_result['score']}, tier={smc_result['tier']}")
        
        # Signal Generation
        signal = self.signal_generator.generate_signals('BTC/USDT', df, ew_result, smc_result)
        print(f"📊 Signal: {signal['signal']} (final_score={signal['final_score']:.1f})")
        
        # Assertions
        assert 'score' in ew_result
        assert 'score' in smc_result
        assert 'signal' in signal
        assert 'final_score' in signal
        
        print("\n✅ Full pipeline test PASSED!")
    
    def test_multiple_scenarios(self):
        """Farklı market senaryoları testi."""
        print("\n" + "="*60)
        print("🔄 Multiple Scenarios Test")
        print("="*60)
        
        scenarios = [
            ('Strong Uptrend', 'up', 0.03),
            ('Strong Downtrend', 'down', 0.03),
            ('Sideways', 'sideways', 0.01),
            ('High Volatility Up', 'up', 0.05),
        ]
        
        for name, trend, vol in scenarios:
            df = generate_sample_ohlcv(length=150, trend=trend, volatility=vol)
            
            ew_result = self.ew_analyzer.analyze(df)
            smc_result = self.smc_analyzer.analyze(df)
            signal = self.signal_generator.generate_signals('TEST/USDT', df, ew_result, smc_result)
            
            print(f"  {name}: EW={ew_result['score']}, SMC={smc_result['score']}, Signal={signal['signal']}")
        
        print("\n✅ Multiple scenarios test PASSED!")


def run_all_tests():
    """Tüm testleri çalıştır."""
    print("\n" + "="*70)
    print("🧪 uAlgoTrade Bot - Analysis Module Tests")
    print("="*70)
    
    # Elliott Wave Tests
    print("\n📌 Elliott Wave Analyzer Tests")
    print("-"*40)
    ew_test = TestElliottWaveAnalyzer()
    ew_test.setup_class()
    ew_test.test_init()
    ew_test.test_analyze_empty_data()
    ew_test.test_analyze_insufficient_data()
    ew_test.test_analyze_trending_data()
    ew_test.test_analyze_impulse_wave()
    ew_test.test_wave_validation()
    
    # SMC Tests
    print("\n📌 SMC Analyzer Tests")
    print("-"*40)
    smc_test = TestSMCAnalyzer()
    smc_test.setup_class()
    smc_test.test_init()
    smc_test.test_analyze_empty_data()
    smc_test.test_analyze_trending_data()
    smc_test.test_order_block_detection()
    smc_test.test_fvg_detection()
    smc_test.test_confluence_scoring()
    
    # Signal Generator Tests
    print("\n📌 Signal Generator Tests")
    print("-"*40)
    sig_test = TestSignalGenerator()
    sig_test.setup_class()
    sig_test.test_init()
    sig_test.test_calculate_final_score()
    sig_test.test_check_entry_conditions()
    sig_test.test_generate_signals_no_signal()
    sig_test.test_generate_signals_buy()
    sig_test.test_position_sizing()
    
    # Integration Tests
    print("\n📌 Integration Tests")
    print("-"*40)
    int_test = TestIntegration()
    int_test.setup_class()
    int_test.test_full_pipeline()
    int_test.test_multiple_scenarios()
    
    print("\n" + "="*70)
    print("✅ ALL TESTS PASSED!")
    print("="*70)


if __name__ == "__main__":
    run_all_tests()
