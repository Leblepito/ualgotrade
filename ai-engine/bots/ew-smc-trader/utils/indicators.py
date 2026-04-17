"""
uAlgoTrade Bot - Technical Indicators
Teknik indikatör fonksiyonları
"""

from typing import List, Dict, Tuple, Optional
import numpy as np
import pandas as pd
from loguru import logger


def calculate_atr(
    df: pd.DataFrame,
    period: int = 14,
    use_ema: bool = True
) -> pd.Series:
    """
    Average True Range (ATR) hesapla.
    
    Args:
        df: OHLCV DataFrame
        period: ATR periyodu
        use_ema: EMA kullan (True) veya SMA (False)
    
    Returns:
        ATR Series
    """
    high = df['high']
    low = df['low']
    close = df['close']
    
    # True Range bileşenleri
    tr1 = high - low
    tr2 = abs(high - close.shift(1))
    tr3 = abs(low - close.shift(1))
    
    # True Range = max(tr1, tr2, tr3)
    tr = pd.concat([tr1, tr2, tr3], axis=1).max(axis=1)
    
    # ATR = ortalama TR
    if use_ema:
        atr = tr.ewm(span=period, adjust=False).mean()
    else:
        atr = tr.rolling(window=period).mean()
    
    return atr


def calculate_ema(
    series: pd.Series,
    period: int
) -> pd.Series:
    """
    Exponential Moving Average (EMA) hesapla.
    
    Args:
        series: Fiyat serisi
        period: EMA periyodu
    
    Returns:
        EMA Series
    """
    return series.ewm(span=period, adjust=False).mean()


def calculate_sma(
    series: pd.Series,
    period: int
) -> pd.Series:
    """
    Simple Moving Average (SMA) hesapla.
    
    Args:
        series: Fiyat serisi
        period: SMA periyodu
    
    Returns:
        SMA Series
    """
    return series.rolling(window=period).mean()


def calculate_rsi(
    df: pd.DataFrame,
    period: int = 14,
    column: str = 'close'
) -> pd.Series:
    """
    Relative Strength Index (RSI) hesapla.
    
    Args:
        df: OHLCV DataFrame
        period: RSI periyodu
        column: Kullanılacak sütun
    
    Returns:
        RSI Series (0-100 arası)
    """
    delta = df[column].diff()
    
    gain = delta.where(delta > 0, 0)
    loss = -delta.where(delta < 0, 0)
    
    avg_gain = gain.ewm(span=period, adjust=False).mean()
    avg_loss = loss.ewm(span=period, adjust=False).mean()
    
    rs = avg_gain / avg_loss.replace(0, np.inf)
    rsi = 100 - (100 / (1 + rs))
    
    return rsi


def calculate_adx(
    df: pd.DataFrame,
    period: int = 14
) -> Tuple[pd.Series, pd.Series, pd.Series]:
    """
    Average Directional Index (ADX) hesapla.
    
    Args:
        df: OHLCV DataFrame
        period: ADX periyodu
    
    Returns:
        (ADX, +DI, -DI) tuple
    """
    high = df['high']
    low = df['low']
    close = df['close']
    
    # +DM ve -DM hesapla
    plus_dm = high.diff()
    minus_dm = -low.diff()
    
    plus_dm = plus_dm.where((plus_dm > minus_dm) & (plus_dm > 0), 0)
    minus_dm = minus_dm.where((minus_dm > plus_dm) & (minus_dm > 0), 0)
    
    # ATR
    atr = calculate_atr(df, period)
    
    # Smooth DI değerleri
    plus_di = 100 * (plus_dm.ewm(span=period, adjust=False).mean() / atr)
    minus_di = 100 * (minus_dm.ewm(span=period, adjust=False).mean() / atr)
    
    # DX hesapla
    dx = 100 * abs(plus_di - minus_di) / (plus_di + minus_di + 0.0001)
    
    # ADX = DX'in EMA'sı
    adx = dx.ewm(span=period, adjust=False).mean()
    
    return adx, plus_di, minus_di


def find_zigzag_pivots(
    df: pd.DataFrame,
    depth: int = 12,
    deviation: float = 0.05,
    backstep: int = 3,
    min_bars_between: int = 3
) -> List[Dict]:
    """
    ZigZag pivot noktalarını bul (Elliott Wave için).
    
    Args:
        df: OHLCV DataFrame
        depth: Geriye bakış periyodu
        deviation: Minimum fiyat değişimi yüzdesi
        backstep: Geri adım sayısı
        min_bars_between: Pivotlar arası minimum bar
    
    Returns:
        Pivot listesi [{'index': i, 'price': p, 'type': 'high'/'low', 'datetime': dt}, ...]
    """
    if len(df) < depth:
        return []
    
    pivots = []
    last_pivot_type = None
    last_pivot_price = None
    last_pivot_idx = -min_bars_between - 1
    
    high = df['high'].values
    low = df['low'].values
    
    for i in range(depth, len(df) - backstep):
        # Yerel maksimum kontrolü
        is_high = True
        for j in range(i - depth, i + backstep + 1):
            if j != i and j >= 0 and j < len(df):
                if high[j] >= high[i]:
                    is_high = False
                    break
        
        # Yerel minimum kontrolü
        is_low = True
        for j in range(i - depth, i + backstep + 1):
            if j != i and j >= 0 and j < len(df):
                if low[j] <= low[i]:
                    is_low = False
                    break
        
        # Pivot ekle
        if is_high and i - last_pivot_idx >= min_bars_between:
            # Deviation kontrolü
            if last_pivot_price is not None:
                change = abs(high[i] - last_pivot_price) / last_pivot_price
                if change < deviation:
                    continue
            
            # Alternatif pivot kontrolü (high-low-high sırası)
            if last_pivot_type != 'high':
                pivots.append({
                    'index': i,
                    'price': float(high[i]),
                    'type': 'high',
                    'datetime': df.index[i]
                })
                last_pivot_type = 'high'
                last_pivot_price = high[i]
                last_pivot_idx = i
        
        elif is_low and i - last_pivot_idx >= min_bars_between:
            # Deviation kontrolü
            if last_pivot_price is not None:
                change = abs(low[i] - last_pivot_price) / last_pivot_price
                if change < deviation:
                    continue
            
            # Alternatif pivot kontrolü
            if last_pivot_type != 'low':
                pivots.append({
                    'index': i,
                    'price': float(low[i]),
                    'type': 'low',
                    'datetime': df.index[i]
                })
                last_pivot_type = 'low'
                last_pivot_price = low[i]
                last_pivot_idx = i
    
    return pivots


def calculate_fibonacci_levels(
    high: float,
    low: float,
    direction: str = 'up'
) -> Dict[str, float]:
    """
    Fibonacci retrace ve extension seviyelerini hesapla.
    
    Args:
        high: Yüksek fiyat
        low: Düşük fiyat
        direction: Trend yönü ('up' veya 'down')
    
    Returns:
        Fibonacci seviyeleri dict
    """
    diff = high - low
    
    if direction == 'up':
        # Uptrend için retrace seviyeleri (düşük noktadan)
        return {
            '0.0': high,
            '0.236': high - diff * 0.236,
            '0.382': high - diff * 0.382,
            '0.5': high - diff * 0.5,
            '0.618': high - diff * 0.618,
            '0.786': high - diff * 0.786,
            '1.0': low,
            # Extension seviyeleri
            '1.272': high + diff * 0.272,
            '1.618': high + diff * 0.618,
            '2.0': high + diff,
            '2.618': high + diff * 1.618,
            '3.618': high + diff * 2.618
        }
    else:
        # Downtrend için retrace seviyeleri
        return {
            '0.0': low,
            '0.236': low + diff * 0.236,
            '0.382': low + diff * 0.382,
            '0.5': low + diff * 0.5,
            '0.618': low + diff * 0.618,
            '0.786': low + diff * 0.786,
            '1.0': high,
            # Extension seviyeleri (aşağı)
            '1.272': low - diff * 0.272,
            '1.618': low - diff * 0.618,
            '2.0': low - diff,
            '2.618': low - diff * 1.618,
            '3.618': low - diff * 2.618
        }


def detect_swing_points(
    df: pd.DataFrame,
    lookback: int = 5
) -> Tuple[List[Dict], List[Dict]]:
    """
    Swing high ve low noktalarını tespit et (SMC için).
    
    Args:
        df: OHLCV DataFrame
        lookback: Geriye/ileriye bakış periyodu
    
    Returns:
        (swing_highs, swing_lows) tuple
    """
    swing_highs = []
    swing_lows = []
    
    high = df['high'].values
    low = df['low'].values
    
    for i in range(lookback, len(df) - lookback):
        # Swing High kontrolü
        is_swing_high = True
        for j in range(i - lookback, i + lookback + 1):
            if j != i and high[j] >= high[i]:
                is_swing_high = False
                break
        
        if is_swing_high:
            swing_highs.append({
                'index': i,
                'price': float(high[i]),
                'datetime': df.index[i]
            })
        
        # Swing Low kontrolü
        is_swing_low = True
        for j in range(i - lookback, i + lookback + 1):
            if j != i and low[j] <= low[i]:
                is_swing_low = False
                break
        
        if is_swing_low:
            swing_lows.append({
                'index': i,
                'price': float(low[i]),
                'datetime': df.index[i]
            })
    
    return swing_highs, swing_lows


def calculate_volume_profile(
    df: pd.DataFrame,
    num_bins: int = 20
) -> pd.DataFrame:
    """
    Volume profile hesapla.
    
    Args:
        df: OHLCV DataFrame
        num_bins: Fiyat aralığı sayısı
    
    Returns:
        Volume profile DataFrame
    """
    price_min = df['low'].min()
    price_max = df['high'].max()
    
    bins = np.linspace(price_min, price_max, num_bins + 1)
    
    volume_profile = []
    
    for i in range(len(bins) - 1):
        mask = (df['close'] >= bins[i]) & (df['close'] < bins[i + 1])
        total_volume = df.loc[mask, 'volume'].sum()
        
        volume_profile.append({
            'price_low': bins[i],
            'price_high': bins[i + 1],
            'price_mid': (bins[i] + bins[i + 1]) / 2,
            'volume': total_volume
        })
    
    return pd.DataFrame(volume_profile)


def identify_trend(
    df: pd.DataFrame,
    method: str = 'ema'
) -> str:
    """
    Trend yönünü belirle.
    
    Args:
        df: OHLCV DataFrame
        method: Trend belirleme metodu ('ema', 'adx', 'structure')
    
    Returns:
        'BULLISH', 'BEARISH', veya 'SIDEWAYS'
    """
    if len(df) < 50:
        return 'SIDEWAYS'
    
    if method == 'ema':
        ema_20 = df['close'].ewm(span=20).mean().iloc[-1]
        ema_50 = df['close'].ewm(span=50).mean().iloc[-1]
        current_price = df['close'].iloc[-1]
        
        if current_price > ema_20 > ema_50:
            return 'BULLISH'
        elif current_price < ema_20 < ema_50:
            return 'BEARISH'
        else:
            return 'SIDEWAYS'
    
    elif method == 'adx':
        adx, plus_di, minus_di = calculate_adx(df)
        latest_adx = adx.iloc[-1]
        latest_plus = plus_di.iloc[-1]
        latest_minus = minus_di.iloc[-1]
        
        if latest_adx < 25:
            return 'SIDEWAYS'
        elif latest_plus > latest_minus:
            return 'BULLISH'
        else:
            return 'BEARISH'
    
    return 'SIDEWAYS'
