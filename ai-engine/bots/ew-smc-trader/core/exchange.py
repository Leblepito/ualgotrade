"""
uAlgoTrade Bot - Exchange Manager
Binance API wrapper (ccxt kullanarak)
"""

import time
from typing import Dict, List, Optional, Any
from datetime import datetime

import ccxt
import pandas as pd
from loguru import logger


class ExchangeManager:
    """
    Binance API wrapper sınıfı.
    Paper trading ve live trading modlarını destekler.
    """
    
    def __init__(self, config: dict):
        """
        Exchange manager'ı başlat.
        
        Args:
            config: Exchange yapılandırması
        """
        self.config = config
        self.exchange = None
        self.is_testnet = config.get('testnet', False)
        self.market_type = config.get('market_type', 'spot')
        
        # Paper trading için simüle edilmiş bakiye
        self.paper_mode = config.get('trading_mode', 'paper') == 'paper'
        self.paper_balance = {}
        self.paper_orders = []
        
        self._initialize_exchange()
    
    def _initialize_exchange(self) -> None:
        """Exchange bağlantısını başlat."""
        self.simulation_mode = False
        
        try:
            api_key = self.config.get('api_key', '')
            api_secret = self.config.get('api_secret', '')
            
            # API key kontrolü
            has_api_keys = bool(api_key and api_secret and 
                               not api_key.startswith('${') and 
                               not api_secret.startswith('${'))
            
            exchange_options = {
                'enableRateLimit': self.config.get('rate_limit', True),
                'options': {
                    'defaultType': self.market_type,
                    'adjustForTimeDifference': True,
                }
            }
            
            # API key varsa ekle
            if has_api_keys:
                exchange_options['apiKey'] = api_key
                exchange_options['secret'] = api_secret
            
            # Testnet ayarları
            if self.is_testnet:
                exchange_options['options']['testnet'] = True
                if self.market_type == 'futures':
                    exchange_options['urls'] = {
                        'api': {
                            'public': 'https://demo-fapi.binance.com/fapi/v1',
                            'private': 'https://demo-fapi.binance.com/fapi/v1',
                        }
                    }
            
            self.exchange = ccxt.binance(exchange_options)
            
            # Bağlantıyı test et (public endpoint)
            self.exchange.load_markets()
            
            logger.info(
                f"✅ Exchange bağlantısı kuruldu | "
                f"Mode: {'Testnet' if self.is_testnet else 'Mainnet'} | "
                f"Type: {self.market_type} | "
                f"API Keys: {'Yes' if has_api_keys else 'No (Public Only)'}"
            )
            
        except Exception as e:
            logger.warning(f"Exchange bağlantı hatası, simülasyon moduna geçiliyor: {e}")
            self.simulation_mode = True
            self._setup_simulation_mode()
    
    def _setup_simulation_mode(self) -> None:
        """Simülasyon modu için mock exchange oluştur."""
        logger.info("🔄 Simülasyon modu aktif - Gerçek exchange yerine örnek veri kullanılacak")
        self.exchange = None
        
        # Simülasyon fiyatları
        self._sim_prices = {
            'BTC/USDT': 85000.0,
            'ETH/USDT': 3200.0,
            'BNB/USDT': 580.0,
            'SOL/USDT': 145.0,
            'XRP/USDT': 0.52
        }
    
    def fetch_ohlcv(
        self, 
        symbol: str, 
        timeframe: str = '1h', 
        limit: int = 500,
        since: Optional[int] = None
    ) -> pd.DataFrame:
        """
        OHLCV (mum) verilerini çek.
        
        Args:
            symbol: Trading çifti (örn: 'BTC/USDT')
            timeframe: Zaman dilimi (örn: '1h', '4h', '1d')
            limit: Maksimum mum sayısı
            since: Başlangıç timestamp (ms)
        
        Returns:
            OHLCV DataFrame
        """
        # Simülasyon modunda örnek veri üret
        if self.simulation_mode:
            return self._generate_simulation_ohlcv(symbol, timeframe, limit)
        
        try:
            ohlcv = self.exchange.fetch_ohlcv(
                symbol=symbol,
                timeframe=timeframe,
                limit=limit,
                since=since
            )
            
            if not ohlcv:
                logger.warning(f"Veri alınamadı: {symbol}")
                return pd.DataFrame()
            
            df = pd.DataFrame(
                ohlcv,
                columns=['timestamp', 'open', 'high', 'low', 'close', 'volume']
            )
            
            # Timestamp'i datetime'a çevir
            df['timestamp'] = pd.to_datetime(df['timestamp'], unit='ms')
            df.set_index('timestamp', inplace=True)
            
            # Veri tiplerini düzelt
            for col in ['open', 'high', 'low', 'close', 'volume']:
                df[col] = df[col].astype(float)
            
            logger.debug(f"OHLCV çekildi: {symbol} | {len(df)} mum | TF: {timeframe}")
            
            return df
            
        except Exception as e:
            logger.error(f"OHLCV çekme hatası ({symbol}): {e}")
            return pd.DataFrame()
    
    def _generate_simulation_ohlcv(
        self, 
        symbol: str, 
        timeframe: str, 
        limit: int
    ) -> pd.DataFrame:
        """Simülasyon için örnek OHLCV verisi üret."""
        import numpy as np
        
        # Zaman dilimi -> dakika
        tf_minutes = {
            '1m': 1, '5m': 5, '15m': 15, '30m': 30,
            '1h': 60, '4h': 240, '1d': 1440
        }
        minutes = tf_minutes.get(timeframe, 60)
        
        # Başlangıç fiyatı
        base_price = self._sim_prices.get(symbol, 50000.0)
        
        # Zaman serisi oluştur
        end_time = datetime.utcnow().replace(minute=0, second=0, microsecond=0)
        timestamps = pd.date_range(
            end=end_time,
            periods=limit,
            freq=f'{minutes}min'
        )
        
        # Rastgele fiyat hareketi (random walk)
        np.random.seed(42)  # Tekrarlanabilirlik için
        returns = np.random.normal(0, 0.002, limit)  # %0.2 volatilite
        cumulative_returns = np.cumsum(returns)
        
        # OHLCV verisi oluştur
        closes = base_price * (1 + cumulative_returns)
        
        # Gerçekçi OHLC oluştur
        volatility = base_price * 0.005  # %0.5 intrabar volatilite
        
        data = []
        for i, (ts, close) in enumerate(zip(timestamps, closes)):
            high = close + np.random.uniform(0, volatility)
            low = close - np.random.uniform(0, volatility)
            open_price = closes[i-1] if i > 0 else close
            volume = np.random.uniform(100, 1000) * (base_price / 1000)
            
            data.append({
                'timestamp': ts,
                'open': open_price,
                'high': high,
                'low': low,
                'close': close,
                'volume': volume
            })
        
        df = pd.DataFrame(data)
        df.set_index('timestamp', inplace=True)
        
        logger.debug(f"[SIM] OHLCV üretildi: {symbol} | {len(df)} mum | TF: {timeframe}")
        
        return df
    
    def fetch_ticker(self, symbol: str) -> Dict[str, Any]:
        """
        Güncel ticker (fiyat) bilgisini çek.
        
        Args:
            symbol: Trading çifti
        
        Returns:
            Ticker bilgileri dict
        """
        # Simülasyon modu
        if self.simulation_mode:
            base_price = self._sim_prices.get(symbol, 50000.0)
            spread = base_price * 0.0001  # %0.01 spread
            return {
                'symbol': symbol,
                'last': base_price,
                'bid': base_price - spread,
                'ask': base_price + spread,
                'high': base_price * 1.02,
                'low': base_price * 0.98,
                'volume': 10000,
                'quote_volume': 10000 * base_price,
                'timestamp': int(time.time() * 1000),
                'datetime': datetime.utcnow().isoformat()
            }
        
        try:
            ticker = self.exchange.fetch_ticker(symbol)
            
            return {
                'symbol': ticker['symbol'],
                'last': ticker['last'],
                'bid': ticker['bid'],
                'ask': ticker['ask'],
                'high': ticker['high'],
                'low': ticker['low'],
                'volume': ticker['baseVolume'],
                'quote_volume': ticker['quoteVolume'],
                'timestamp': ticker['timestamp'],
                'datetime': ticker['datetime']
            }
            
        except Exception as e:
            logger.error(f"Ticker çekme hatası ({symbol}): {e}")
            return {}
    
    def fetch_balance(self) -> Dict[str, Any]:
        """
        Hesap bakiyesini çek.
        Paper trading modunda simüle edilmiş bakiye döndürür.
        
        Returns:
            Bakiye bilgileri dict
        """
        if self.paper_mode:
            return self._get_paper_balance()
        
        try:
            balance = self.exchange.fetch_balance()
            
            # Sadece USDT ve pozitif bakiyeleri filtrele
            filtered = {
                'USDT': {
                    'free': balance.get('USDT', {}).get('free', 0),
                    'used': balance.get('USDT', {}).get('used', 0),
                    'total': balance.get('USDT', {}).get('total', 0)
                }
            }
            
            # Pozitif bakiyeli coinleri ekle
            for coin, values in balance.items():
                if isinstance(values, dict) and values.get('total', 0) > 0:
                    if coin not in ['USDT', 'info', 'free', 'used', 'total']:
                        filtered[coin] = values
            
            return filtered
            
        except Exception as e:
            logger.error(f"Bakiye çekme hatası: {e}")
            return {}
    
    def _get_paper_balance(self) -> Dict[str, Any]:
        """Paper trading için simüle edilmiş bakiye."""
        if not self.paper_balance:
            initial = self.config.get('initial_balance', 10000.0)
            self.paper_balance = {
                'USDT': {
                    'free': initial,
                    'used': 0.0,
                    'total': initial
                }
            }
        return self.paper_balance
    
    def set_paper_balance(self, balance: float) -> None:
        """Paper trading bakiyesini ayarla."""
        self.paper_balance = {
            'USDT': {
                'free': balance,
                'used': 0.0,
                'total': balance
            }
        }
    
    def create_order(
        self,
        symbol: str,
        side: str,  # 'buy' veya 'sell'
        order_type: str,  # 'market' veya 'limit'
        amount: float,
        price: Optional[float] = None,
        params: Optional[dict] = None
    ) -> Dict[str, Any]:
        """
        Emir oluştur.
        Paper trading modunda simüle edilmiş emir döndürür.
        
        Args:
            symbol: Trading çifti
            side: Alış/satış yönü
            order_type: Emir tipi
            amount: Miktar
            price: Fiyat (limit emirler için)
            params: Ek parametreler (SL, TP vb.)
        
        Returns:
            Emir bilgileri dict
        """
        if self.paper_mode:
            return self._create_paper_order(symbol, side, order_type, amount, price, params)
        
        try:
            order = self.exchange.create_order(
                symbol=symbol,
                type=order_type,
                side=side,
                amount=amount,
                price=price,
                params=params or {}
            )
            
            logger.info(
                f"✅ Emir oluşturuldu | "
                f"ID: {order['id']} | "
                f"{symbol} {side.upper()} {amount} @ {price or 'MARKET'}"
            )
            
            return order
            
        except Exception as e:
            logger.error(f"Emir oluşturma hatası: {e}")
            return {}
    
    def _create_paper_order(
        self,
        symbol: str,
        side: str,
        order_type: str,
        amount: float,
        price: Optional[float] = None,
        params: Optional[dict] = None
    ) -> Dict[str, Any]:
        """Paper trading için simüle edilmiş emir."""
        # Güncel fiyatı al
        if price is None:
            ticker = self.fetch_ticker(symbol)
            price = ticker.get('last', 0)
        
        order_id = f"PAPER_{int(time.time() * 1000)}"
        
        order = {
            'id': order_id,
            'symbol': symbol,
            'type': order_type,
            'side': side,
            'amount': amount,
            'price': price,
            'cost': amount * price,
            'filled': amount,
            'remaining': 0,
            'status': 'closed',
            'timestamp': int(time.time() * 1000),
            'datetime': datetime.utcnow().isoformat(),
            'params': params or {},
            'paper': True
        }
        
        self.paper_orders.append(order)
        
        # Paper balance güncelle
        cost = amount * price
        if side == 'buy':
            self.paper_balance['USDT']['free'] -= cost
            self.paper_balance['USDT']['used'] += cost
        else:
            self.paper_balance['USDT']['free'] += cost
            self.paper_balance['USDT']['used'] -= min(cost, self.paper_balance['USDT']['used'])
        
        logger.info(
            f"📝 [PAPER] Emir oluşturuldu | "
            f"ID: {order_id} | "
            f"{symbol} {side.upper()} {amount:.6f} @ {price:.2f}"
        )
        
        return order
    
    def cancel_order(self, order_id: str, symbol: str) -> bool:
        """
        Emri iptal et.
        
        Args:
            order_id: Emir ID
            symbol: Trading çifti
        
        Returns:
            Başarılı ise True
        """
        if self.paper_mode:
            logger.info(f"📝 [PAPER] Emir iptal edildi: {order_id}")
            return True
        
        try:
            self.exchange.cancel_order(order_id, symbol)
            logger.info(f"✅ Emir iptal edildi: {order_id}")
            return True
            
        except Exception as e:
            logger.error(f"Emir iptal hatası: {e}")
            return False
    
    def fetch_open_orders(self, symbol: Optional[str] = None) -> List[Dict]:
        """
        Açık emirleri çek.
        
        Args:
            symbol: Trading çifti (opsiyonel, tüm emirler için None)
        
        Returns:
            Açık emirler listesi
        """
        if self.paper_mode:
            return [o for o in self.paper_orders if o['status'] == 'open']
        
        try:
            orders = self.exchange.fetch_open_orders(symbol)
            return orders
            
        except Exception as e:
            logger.error(f"Açık emir çekme hatası: {e}")
            return []
    
    def get_min_order_amount(self, symbol: str) -> float:
        """
        Minimum emir miktarını döndür.
        
        Args:
            symbol: Trading çifti
        
        Returns:
            Minimum miktar
        """
        try:
            market = self.exchange.market(symbol)
            return market.get('limits', {}).get('amount', {}).get('min', 0.001)
        except (KeyError, IndexError, TypeError, ccxt.BaseError) as e:
            logger.warning("Failed to get min order amount for %s: %s", symbol, e)
            return 0.001
    
    def get_price_precision(self, symbol: str) -> int:
        """
        Fiyat hassasiyetini döndür.
        
        Args:
            symbol: Trading çifti
        
        Returns:
            Ondalık basamak sayısı
        """
        try:
            market = self.exchange.market(symbol)
            return market.get('precision', {}).get('price', 2)
        except (KeyError, IndexError, TypeError, ccxt.BaseError) as e:
            logger.warning("Failed to get price precision for %s: %s", symbol, e)
            return 2
    
    def get_amount_precision(self, symbol: str) -> int:
        """
        Miktar hassasiyetini döndür.
        
        Args:
            symbol: Trading çifti
        
        Returns:
            Ondalık basamak sayısı
        """
        try:
            market = self.exchange.market(symbol)
            return market.get('precision', {}).get('amount', 6)
        except (KeyError, IndexError, TypeError, ccxt.BaseError) as e:
            logger.warning("Failed to get amount precision for %s: %s", symbol, e)
            return 6
    
    def is_connected(self) -> bool:
        """Exchange bağlantısını kontrol et."""
        try:
            self.exchange.fetch_time()
            return True
        except (ccxt.BaseError, ConnectionError, TimeoutError, OSError) as e:
            logger.warning("Exchange connection check failed: %s", e)
            return False
    
    def close(self) -> None:
        """Bağlantıyı kapat."""
        if self.exchange:
            self.exchange = None
            logger.info("Exchange bağlantısı kapatıldı")
