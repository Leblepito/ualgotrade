"""
uAlgoTrade Bot - Smart Money Concepts (SMC) Analysis Engine
============================================================

Bu modül SMC analizi yapar: Order Blocks, FVG, BOS/CHOCH tespiti.

Kullanılan Kurallar:
- OB1/OB2: Order Block detection (bullish/bearish)
- FVG1/FVG2: Fair Value Gap detection
- BOS1: Break of Structure (trend devamı)
- CHOCH1: Change of Character (trend değişimi)
- PZ1: Premium/Discount Zone (Fibonacci %50)

Confluence Scoring:
- Tier 1: 100 puan (OB + FVG + BOS)
- Tier 2: 75 puan (OB + FVG)
- Tier 3: 50 puan (OB veya FVG)
- Tier 4: 25 puan (sadece trend)

Input:
    df: OHLCV DataFrame (preprocessed)
    
Output:
    {
        'score': 0-100,
        'tier': 1-4,
        'order_blocks': [],
        'fvgs': [],
        'structure_breaks': [],
        'signals': [],
        'details': {}
    }

Örnek Kullanım:
    from analysis.smc import SMCAnalyzer
    analyzer = SMCAnalyzer(trading_rules)
    result = analyzer.analyze(df)
"""

from typing import Dict, List, Optional, Tuple
import numpy as np
import pandas as pd
from loguru import logger

from utils.indicators import (
    detect_swing_points,
    calculate_fibonacci_levels,
    identify_trend
)


class SMCAnalyzer:
    """Smart Money Concepts analiz motoru."""
    
    def __init__(self, config: Dict):
        """
        Initialize SMC Analyzer.
        
        Args:
            config: trading_rules.yaml'dan yüklenen config
        """
        self.config = config
        self.smc_rules = config.get('smc', {})
        
        # Order Block kuralları
        ob_config = self.smc_rules.get('order_block', {})
        self.ob_lookback = ob_config.get('lookback_bars', 20)
        self.ob_strength_candles = ob_config.get('strength_min_candles', 3)
        self.ob_mitigation_level = ob_config.get('mitigation_level', 0.50)
        self.ob_bullish_score = ob_config.get('bullish_score', 25)
        self.ob_bearish_score = ob_config.get('bearish_score', 25)
        
        # FVG kuralları
        fvg_config = self.smc_rules.get('fvg', {})
        self.fvg_min_gap = fvg_config.get('min_gap_pct', 0.001)
        self.fvg_score = fvg_config.get('bullish_score', 20)
        
        # Structure kuralları
        structure_config = self.smc_rules.get('structure', {})
        self.bos_min_swing = structure_config.get('bos_min_swing_pct', 0.003)
        self.bos_score = structure_config.get('bos_score', 15)
        self.choch_confirm = structure_config.get('choch_confirm_candles', 2)
        self.choch_score = structure_config.get('choch_score', 20)
        
        # Zone kuralları
        zone_config = self.smc_rules.get('zones', {})
        self.premium_threshold = zone_config.get('premium_threshold', 0.50)
        self.zone_score = zone_config.get('zone_score', 10)
        
        # Confluence tiers
        self.confluence_tiers = self.smc_rules.get('confluence_tiers', {})
        
        logger.debug("SMCAnalyzer initialized")

    def analyze(self, df: pd.DataFrame) -> Dict:
        """
        SMC analizi yap.
        
        Args:
            df: OHLCV DataFrame (indikatörler ile)
            
        Returns:
            Analiz sonucu dict
        """
        result = {
            'score': 0,
            'tier': 4,
            'trend': 'NEUTRAL',
            'order_blocks': [],
            'fvgs': [],
            'structure_breaks': [],
            'premium_discount_zone': None,
            'signals': [],
            'details': {}
        }
        
        if df is None or len(df) < 30:
            logger.warning("Insufficient data for SMC analysis")
            return result
        
        try:
            # 1. Trend yönünü belirle
            trend = identify_trend(df, method='ema')
            result['trend'] = trend
            
            # 2. Swing points tespit et
            swing_highs, swing_lows = detect_swing_points(df, lookback=5)
            result['details']['swing_highs'] = swing_highs[-10:] if swing_highs else []
            result['details']['swing_lows'] = swing_lows[-10:] if swing_lows else []
            
            # 3. Order Blocks tespit et
            order_blocks = self._detect_order_blocks(df, swing_highs, swing_lows)
            result['order_blocks'] = order_blocks
            
            # 4. Fair Value Gaps tespit et
            fvgs = self._detect_fair_value_gaps(df)
            result['fvgs'] = fvgs
            
            # 5. Structure breaks tespit et (BOS/CHOCH)
            structure_breaks = self._detect_structure_breaks(df, swing_highs, swing_lows)
            result['structure_breaks'] = structure_breaks
            
            # 6. Premium/Discount zone tespit et
            zone = self._detect_premium_discount_zones(df, swing_highs, swing_lows)
            result['premium_discount_zone'] = zone
            
            # 7. Confluence score hesapla
            score, tier = self._calculate_confluence_score(
                order_blocks, fvgs, structure_breaks, zone, trend
            )
            result['score'] = score
            result['tier'] = tier
            
            # 8. Sinyalleri üret
            signals = self._generate_smc_signals(
                df, order_blocks, fvgs, structure_breaks, zone, trend
            )
            result['signals'] = signals
            
            logger.debug(f"SMC analysis complete: score={score}, tier={tier}, trend={trend}")
            
        except Exception as e:
            logger.error(f"SMC analysis error: {e}")
            result['details']['error'] = str(e)
        
        return result

    def _detect_order_blocks(
        self,
        df: pd.DataFrame,
        swing_highs: List[Dict],
        swing_lows: List[Dict]
    ) -> List[Dict]:
        """
        Order Blocks tespit et.
        
        OB1 - Bullish Order Block:
        - Düşüş sonrası son bearish mum
        - Sonrasında güçlü yükseliş (min 3 mum)
        
        OB2 - Bearish Order Block:
        - Yükseliş sonrası son bullish mum
        - Sonrasında güçlü düşüş (min 3 mum)
        """
        order_blocks = []
        
        if len(df) < self.ob_lookback:
            return order_blocks
        
        lookback_df = df.iloc[-self.ob_lookback:]
        
        for i in range(len(lookback_df) - self.ob_strength_candles - 1):
            idx = lookback_df.index[i]
            candle = lookback_df.iloc[i]
            
            # Bullish mum mu bearish mum mu?
            is_bullish_candle = candle['close'] > candle['open']
            is_bearish_candle = candle['close'] < candle['open']
            
            # Sonraki mumları kontrol et
            following_candles = lookback_df.iloc[i+1:i+1+self.ob_strength_candles]
            
            if len(following_candles) < self.ob_strength_candles:
                continue
            
            # Bullish OB: Bearish mum + sonrasında güçlü yükseliş
            if is_bearish_candle:
                bullish_moves = sum(
                    1 for _, c in following_candles.iterrows() 
                    if c['close'] > c['open']
                )
                
                if bullish_moves >= self.ob_strength_candles - 1:
                    # Strong bullish reaction detected
                    price_move = following_candles['close'].max() - candle['low']
                    if price_move / candle['low'] >= self.bos_min_swing:
                        order_blocks.append({
                            'type': 'BULLISH',
                            'index': i,
                            'datetime': idx,
                            'high': float(candle['high']),
                            'low': float(candle['low']),
                            'open': float(candle['open']),
                            'close': float(candle['close']),
                            'mitigated': False,
                            'score': self.ob_bullish_score
                        })
            
            # Bearish OB: Bullish mum + sonrasında güçlü düşüş
            elif is_bullish_candle:
                bearish_moves = sum(
                    1 for _, c in following_candles.iterrows() 
                    if c['close'] < c['open']
                )
                
                if bearish_moves >= self.ob_strength_candles - 1:
                    # Strong bearish reaction detected
                    price_move = candle['high'] - following_candles['close'].min()
                    if price_move / candle['high'] >= self.bos_min_swing:
                        order_blocks.append({
                            'type': 'BEARISH',
                            'index': i,
                            'datetime': idx,
                            'high': float(candle['high']),
                            'low': float(candle['low']),
                            'open': float(candle['open']),
                            'close': float(candle['close']),
                            'mitigated': False,
                            'score': self.ob_bearish_score
                        })
        
        # Mitigation kontrolü (fiyat OB'ye döndü mü?)
        current_price = df['close'].iloc[-1]
        for ob in order_blocks:
            if ob['type'] == 'BULLISH':
                # Fiyat OB zone'una döndüyse mitigated
                if df['low'].iloc[ob['index']:].min() <= ob['high'] * (1 + self.ob_mitigation_level * 0.01):
                    ob['mitigated'] = True
            else:
                if df['high'].iloc[ob['index']:].max() >= ob['low'] * (1 - self.ob_mitigation_level * 0.01):
                    ob['mitigated'] = True
        
        # Son 3 OB'yi döndür (en yeniler)
        return order_blocks[-3:]

    def _detect_fair_value_gaps(self, df: pd.DataFrame) -> List[Dict]:
        """
        Fair Value Gaps (FVG) tespit et.
        
        FVG1 - Bullish FVG (imbalance up):
        - mum[i-1].high < mum[i+1].low  (gap yukarı)
        
        FVG2 - Bearish FVG (imbalance down):
        - mum[i-1].low > mum[i+1].high  (gap aşağı)
        """
        fvgs = []
        
        if len(df) < 20:
            return fvgs
        
        lookback_df = df.iloc[-20:]
        
        for i in range(1, len(lookback_df) - 1):
            prev_candle = lookback_df.iloc[i - 1]
            current_candle = lookback_df.iloc[i]
            next_candle = lookback_df.iloc[i + 1]
            
            current_idx = lookback_df.index[i]
            
            # Bullish FVG: prev.high < next.low
            if prev_candle['high'] < next_candle['low']:
                gap_size = (next_candle['low'] - prev_candle['high']) / prev_candle['high']
                
                if gap_size >= self.fvg_min_gap:
                    fvgs.append({
                        'type': 'BULLISH',
                        'index': i,
                        'datetime': current_idx,
                        'gap_high': float(next_candle['low']),
                        'gap_low': float(prev_candle['high']),
                        'gap_size_pct': round(gap_size * 100, 3),
                        'filled': False,
                        'score': self.fvg_score
                    })
            
            # Bearish FVG: prev.low > next.high
            elif prev_candle['low'] > next_candle['high']:
                gap_size = (prev_candle['low'] - next_candle['high']) / prev_candle['low']
                
                if gap_size >= self.fvg_min_gap:
                    fvgs.append({
                        'type': 'BEARISH',
                        'index': i,
                        'datetime': current_idx,
                        'gap_high': float(prev_candle['low']),
                        'gap_low': float(next_candle['high']),
                        'gap_size_pct': round(gap_size * 100, 3),
                        'filled': False,
                        'score': self.fvg_score
                    })
        
        # Fill kontrolü
        current_price = df['close'].iloc[-1]
        for fvg in fvgs:
            if fvg['type'] == 'BULLISH':
                # Fiyat FVG içine girdiyse filled
                min_price_after = df['low'].iloc[fvg['index']:].min()
                if min_price_after <= fvg['gap_high']:
                    fvg['filled'] = True
            else:
                max_price_after = df['high'].iloc[fvg['index']:].max()
                if max_price_after >= fvg['gap_low']:
                    fvg['filled'] = True
        
        # Son 3 unfilled FVG'yi döndür
        unfilled = [f for f in fvgs if not f['filled']]
        return unfilled[-3:] if unfilled else fvgs[-3:]

    def _detect_structure_breaks(
        self,
        df: pd.DataFrame,
        swing_highs: List[Dict],
        swing_lows: List[Dict]
    ) -> List[Dict]:
        """
        Structure breaks tespit et.
        
        BOS1 - Break of Structure:
        - Uptrend: Yeni higher high (swing high kırılımı)
        - Downtrend: Yeni lower low (swing low kırılımı)
        
        CHOCH1 - Change of Character:
        - Uptrend'de lower low yapma (trend değişimi)
        - Downtrend'de higher high yapma (trend değişimi)
        """
        structure_breaks = []
        
        if len(swing_highs) < 2 or len(swing_lows) < 2:
            return structure_breaks
        
        current_price = df['close'].iloc[-1]
        current_idx = df.index[-1]
        
        # Son 2 swing high ve low
        recent_highs = sorted(swing_highs[-3:], key=lambda x: x['index'])
        recent_lows = sorted(swing_lows[-3:], key=lambda x: x['index'])
        
        # BOS kontrolü - Higher High veya Lower Low
        if len(recent_highs) >= 2:
            last_high = recent_highs[-1]
            prev_high = recent_highs[-2]
            
            # Higher High = Bullish BOS
            if last_high['price'] > prev_high['price']:
                structure_breaks.append({
                    'type': 'BOS',
                    'direction': 'BULLISH',
                    'datetime': last_high['datetime'],
                    'price': last_high['price'],
                    'broken_level': prev_high['price'],
                    'score': self.bos_score
                })
        
        if len(recent_lows) >= 2:
            last_low = recent_lows[-1]
            prev_low = recent_lows[-2]
            
            # Lower Low = Bearish BOS
            if last_low['price'] < prev_low['price']:
                structure_breaks.append({
                    'type': 'BOS',
                    'direction': 'BEARISH',
                    'datetime': last_low['datetime'],
                    'price': last_low['price'],
                    'broken_level': prev_low['price'],
                    'score': self.bos_score
                })
        
        # CHOCH kontrolü - Trend değişim işareti
        # Uptrend'deyken lower low yapılırsa CHOCH
        if len(recent_highs) >= 2 and len(recent_lows) >= 2:
            # Önceki trend belirleme
            if recent_highs[-1]['index'] > recent_lows[-1]['index']:
                # Son hareket yukarı, önceki low'a bak
                if len(recent_lows) >= 2:
                    if recent_lows[-1]['price'] < recent_lows[-2]['price']:
                        # Lower low in uptrend = CHOCH
                        structure_breaks.append({
                            'type': 'CHOCH',
                            'direction': 'BEARISH',
                            'datetime': recent_lows[-1]['datetime'],
                            'price': recent_lows[-1]['price'],
                            'broken_level': recent_lows[-2]['price'],
                            'score': self.choch_score
                        })
            else:
                # Son hareket aşağı, önceki high'a bak
                if len(recent_highs) >= 2:
                    if recent_highs[-1]['price'] > recent_highs[-2]['price']:
                        # Higher high in downtrend = CHOCH
                        structure_breaks.append({
                            'type': 'CHOCH',
                            'direction': 'BULLISH',
                            'datetime': recent_highs[-1]['datetime'],
                            'price': recent_highs[-1]['price'],
                            'broken_level': recent_highs[-2]['price'],
                            'score': self.choch_score
                        })
        
        return structure_breaks

    def _detect_premium_discount_zones(
        self,
        df: pd.DataFrame,
        swing_highs: List[Dict],
        swing_lows: List[Dict]
    ) -> Dict:
        """
        Premium/Discount zone tespit et.
        
        PZ1: Fibonacci %50 seviyesi
        - Premium zone: %50 üstü (satış bölgesi)
        - Discount zone: %50 altı (alış bölgesi)
        """
        if not swing_highs or not swing_lows:
            return {'zone': 'NEUTRAL', 'score': 0}
        
        # Son swing range
        recent_high = max(swing_highs[-3:], key=lambda x: x['price'])['price']
        recent_low = min(swing_lows[-3:], key=lambda x: x['price'])['price']
        
        current_price = df['close'].iloc[-1]
        
        # Fibonacci %50 seviyesi
        fib_50 = (recent_high + recent_low) / 2
        range_size = recent_high - recent_low
        
        if range_size == 0:
            return {'zone': 'NEUTRAL', 'score': 0}
        
        # Mevcut fiyat range içinde nerede?
        position = (current_price - recent_low) / range_size
        
        zone_result = {
            'fib_50': round(fib_50, 2),
            'range_high': round(recent_high, 2),
            'range_low': round(recent_low, 2),
            'current_position': round(position, 3),
            'score': self.zone_score
        }
        
        if position > self.premium_threshold:
            zone_result['zone'] = 'PREMIUM'
            zone_result['bias'] = 'SELL'
        elif position < (1 - self.premium_threshold):
            zone_result['zone'] = 'DISCOUNT'
            zone_result['bias'] = 'BUY'
        else:
            zone_result['zone'] = 'EQUILIBRIUM'
            zone_result['bias'] = 'NEUTRAL'
        
        return zone_result

    def _calculate_confluence_score(
        self,
        order_blocks: List[Dict],
        fvgs: List[Dict],
        structure_breaks: List[Dict],
        zone: Dict,
        trend: str
    ) -> Tuple[int, int]:
        """
        SMC confluence skorunu ve tier'ı hesapla.
        
        Tier 1: OB + FVG + BOS = 100 puan
        Tier 2: OB + FVG = 75 puan
        Tier 3: OB veya FVG = 50 puan
        Tier 4: Sadece trend = 25 puan
        """
        score = 0
        
        # Aktif (mitigated olmayan) OB var mı?
        active_obs = [ob for ob in order_blocks if not ob.get('mitigated', False)]
        has_ob = len(active_obs) > 0
        
        # Unfilled FVG var mı?
        unfilled_fvgs = [fvg for fvg in fvgs if not fvg.get('filled', False)]
        has_fvg = len(unfilled_fvgs) > 0
        
        # Recent BOS var mı?
        has_bos = any(sb['type'] == 'BOS' for sb in structure_breaks)
        has_choch = any(sb['type'] == 'CHOCH' for sb in structure_breaks)
        
        # Zone bonus
        zone_type = zone.get('zone', 'NEUTRAL')
        
        # Tier belirleme
        if has_ob and has_fvg and (has_bos or has_choch):
            # Tier 1: Full confluence
            tier = 1
            score = 80
            
            # OB skorları
            score += sum(ob.get('score', 0) for ob in active_obs[:1])
            
            # FVG skorları
            score += sum(fvg.get('score', 0) for fvg in unfilled_fvgs[:1]) // 2
            
            # Structure break skorları
            for sb in structure_breaks:
                score += sb.get('score', 0) // 2
            
        elif has_ob and has_fvg:
            # Tier 2: Strong
            tier = 2
            score = 60
            score += sum(ob.get('score', 0) for ob in active_obs[:1])
            score += sum(fvg.get('score', 0) for fvg in unfilled_fvgs[:1]) // 2
            
        elif has_ob or has_fvg:
            # Tier 3: Moderate
            tier = 3
            score = 40
            if has_ob:
                score += sum(ob.get('score', 0) for ob in active_obs[:1])
            if has_fvg:
                score += sum(fvg.get('score', 0) for fvg in unfilled_fvgs[:1])
            
        else:
            # Tier 4: Weak (no trade zone)
            tier = 4
            score = 25 if trend != 'SIDEWAYS' else 10
        
        # Zone bonus/penalty
        if zone_type == 'DISCOUNT' and trend == 'BULLISH':
            score += zone.get('score', 0)
        elif zone_type == 'PREMIUM' and trend == 'BEARISH':
            score += zone.get('score', 0)
        
        # CHOCH bonus (trend değişimi)
        if has_choch:
            score += 10
        
        return min(score, 100), tier

    def _generate_smc_signals(
        self,
        df: pd.DataFrame,
        order_blocks: List[Dict],
        fvgs: List[Dict],
        structure_breaks: List[Dict],
        zone: Dict,
        trend: str
    ) -> List[Dict]:
        """SMC pattern'lerine göre sinyaller üret."""
        signals = []
        
        current_price = df['close'].iloc[-1]
        
        # Aktif OB'ler için sinyal
        active_obs = [ob for ob in order_blocks if not ob.get('mitigated', False)]
        
        for ob in active_obs:
            # Fiyat OB zone'una yaklaşıyor mu?
            if ob['type'] == 'BULLISH':
                distance_pct = (current_price - ob['high']) / current_price
                if -0.02 <= distance_pct <= 0.01:  # OB'ye %1 yaklaşmış
                    signals.append({
                        'type': 'ENTRY',
                        'direction': 'LONG',
                        'signal': 'BUY',
                        'strength': 70,
                        'reason': f"Price near Bullish Order Block at {ob['high']:.2f}",
                        'entry_zone': (ob['low'], ob['high']),
                        'invalidation': ob['low'] * 0.99
                    })
            else:
                distance_pct = (ob['low'] - current_price) / current_price
                if -0.02 <= distance_pct <= 0.01:
                    signals.append({
                        'type': 'ENTRY',
                        'direction': 'SHORT',
                        'signal': 'SELL',
                        'strength': 70,
                        'reason': f"Price near Bearish Order Block at {ob['low']:.2f}",
                        'entry_zone': (ob['low'], ob['high']),
                        'invalidation': ob['high'] * 1.01
                    })
        
        # Unfilled FVG'ler için sinyal
        unfilled_fvgs = [fvg for fvg in fvgs if not fvg.get('filled', False)]
        
        for fvg in unfilled_fvgs:
            if fvg['type'] == 'BULLISH':
                # Fiyat FVG'ye dönecek mi?
                if current_price > fvg['gap_high']:
                    signals.append({
                        'type': 'WATCH',
                        'direction': 'LONG',
                        'signal': 'WAIT_FOR_FVG_FILL',
                        'strength': 60,
                        'reason': f"Bullish FVG at {fvg['gap_low']:.2f}-{fvg['gap_high']:.2f}",
                        'entry_zone': (fvg['gap_low'], fvg['gap_high']),
                        'invalidation': fvg['gap_low'] * 0.99
                    })
            else:
                if current_price < fvg['gap_low']:
                    signals.append({
                        'type': 'WATCH',
                        'direction': 'SHORT',
                        'signal': 'WAIT_FOR_FVG_FILL',
                        'strength': 60,
                        'reason': f"Bearish FVG at {fvg['gap_low']:.2f}-{fvg['gap_high']:.2f}",
                        'entry_zone': (fvg['gap_low'], fvg['gap_high']),
                        'invalidation': fvg['gap_high'] * 1.01
                    })
        
        # CHOCH sinyali (yüksek öncelikli)
        choch_breaks = [sb for sb in structure_breaks if sb['type'] == 'CHOCH']
        for choch in choch_breaks:
            signals.append({
                'type': 'ALERT',
                'direction': choch['direction'],
                'signal': 'CHOCH_DETECTED',
                'strength': 85,
                'reason': f"Change of Character - potential trend reversal to {choch['direction']}",
                'broken_level': choch['broken_level']
            })
        
        # Zone-based bias
        zone_type = zone.get('zone', 'NEUTRAL')
        if zone_type == 'DISCOUNT' and trend == 'BULLISH':
            signals.append({
                'type': 'BIAS',
                'direction': 'LONG',
                'signal': 'DISCOUNT_ZONE',
                'strength': 65,
                'reason': 'Price in discount zone with bullish trend bias'
            })
        elif zone_type == 'PREMIUM' and trend == 'BEARISH':
            signals.append({
                'type': 'BIAS',
                'direction': 'SHORT',
                'signal': 'PREMIUM_ZONE',
                'strength': 65,
                'reason': 'Price in premium zone with bearish trend bias'
            })
        
        return signals
