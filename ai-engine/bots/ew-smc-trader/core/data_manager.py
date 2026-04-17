"""
uAlgoTrade Bot - Data Manager
Veri yönetimi ve preprocessing işlemleri
"""

from typing import Dict, List, Optional, Tuple
from datetime import datetime, timedelta

import pandas as pd
import numpy as np
from loguru import logger

from core.exchange import ExchangeManager


class DataManager:
    """
    Market verilerini yönetir.
    OHLCV verileri çeker, temizler ve temel indikatörleri hesaplar.
    """
    
    def __init__(self, exchange_manager: ExchangeManager, config: dict = None):
        """
        Data manager'ı başlat.
        
        Args:
            exchange_manager: Exchange manager instance
            config: Opsiyonel yapılandırma
        """
        self.exchange = exchange_manager
        self.config = config or {}
        self.cache: Dict[str, pd.DataFrame] = {}
        self.cache_ttl = 60  # Cache süresi (saniye)
        self.cache_timestamps: Dict[str, datetime] = {}
    
    def get_market_data(
        self,
        symbol: str,
        timeframe: str = '1h',
        limit: int = 500,
        use_cache: bool = True
    ) -> pd.DataFrame:
        """
        Market verilerini çek ve işle.
        
        Args:
            symbol: Trading çifti
            timeframe: Zaman dilimi
            limit: Mum sayısı
            use_cache: Cache kullanılsın mı
        
        Returns:
            İşlenmiş OHLCV DataFrame
        """
        cache_key = f"{symbol}_{timeframe}"
        
        # Cache kontrolü
        if use_cache and cache_key in self.cache:
            cache_time = self.cache_timestamps.get(cache_key)
            if cache_time and (datetime.now() - cache_time).seconds < self.cache_ttl:
                logger.debug(f"Cache'den veri alındı: {cache_key}")
                return self.cache[cache_key].copy()
        
        # Veriyi çek
        df = self.exchange.fetch_ohlcv(symbol, timeframe, limit)
        
        if df.empty:
            logger.warning(f"Boş veri döndü: {symbol}")
            return df
        
        # Preprocessing
        df = self.preprocess_data(df)
        
        # Temel indikatörleri hesapla
        df = self.calculate_basic_indicators(df)
        
        # Cache'e kaydet
        self.cache[cache_key] = df.copy()
        self.cache_timestamps[cache_key] = datetime.now()
        
        logger.info(f"Market data hazır: {symbol} | {len(df)} mum | TF: {timeframe}")
        
        return df
    
    def preprocess_data(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Veriyi temizle ve hazırla.
        
        Args:
            df: Ham OHLCV DataFrame
        
        Returns:
            Temizlenmiş DataFrame
        """
        if df.empty:
            return df
        
        df = df.copy()
        
        # Eksik değer kontrolü
        null_count = df.isnull().sum().sum()
        if null_count > 0:
            logger.warning(f"Eksik değer bulundu: {null_count}")
            df = df.fillna(method='ffill').fillna(method='bfill')
        
        # Duplike satır kontrolü
        dup_count = df.index.duplicated().sum()
        if dup_count > 0:
            logger.warning(f"Duplike satır bulundu: {dup_count}")
            df = df[~df.index.duplicated(keep='last')]
        
        # Sıralama (kronolojik)
        df = df.sort_index()
        
        # Negatif değer kontrolü
        for col in ['open', 'high', 'low', 'close', 'volume']:
            if col in df.columns and (df[col] < 0).any():
                logger.warning(f"Negatif değer bulundu: {col}")
                df[col] = df[col].abs()
        
        # High/Low tutarlılık kontrolü
        df['high'] = df[['high', 'open', 'close']].max(axis=1)
        df['low'] = df[['low', 'open', 'close']].min(axis=1)
        
        return df
    
    def calculate_basic_indicators(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Temel teknik indikatörleri hesapla.
        
        Args:
            df: OHLCV DataFrame
        
        Returns:
            İndikatörlü DataFrame
        """
        if df.empty or len(df) < 20:
            return df
        
        df = df.copy()
        
        # ATR (Average True Range)
        df['atr'] = self._calculate_atr(df, period=14)
        
        # EMA'lar
        df['ema_20'] = df['close'].ewm(span=20, adjust=False).mean()
        df['ema_50'] = df['close'].ewm(span=50, adjust=False).mean()
        df['ema_200'] = df['close'].ewm(span=200, adjust=False).mean()
        
        # RSI
        df['rsi'] = self._calculate_rsi(df, period=14)
        
        # ADX (simplified)
        df['adx'] = self._calculate_adx(df, period=14)
        
        # Trend direction
        df['trend'] = np.where(df['ema_20'] > df['ema_50'], 1, -1)
        
        # Price change
        df['pct_change'] = df['close'].pct_change() * 100
        
        # Volatility (ATR as % of price)
        df['volatility'] = (df['atr'] / df['close']) * 100
        
        return df
    
    def _calculate_atr(self, df: pd.DataFrame, period: int = 14) -> pd.Series:
        """ATR hesapla."""
        high = df['high']
        low = df['low']
        close = df['close']
        
        tr1 = high - low
        tr2 = abs(high - close.shift(1))
        tr3 = abs(low - close.shift(1))
        
        tr = pd.concat([tr1, tr2, tr3], axis=1).max(axis=1)
        atr = tr.ewm(span=period, adjust=False).mean()
        
        return atr
    
    def _calculate_rsi(self, df: pd.DataFrame, period: int = 14) -> pd.Series:
        """RSI hesapla."""
        delta = df['close'].diff()
        
        gain = delta.where(delta > 0, 0)
        loss = -delta.where(delta < 0, 0)
        
        avg_gain = gain.ewm(span=period, adjust=False).mean()
        avg_loss = loss.ewm(span=period, adjust=False).mean()
        
        rs = avg_gain / avg_loss.replace(0, np.inf)
        rsi = 100 - (100 / (1 + rs))
        
        return rsi
    
    def _calculate_adx(self, df: pd.DataFrame, period: int = 14) -> pd.Series:
        """Basitleştirilmiş ADX hesapla."""
        high = df['high']
        low = df['low']
        close = df['close']
        
        # +DM ve -DM
        plus_dm = high.diff()
        minus_dm = -low.diff()
        
        plus_dm = plus_dm.where((plus_dm > minus_dm) & (plus_dm > 0), 0)
        minus_dm = minus_dm.where((minus_dm > plus_dm) & (minus_dm > 0), 0)
        
        # ATR
        atr = self._calculate_atr(df, period)
        
        # Smooth +DI ve -DI
        plus_di = 100 * (plus_dm.ewm(span=period, adjust=False).mean() / atr)
        minus_di = 100 * (minus_dm.ewm(span=period, adjust=False).mean() / atr)
        
        # DX
        dx = 100 * abs(plus_di - minus_di) / (plus_di + minus_di + 0.0001)
        
        # ADX (smoothed DX)
        adx = dx.ewm(span=period, adjust=False).mean()
        
        return adx
    
    def get_latest_price(self, symbol: str) -> float:
        """
        Güncel fiyatı döndür.
        
        Args:
            symbol: Trading çifti
        
        Returns:
            Son fiyat
        """
        ticker = self.exchange.fetch_ticker(symbol)
        return ticker.get('last', 0.0)
    
    def get_multi_timeframe_data(
        self,
        symbol: str,
        timeframes: List[str] = ['1h', '4h', '1d']
    ) -> Dict[str, pd.DataFrame]:
        """
        Birden fazla zaman diliminde veri çek.
        
        Args:
            symbol: Trading çifti
            timeframes: Zaman dilimleri listesi
        
        Returns:
            Timeframe -> DataFrame dictionary
        """
        data = {}
        
        for tf in timeframes:
            df = self.get_market_data(symbol, tf)
            if not df.empty:
                data[tf] = df
        
        return data
    
    def get_data_summary(self, df: pd.DataFrame) -> Dict:
        """
        Veri özeti döndür.
        
        Args:
            df: OHLCV DataFrame
        
        Returns:
            Özet bilgiler
        """
        if df.empty:
            return {}
        
        latest = df.iloc[-1]
        
        return {
            'total_bars': len(df),
            'start_time': df.index[0].isoformat() if len(df) > 0 else None,
            'end_time': df.index[-1].isoformat() if len(df) > 0 else None,
            'latest_close': float(latest['close']),
            'latest_volume': float(latest['volume']),
            'atr_14': float(latest.get('atr', 0)),
            'rsi_14': float(latest.get('rsi', 50)),
            'adx_14': float(latest.get('adx', 0)),
            'trend': 'BULLISH' if latest.get('trend', 0) > 0 else 'BEARISH',
            'volatility_pct': float(latest.get('volatility', 0)),
            '24h_change_pct': float(df['pct_change'].iloc[-24:].sum()) if len(df) >= 24 else 0
        }
    
    def clear_cache(self, symbol: str = None) -> None:
        """
        Cache'i temizle.
        
        Args:
            symbol: Spesifik sembol için temizle (None = tümü)
        """
        if symbol:
            keys_to_remove = [k for k in self.cache.keys() if k.startswith(symbol)]
            for key in keys_to_remove:
                del self.cache[key]
                del self.cache_timestamps[key]
            logger.debug(f"Cache temizlendi: {symbol}")
        else:
            self.cache.clear()
            self.cache_timestamps.clear()
            logger.debug("Tüm cache temizlendi")
    
    def validate_data_quality(self, df: pd.DataFrame, min_bars: int = 100) -> Tuple[bool, str]:
        """
        Veri kalitesini kontrol et.
        
        Args:
            df: OHLCV DataFrame
            min_bars: Minimum mum sayısı
        
        Returns:
            (valid, message) tuple
        """
        if df.empty:
            return False, "DataFrame boş"
        
        if len(df) < min_bars:
            return False, f"Yetersiz veri: {len(df)} < {min_bars}"
        
        # Null kontrolü
        null_pct = df.isnull().sum().sum() / (len(df) * len(df.columns)) * 100
        if null_pct > 5:
            return False, f"Çok fazla eksik değer: {null_pct:.1f}%"
        
        # ATR kontrolü (0 olmamalı)
        if 'atr' in df.columns and df['atr'].iloc[-1] <= 0:
            return False, "ATR hesaplanamadı"
        
        return True, "OK"
