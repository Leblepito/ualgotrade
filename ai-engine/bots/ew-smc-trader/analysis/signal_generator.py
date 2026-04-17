"""
uAlgoTrade Bot - Signal Generation Engine
==========================================

Bu modül Elliott Wave ve SMC analiz sonuçlarını birleştirerek
nihai trading sinyalleri üretir.

Signal Formülü:
    Final = (EW × 0.40) + (SMC × 0.35) + (AI × 100 × 0.25)

Giriş Koşulları:
    - Final ≥ 65
    - EW Score ≥ 50
    - SMC Score ≥ 40
    - AI Confidence ≥ 0.70

Output:
    {
        'symbol': 'BTC/USDT',
        'timestamp': datetime,
        'signal': 'BUY' | 'SELL' | 'NEUTRAL',
        'final_score': 0-100,
        'ew_score': 0-100,
        'smc_score': 0-100,
        'ai_confidence': 0-1,
        'entry_price': float,
        'stop_loss': float,
        'take_profit': float,
        'position_size': float,
        'details': {}
    }

Örnek Kullanım:
    from analysis.signal_generator import SignalGenerator
    generator = SignalGenerator(config)
    signal = generator.generate_signals(symbol, df, ew_result, smc_result)
"""

from typing import Dict, List, Optional, Tuple
from datetime import datetime
import numpy as np
import pandas as pd
from loguru import logger

from utils.indicators import calculate_atr


class SignalGenerator:
    """Sinyal üretim motoru."""
    
    def __init__(self, config: Dict):
        """
        Initialize Signal Generator.
        
        Args:
            config: Ana config.yaml'dan yüklenen config
        """
        self.config = config
        
        # Signal ağırlıkları
        signals_config = config.get('signals', {})
        self.ew_weight = signals_config.get('ew_weight', 0.40)
        self.smc_weight = signals_config.get('smc_weight', 0.35)
        self.ai_weight = signals_config.get('ai_weight', 0.25)
        
        # Minimum thresholds
        self.min_final_score = signals_config.get('min_final_score', 65)
        self.min_ew_score = signals_config.get('min_ew_score', 50)
        self.min_smc_score = signals_config.get('min_smc_score', 40)
        self.min_ai_confidence = signals_config.get('min_ai_confidence', 0.70)
        
        # Risk management
        risk_config = config.get('risk', {})
        self.risk_per_trade = risk_config.get('max_risk_per_trade', 0.01)
        self.default_sl_pct = risk_config.get('stop_loss_pct', 0.02)
        self.default_tp_pct = risk_config.get('take_profit_pct', 0.06)
        self.risk_reward_ratio = risk_config.get('risk_reward_ratio', 3.0)
        
        # Account config
        account_config = config.get('account', {})
        self.account_balance = account_config.get('initial_balance', 10000)
        self.leverage = account_config.get('leverage', 1)
        
        logger.debug("SignalGenerator initialized")

    def generate_signals(
        self,
        symbol: str,
        df: pd.DataFrame,
        ew_result: Dict,
        smc_result: Dict
    ) -> Dict:
        """
        Elliott Wave ve SMC sonuçlarını birleştirerek sinyal üret.
        
        Args:
            symbol: Trading pair (e.g., 'BTC/USDT')
            df: OHLCV DataFrame
            ew_result: Elliott Wave analysis result
            smc_result: SMC analysis result
            
        Returns:
            Signal dictionary
        """
        timestamp = datetime.now()
        current_price = df['close'].iloc[-1] if df is not None and len(df) > 0 else 0
        
        # Default signal structure
        signal = {
            'symbol': symbol,
            'timestamp': timestamp.isoformat(),
            'signal': 'NEUTRAL',
            'direction': None,
            'final_score': 0,
            'ew_score': 0,
            'smc_score': 0,
            'ai_confidence': 0,
            'entry_price': None,
            'stop_loss': None,
            'take_profit': None,
            'position_size': 0,
            'risk_amount': 0,
            'potential_profit': 0,
            'details': {
                'ew_details': {},
                'smc_details': {},
                'entry_conditions': {},
                'reasons': []
            }
        }
        
        try:
            # Skorları çıkar
            ew_score = ew_result.get('score', 0)
            smc_score = smc_result.get('score', 0)
            
            # AI confidence simüle et
            ai_confidence = self._simulate_ai_confidence(ew_result, smc_result)
            
            # Final skor hesapla
            final_score = self._calculate_final_score(ew_score, smc_score, ai_confidence)
            
            signal['ew_score'] = ew_score
            signal['smc_score'] = smc_score
            signal['ai_confidence'] = round(ai_confidence, 3)
            signal['final_score'] = round(final_score, 1)
            
            # Detayları ekle
            signal['details']['ew_details'] = {
                'wave_count': ew_result.get('wave_count'),
                'current_wave': ew_result.get('current_wave'),
                'trend': ew_result.get('trend')
            }
            signal['details']['smc_details'] = {
                'tier': smc_result.get('tier'),
                'trend': smc_result.get('trend'),
                'zone': smc_result.get('premium_discount_zone', {}).get('zone'),
                'order_blocks': len(smc_result.get('order_blocks', [])),
                'fvgs': len(smc_result.get('fvgs', []))
            }
            
            # Entry koşullarını kontrol et
            entry_check = self._check_entry_conditions(
                final_score, ew_score, smc_score, ai_confidence
            )
            signal['details']['entry_conditions'] = entry_check
            
            if not entry_check.get('all_passed', False):
                signal['details']['reasons'].append('Entry conditions not met')
                return signal
            
            # Yön belirle
            direction = self._determine_direction(ew_result, smc_result)
            
            if direction == 'NEUTRAL':
                signal['details']['reasons'].append('No clear direction')
                return signal
            
            signal['signal'] = 'BUY' if direction == 'LONG' else 'SELL'
            signal['direction'] = direction
            
            # Entry levels hesapla
            entry_levels = self._calculate_entry_levels(
                df, direction, smc_result, current_price
            )
            
            signal['entry_price'] = entry_levels['entry']
            signal['stop_loss'] = entry_levels['stop_loss']
            signal['take_profit'] = entry_levels['take_profit']
            
            # Position size hesapla
            position = self._calculate_position_size(
                signal['entry_price'],
                signal['stop_loss'],
                self.account_balance
            )
            
            signal['position_size'] = position['size']
            signal['risk_amount'] = position['risk_amount']
            signal['potential_profit'] = position['potential_profit']
            
            # Başarılı sinyal
            signal['details']['reasons'].append(f'Valid {direction} signal generated')
            
            logger.info(
                f"Signal generated: {symbol} {signal['signal']} | "
                f"Score: {final_score:.1f} | Entry: {signal['entry_price']:.2f} | "
                f"SL: {signal['stop_loss']:.2f} | TP: {signal['take_profit']:.2f}"
            )
            
        except Exception as e:
            logger.error(f"Signal generation error: {e}")
            signal['details']['error'] = str(e)
        
        return signal

    def _calculate_final_score(
        self,
        ew_score: float,
        smc_score: float,
        ai_confidence: float
    ) -> float:
        """
        Final skoru hesapla.
        
        Formula: Final = (EW × 0.40) + (SMC × 0.35) + (AI × 100 × 0.25)
        """
        final = (
            ew_score * self.ew_weight +
            smc_score * self.smc_weight +
            (ai_confidence * 100) * self.ai_weight
        )
        return min(final, 100)

    def _check_entry_conditions(
        self,
        final_score: float,
        ew_score: float,
        smc_score: float,
        ai_confidence: float
    ) -> Dict:
        """
        Giriş koşullarını kontrol et.
        
        Koşullar:
        - Final ≥ 65
        - EW ≥ 50
        - SMC ≥ 40
        - AI ≥ 0.70
        """
        conditions = {
            'final_score_pass': final_score >= self.min_final_score,
            'ew_score_pass': ew_score >= self.min_ew_score,
            'smc_score_pass': smc_score >= self.min_smc_score,
            'ai_confidence_pass': ai_confidence >= self.min_ai_confidence,
            'thresholds': {
                'final': self.min_final_score,
                'ew': self.min_ew_score,
                'smc': self.min_smc_score,
                'ai': self.min_ai_confidence
            }
        }
        
        conditions['all_passed'] = all([
            conditions['final_score_pass'],
            conditions['ew_score_pass'],
            conditions['smc_score_pass'],
            conditions['ai_confidence_pass']
        ])
        
        return conditions

    def _simulate_ai_confidence(
        self,
        ew_result: Dict,
        smc_result: Dict
    ) -> float:
        """
        AI confidence simüle et (ML entegrasyonu sonraki fazda).
        
        Şimdilik EW ve SMC skorlarına göre 0.5-0.95 arası değer üretir.
        """
        ew_score = ew_result.get('score', 0)
        smc_score = smc_result.get('score', 0)
        smc_tier = smc_result.get('tier', 4)
        
        # Base confidence from scores
        base_confidence = (ew_score + smc_score) / 200  # 0-1 arası
        
        # SMC tier bonus
        tier_bonus = {1: 0.20, 2: 0.15, 3: 0.10, 4: 0.05}.get(smc_tier, 0.05)
        
        # EW wave position bonus
        current_wave = ew_result.get('current_wave')
        wave_bonus = 0
        if current_wave in ['W2', 'W4']:
            wave_bonus = 0.10  # Entry points
        elif current_wave == 'W3':
            wave_bonus = 0.05  # Trend continuation
        
        # Trend agreement bonus
        ew_trend = ew_result.get('trend', 'NEUTRAL')
        smc_trend = smc_result.get('trend', 'NEUTRAL')
        trend_bonus = 0.10 if ew_trend == smc_trend and ew_trend != 'NEUTRAL' else 0
        
        # Calculate final confidence
        confidence = base_confidence + tier_bonus + wave_bonus + trend_bonus
        
        # Clamp to realistic range (0.5-0.95)
        confidence = max(0.50, min(0.95, confidence))
        
        # Add small random variation for realism
        import random
        confidence += random.uniform(-0.03, 0.03)
        
        return max(0.50, min(0.95, confidence))

    def _determine_direction(
        self,
        ew_result: Dict,
        smc_result: Dict
    ) -> str:
        """
        EW ve SMC sonuçlarından trade yönünü belirle.
        
        Returns: 'LONG', 'SHORT', or 'NEUTRAL'
        """
        ew_trend = ew_result.get('trend', 'NEUTRAL')
        smc_trend = smc_result.get('trend', 'NEUTRAL')
        
        # EW sinyalleri
        ew_signals = ew_result.get('signals', [])
        ew_direction = None
        for sig in ew_signals:
            if sig.get('type') == 'ENTRY':
                ew_direction = sig.get('direction')
                break
        
        # SMC sinyalleri
        smc_signals = smc_result.get('signals', [])
        smc_direction = None
        for sig in smc_signals:
            if sig.get('type') in ['ENTRY', 'ALERT']:
                smc_direction = sig.get('direction')
                break
        
        # SMC zone bias
        zone = smc_result.get('premium_discount_zone', {})
        zone_bias = zone.get('bias') if zone else None
        
        # Direction scoring
        long_score = 0
        short_score = 0
        
        # Trend agreement
        if ew_trend == 'BULLISH':
            long_score += 2
        elif ew_trend == 'BEARISH':
            short_score += 2
        
        if smc_trend == 'BULLISH':
            long_score += 2
        elif smc_trend == 'BEARISH':
            short_score += 2
        
        # Signal direction
        if ew_direction == 'LONG':
            long_score += 3
        elif ew_direction == 'SHORT':
            short_score += 3
        
        if smc_direction == 'LONG' or smc_direction == 'BULLISH':
            long_score += 2
        elif smc_direction == 'SHORT' or smc_direction == 'BEARISH':
            short_score += 2
        
        # Zone bias
        if zone_bias == 'BUY':
            long_score += 1
        elif zone_bias == 'SELL':
            short_score += 1
        
        # Decision
        if long_score > short_score and long_score >= 4:
            return 'LONG'
        elif short_score > long_score and short_score >= 4:
            return 'SHORT'
        else:
            return 'NEUTRAL'

    def _calculate_entry_levels(
        self,
        df: pd.DataFrame,
        direction: str,
        smc_result: Dict,
        current_price: float
    ) -> Dict:
        """
        Entry, Stop Loss ve Take Profit hesapla.
        
        - Entry: Mevcut fiyat veya SMC zone
        - Stop Loss: ATR bazlı veya SMC invalidation
        - Take Profit: Risk/Reward ratio (1:3)
        """
        entry = current_price
        
        # ATR hesapla
        if 'atr' in df.columns:
            atr = df['atr'].iloc[-1]
        else:
            atr = calculate_atr(df).iloc[-1]
        
        atr_multiplier = 1.5  # Default SL multiplier
        
        # SMC Order Block'lardan SL/Entry çıkarmaya çalış
        order_blocks = smc_result.get('order_blocks', [])
        fvgs = smc_result.get('fvgs', [])
        
        # Default ATR-based levels
        if direction == 'LONG':
            stop_loss = entry - (atr * atr_multiplier)
            
            # OB varsa daha iyi entry/SL bul
            bullish_obs = [ob for ob in order_blocks if ob['type'] == 'BULLISH' and not ob.get('mitigated')]
            if bullish_obs:
                ob = bullish_obs[-1]
                # Entry: OB high'ı (yakınsa)
                if abs(ob['high'] - current_price) / current_price < 0.02:
                    entry = ob['high']
                # SL: OB low'un altı
                stop_loss = min(stop_loss, ob['low'] * 0.995)
            
            # Risk distance
            risk = entry - stop_loss
            
            # TP: 1:3 R:R
            take_profit = entry + (risk * self.risk_reward_ratio)
            
        else:  # SHORT
            stop_loss = entry + (atr * atr_multiplier)
            
            bearish_obs = [ob for ob in order_blocks if ob['type'] == 'BEARISH' and not ob.get('mitigated')]
            if bearish_obs:
                ob = bearish_obs[-1]
                if abs(ob['low'] - current_price) / current_price < 0.02:
                    entry = ob['low']
                stop_loss = max(stop_loss, ob['high'] * 1.005)
            
            risk = stop_loss - entry
            take_profit = entry - (risk * self.risk_reward_ratio)
        
        # Ensure min SL distance
        min_sl_distance = current_price * 0.005  # Min %0.5
        if direction == 'LONG' and entry - stop_loss < min_sl_distance:
            stop_loss = entry - min_sl_distance
        elif direction == 'SHORT' and stop_loss - entry < min_sl_distance:
            stop_loss = entry + min_sl_distance
        
        return {
            'entry': round(entry, 2),
            'stop_loss': round(stop_loss, 2),
            'take_profit': round(take_profit, 2),
            'atr': round(atr, 2)
        }

    def _calculate_position_size(
        self,
        entry_price: float,
        stop_loss: float,
        balance: float
    ) -> Dict:
        """
        Position size ve risk hesapla.
        
        Risk % bazlı position sizing.
        """
        if entry_price is None or stop_loss is None or entry_price == stop_loss:
            return {
                'size': 0,
                'risk_amount': 0,
                'potential_profit': 0
            }
        
        # Risk per trade
        risk_amount = balance * self.risk_per_trade
        
        # Stop loss distance
        sl_distance = abs(entry_price - stop_loss)
        sl_pct = sl_distance / entry_price
        
        # Position size = risk_amount / sl_distance * entry_price
        # Simplified: units = risk_amount / sl_distance
        position_value = risk_amount / sl_pct
        position_size = position_value / entry_price
        
        # Apply leverage
        position_size *= self.leverage
        
        # Potential profit (assuming 1:3 R:R)
        potential_profit = risk_amount * self.risk_reward_ratio
        
        return {
            'size': round(position_size, 6),
            'value': round(position_value, 2),
            'risk_amount': round(risk_amount, 2),
            'potential_profit': round(potential_profit, 2),
            'sl_pct': round(sl_pct * 100, 2)
        }

    def update_balance(self, new_balance: float):
        """Account balance güncelle."""
        self.account_balance = new_balance
        logger.debug(f"Account balance updated: {new_balance}")
