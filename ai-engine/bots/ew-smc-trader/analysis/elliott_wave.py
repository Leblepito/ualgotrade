"""
uAlgoTrade Bot - Elliott Wave Analysis Engine
=============================================

Bu modül Elliott Wave analizi yapar ve dalga sayımı ile sinyal üretir.

Kullanılan Kurallar:
- R1: Wave 2 max %61.8 retrace (hard rule)
- R2: Wave 3 min 1.618x extension (hard rule)
- R3: Wave 4 overlap yasak, max %38.2 retrace (hard rule)
- Z1: ZigZag filter (12/5%/3)
- Z2: ADX > 25 trend filtresi

Input:
    df: OHLCV DataFrame (preprocessed)
    
Output:
    {
        'score': 0-100,
        'wave_count': '1-2-3-4-5' veya None,
        'current_wave': 'W1' | 'W2' | 'W3' | 'W4' | 'W5' | None,
        'signals': [],
        'details': {}
    }

Örnek Kullanım:
    from analysis.elliott_wave import ElliottWaveAnalyzer
    analyzer = ElliottWaveAnalyzer(trading_rules)
    result = analyzer.analyze(df)
"""

from typing import Dict, List, Optional, Tuple
import numpy as np
import pandas as pd
from loguru import logger

from utils.indicators import (
    find_zigzag_pivots,
    calculate_fibonacci_levels,
    calculate_adx,
    detect_swing_points
)


class ElliottWaveAnalyzer:
    """Elliott Wave analiz motoru."""
    
    def __init__(self, config: Dict):
        """
        Initialize Elliott Wave Analyzer.
        
        Args:
            config: trading_rules.yaml'dan yüklenen config
        """
        self.config = config
        self.ew_rules = config.get('elliott_wave', {})
        
        # Hard rules
        hard_rules = self.ew_rules.get('hard_rules', {})
        self.max_w2_retrace = hard_rules.get('r1_max_w2_retrace', 0.618)
        self.min_w3_extension = hard_rules.get('r2_min_w3_extension', 1.618)
        self.max_w4_retrace = hard_rules.get('r3_max_w4_retrace', 0.382)
        
        # Filters
        filters = self.ew_rules.get('filters', {})
        self.zigzag_depth = filters.get('zigzag_depth', 12)
        self.zigzag_deviation = filters.get('zigzag_deviation', 0.05)
        self.zigzag_backstep = filters.get('zigzag_backstep', 3)
        self.adx_threshold = filters.get('adx_min_threshold', 25)
        self.min_bars_between = filters.get('min_bars_between', 3)
        
        # Scoring weights
        scoring = self.ew_rules.get('scoring', {})
        self.hard_rules_weight = scoring.get('hard_rules_weight', 50)
        self.guidelines_weight = scoring.get('guidelines_weight', 30)
        self.volume_weight = scoring.get('volume_weight', 20)
        
        logger.debug("ElliottWaveAnalyzer initialized")

    def analyze(self, df: pd.DataFrame) -> Dict:
        """
        Elliott Wave analizi yap.
        
        Args:
            df: OHLCV DataFrame (indikatörler ile)
            
        Returns:
            Analiz sonucu dict
        """
        result = {
            'score': 0,
            'wave_count': None,
            'current_wave': None,
            'trend': 'NEUTRAL',
            'signals': [],
            'details': {
                'pivots': [],
                'waves': [],
                'rule_validations': {},
                'filter_results': {}
            }
        }
        
        if df is None or len(df) < 50:
            logger.warning("Insufficient data for Elliott Wave analysis")
            return result
        
        try:
            # 1. Filtreleri uygula
            filter_results = self._apply_filters(df)
            result['details']['filter_results'] = filter_results
            
            if not filter_results.get('adx_pass', False):
                logger.debug(f"ADX filter failed: {filter_results.get('adx_value', 0):.1f} < {self.adx_threshold}")
                result['details']['reason'] = 'ADX trend filter failed'
                return result
            
            # 2. Pivot noktalarını bul (ZigZag)
            pivots = self._detect_pivots(df)
            result['details']['pivots'] = pivots
            
            if len(pivots) < 5:
                logger.debug(f"Insufficient pivots for wave analysis: {len(pivots)}")
                result['details']['reason'] = f'Need at least 5 pivots, found {len(pivots)}'
                return result
            
            # 3. Dalga yapısını tespit et
            waves = self._detect_waves(df, pivots)
            result['details']['waves'] = waves
            
            if not waves:
                logger.debug("No valid wave structure found")
                result['details']['reason'] = 'No valid wave structure detected'
                return result
            
            # 4. Dalga kurallarını doğrula
            validation = self._validate_wave_rules(waves)
            result['details']['rule_validations'] = validation
            
            # 5. Skor hesapla
            score = self._calculate_score(waves, validation, filter_results)
            result['score'] = score
            
            # 6. Dalga bilgilerini ekle
            if validation.get('valid', False):
                result['wave_count'] = waves.get('count', None)
                result['current_wave'] = waves.get('current_wave', None)
                result['trend'] = waves.get('trend', 'NEUTRAL')
            
            # 7. Sinyalleri üret
            signals = self._generate_wave_signals(waves, validation, df)
            result['signals'] = signals
            
            logger.debug(f"Elliott Wave analysis complete: score={score}, wave={result['current_wave']}")
            
        except Exception as e:
            logger.error(f"Elliott Wave analysis error: {e}")
            result['details']['error'] = str(e)
        
        return result

    def _detect_pivots(self, df: pd.DataFrame) -> List[Dict]:
        """ZigZag kullanarak pivot noktalarını bul."""
        pivots = find_zigzag_pivots(
            df,
            depth=self.zigzag_depth,
            deviation=self.zigzag_deviation,
            backstep=self.zigzag_backstep,
            min_bars_between=self.min_bars_between
        )
        return pivots

    def _detect_waves(self, df: pd.DataFrame, pivots: List[Dict]) -> Dict:
        """
        Pivot noktalarından dalga yapısını tespit et.
        
        Elliott Wave 5 dalgalı impulse pattern arar:
        - Uptrend: Low(W0) -> High(W1) -> Low(W2) -> High(W3) -> Low(W4) -> High(W5)
        - Downtrend: High(W0) -> Low(W1) -> High(W2) -> Low(W3) -> High(W4) -> Low(W5)
        """
        if len(pivots) < 5:
            return {}
        
        # Son 10 pivot ile çalış
        recent_pivots = pivots[-10:]
        
        # Trend yönünü belirle
        first_pivot = recent_pivots[0]
        last_pivot = recent_pivots[-1]
        
        # Uptrend veya downtrend impulse arayışı
        best_wave = None
        best_score = 0
        
        # Son 5 pivot ile wave pattern ara
        for start_idx in range(max(0, len(recent_pivots) - 6), len(recent_pivots) - 4):
            wave_pivots = recent_pivots[start_idx:start_idx + 6]
            
            if len(wave_pivots) < 5:
                continue
            
            # Uptrend check (başlangıç low ise)
            if wave_pivots[0]['type'] == 'low':
                wave_result = self._analyze_impulse_wave(wave_pivots, 'BULLISH')
                if wave_result and wave_result.get('score', 0) > best_score:
                    best_wave = wave_result
                    best_score = wave_result.get('score', 0)
            
            # Downtrend check (başlangıç high ise)
            elif wave_pivots[0]['type'] == 'high':
                wave_result = self._analyze_impulse_wave(wave_pivots, 'BEARISH')
                if wave_result and wave_result.get('score', 0) > best_score:
                    best_wave = wave_result
                    best_score = wave_result.get('score', 0)
        
        return best_wave or {}

    def _analyze_impulse_wave(self, pivots: List[Dict], trend: str) -> Optional[Dict]:
        """
        5 dalgalı impulse pattern analiz et.
        
        BULLISH: W0(low) -> W1(high) -> W2(low) -> W3(high) -> W4(low) -> W5(high)
        BEARISH: W0(high) -> W1(low) -> W2(high) -> W3(low) -> W4(high) -> W5(low)
        """
        if len(pivots) < 5:
            return None
        
        # Pivot yapısını kontrol et
        expected_alternation = ['low', 'high', 'low', 'high', 'low', 'high'] if trend == 'BULLISH' else ['high', 'low', 'high', 'low', 'high', 'low']
        
        for i, pivot in enumerate(pivots[:6]):
            if i >= len(expected_alternation):
                break
            if pivot['type'] != expected_alternation[i]:
                return None
        
        # Wave noktalarını çıkar
        w0_price = pivots[0]['price']
        w1_price = pivots[1]['price'] if len(pivots) > 1 else None
        w2_price = pivots[2]['price'] if len(pivots) > 2 else None
        w3_price = pivots[3]['price'] if len(pivots) > 3 else None
        w4_price = pivots[4]['price'] if len(pivots) > 4 else None
        w5_price = pivots[5]['price'] if len(pivots) > 5 else None
        
        if not all([w0_price, w1_price]):
            return None
        
        # Dalga uzunluklarını hesapla
        w1_length = abs(w1_price - w0_price)
        w2_length = abs(w2_price - w1_price) if w2_price else 0
        w3_length = abs(w3_price - w2_price) if w3_price and w2_price else 0
        w4_length = abs(w4_price - w3_price) if w4_price and w3_price else 0
        w5_length = abs(w5_price - w4_price) if w5_price and w4_price else 0
        
        # Kaç dalga tamamlandı?
        wave_count = '1'
        current_wave = 'W1'
        
        if w2_price:
            wave_count = '1-2'
            current_wave = 'W2'
        if w3_price:
            wave_count = '1-2-3'
            current_wave = 'W3'
        if w4_price:
            wave_count = '1-2-3-4'
            current_wave = 'W4'
        if w5_price:
            wave_count = '1-2-3-4-5'
            current_wave = 'W5_COMPLETE'
        
        return {
            'trend': trend,
            'count': wave_count,
            'current_wave': current_wave,
            'score': 50,  # Base score, will be refined by validation
            'pivots': pivots[:6],
            'lengths': {
                'w1': w1_length,
                'w2': w2_length,
                'w3': w3_length,
                'w4': w4_length,
                'w5': w5_length
            },
            'prices': {
                'w0': w0_price,
                'w1': w1_price,
                'w2': w2_price,
                'w3': w3_price,
                'w4': w4_price,
                'w5': w5_price
            }
        }

    def _validate_wave_rules(self, waves: Dict) -> Dict:
        """
        Elliott Wave hard rules'ları doğrula.
        
        R1: Wave 2 max %61.8 retrace
        R2: Wave 3 min 1.618x extension
        R3: Wave 4 overlap yasak
        """
        validation = {
            'valid': False,
            'r1_pass': False,  # W2 retrace
            'r2_pass': False,  # W3 extension
            'r3_pass': False,  # W4 overlap
            'violations': [],
            'details': {}
        }
        
        if not waves:
            return validation
        
        prices = waves.get('prices', {})
        lengths = waves.get('lengths', {})
        trend = waves.get('trend', 'BULLISH')
        
        w0 = prices.get('w0')
        w1 = prices.get('w1')
        w2 = prices.get('w2')
        w3 = prices.get('w3')
        w4 = prices.get('w4')
        
        if not all([w0, w1]):
            return validation
        
        w1_length = lengths.get('w1', 0)
        
        # R1: Wave 2 max %61.8 retrace kontrolü
        if w2 is not None and w1_length > 0:
            w2_retrace = abs(w2 - w1) / w1_length
            validation['details']['w2_retrace'] = round(w2_retrace, 3)
            
            if w2_retrace <= self.max_w2_retrace:
                validation['r1_pass'] = True
            else:
                validation['violations'].append(f"R1: W2 retrace {w2_retrace:.1%} > max {self.max_w2_retrace:.1%}")
        else:
            validation['r1_pass'] = True  # W2 yoksa pass
        
        # R2: Wave 3 min 1.618x extension kontrolü
        if w3 is not None and w1_length > 0:
            w3_extension = lengths.get('w3', 0) / w1_length
            validation['details']['w3_extension'] = round(w3_extension, 3)
            
            if w3_extension >= self.min_w3_extension:
                validation['r2_pass'] = True
            else:
                validation['violations'].append(f"R2: W3 extension {w3_extension:.3f}x < min {self.min_w3_extension}x")
        else:
            validation['r2_pass'] = True  # W3 yoksa pass
        
        # R3: Wave 4 overlap yasak kontrolü
        if w4 is not None and w1 is not None:
            if trend == 'BULLISH':
                # W4 low, W1 high'ın altına inemez
                w4_overlap = w4 < w1
            else:
                # Bearish: W4 high, W1 low'un üstüne çıkamaz
                w4_overlap = w4 > w1
            
            if not w4_overlap:
                validation['r3_pass'] = True
            else:
                validation['violations'].append("R3: W4 overlaps with W1 territory")
            
            # W4 retrace kontrolü
            if lengths.get('w3', 0) > 0:
                w4_retrace = lengths.get('w4', 0) / lengths.get('w3', 1)
                validation['details']['w4_retrace'] = round(w4_retrace, 3)
        else:
            validation['r3_pass'] = True  # W4 yoksa pass
        
        # Tüm hard rules pass mı?
        validation['valid'] = all([
            validation['r1_pass'],
            validation['r2_pass'],
            validation['r3_pass']
        ])
        
        return validation

    def _apply_filters(self, df: pd.DataFrame) -> Dict:
        """
        Z1 ve Z2 filtrelerini uygula.
        
        Z1: ZigZag parametreleri (detection'da kullanılıyor)
        Z2: ADX > 25 trend filtresi
        """
        filter_results = {
            'adx_pass': False,
            'adx_value': 0,
            'trend_direction': 'SIDEWAYS'
        }
        
        try:
            # ADX hesapla
            if 'adx' in df.columns:
                adx_value = df['adx'].iloc[-1]
            else:
                adx, plus_di, minus_di = calculate_adx(df)
                adx_value = adx.iloc[-1]
                filter_results['plus_di'] = float(plus_di.iloc[-1])
                filter_results['minus_di'] = float(minus_di.iloc[-1])
            
            filter_results['adx_value'] = float(adx_value)
            filter_results['adx_pass'] = adx_value >= self.adx_threshold
            
            # Trend yönü
            if filter_results.get('plus_di', 0) > filter_results.get('minus_di', 0):
                filter_results['trend_direction'] = 'BULLISH'
            elif filter_results.get('minus_di', 0) > filter_results.get('plus_di', 0):
                filter_results['trend_direction'] = 'BEARISH'
            
        except Exception as e:
            logger.error(f"Filter application error: {e}")
            filter_results['adx_pass'] = True  # Hata durumunda pass
        
        return filter_results

    def _calculate_score(self, waves: Dict, validation: Dict, filter_results: Dict) -> int:
        """
        Elliott Wave skorunu hesapla (0-100).
        
        Scoring:
        - Hard rules pass: 50 puan
        - Guidelines bonus: max 30 puan
        - Volume/momentum: max 20 puan
        """
        score = 0
        
        if not waves or not validation:
            return 0
        
        # Hard rules base score
        if validation.get('valid', False):
            score += self.hard_rules_weight  # +50
        else:
            # Partial credit for partial compliance
            passed_rules = sum([
                validation.get('r1_pass', False),
                validation.get('r2_pass', False),
                validation.get('r3_pass', False)
            ])
            score += int(self.hard_rules_weight * passed_rules / 3)
        
        # Guidelines bonus
        guideline_bonus = 0
        
        # G1: W3 1.618x extension bonus
        w3_ext = validation.get('details', {}).get('w3_extension', 0)
        if w3_ext >= 1.618:
            guideline_bonus += 10
        if w3_ext >= 2.618:
            guideline_bonus += 5
        
        # G2: Fibonacci levels yakınlığı
        w2_ret = validation.get('details', {}).get('w2_retrace', 0)
        if 0.5 <= w2_ret <= 0.618:
            guideline_bonus += 10  # İdeal retrace zone
        elif 0.382 <= w2_ret <= 0.786:
            guideline_bonus += 5
        
        score += min(guideline_bonus, self.guidelines_weight)
        
        # ADX trend strength bonus
        adx_value = filter_results.get('adx_value', 0)
        if adx_value >= 40:
            score += 15
        elif adx_value >= 30:
            score += 10
        elif adx_value >= 25:
            score += 5
        
        return min(score, 100)

    def _generate_wave_signals(self, waves: Dict, validation: Dict, df: pd.DataFrame) -> List[Dict]:
        """Dalga durumuna göre sinyaller üret."""
        signals = []
        
        if not waves or not validation.get('valid', False):
            return signals
        
        current_wave = waves.get('current_wave')
        trend = waves.get('trend', 'NEUTRAL')
        prices = waves.get('prices', {})
        
        current_price = df['close'].iloc[-1]
        
        # Wave signals from config
        wave_signals = self.ew_rules.get('wave_signals', {})
        
        if current_wave == 'W2':
            # W2 sonunda W3'e giriş fırsatı
            signal_config = wave_signals.get('wave2_end', {})
            if trend == 'BULLISH':
                signals.append({
                    'type': 'ENTRY',
                    'direction': 'LONG',
                    'signal': signal_config.get('signal', 'BUY'),
                    'strength': signal_config.get('strength', 85),
                    'reason': 'Wave 2 completion - Wave 3 entry',
                    'invalidation': prices.get('w0'),  # W0 altı stop
                    'target': prices.get('w1', current_price) * 1.618 if prices.get('w1') else None
                })
            else:
                signals.append({
                    'type': 'ENTRY',
                    'direction': 'SHORT',
                    'signal': 'SELL',
                    'strength': signal_config.get('strength', 85),
                    'reason': 'Wave 2 completion - Wave 3 entry (bearish)',
                    'invalidation': prices.get('w0'),
                    'target': None
                })
        
        elif current_wave == 'W4':
            # W4 sonunda W5'e giriş fırsatı
            if trend == 'BULLISH':
                signals.append({
                    'type': 'ENTRY',
                    'direction': 'LONG',
                    'signal': 'BUY',
                    'strength': 75,
                    'reason': 'Wave 4 completion - Wave 5 entry',
                    'invalidation': prices.get('w1'),  # W1 high altı stop
                    'target': prices.get('w3', current_price) * 1.1 if prices.get('w3') else None
                })
        
        elif current_wave == 'W5_COMPLETE':
            # W5 tamamlandı - reversal beklentisi
            signal_config = wave_signals.get('wave5_end', {})
            if trend == 'BULLISH':
                signals.append({
                    'type': 'EXIT',
                    'direction': 'CLOSE_LONG',
                    'signal': signal_config.get('signal', 'SELL'),
                    'strength': signal_config.get('strength', 90),
                    'reason': 'Wave 5 complete - ABC correction expected',
                    'target': None
                })
            else:
                signals.append({
                    'type': 'EXIT',
                    'direction': 'CLOSE_SHORT',
                    'signal': 'BUY_TO_COVER',
                    'strength': 90,
                    'reason': 'Wave 5 complete - reversal expected',
                    'target': None
                })
        
        return signals
