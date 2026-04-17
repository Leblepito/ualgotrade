"""
Shared Exchange Base
=====================
Tüm trading botları tarafından import edilen ortak CCXT wrapper.
Temel exchange bağlantı, order yönetimi, simülasyon modu.

Kullanım (bot içinden):
    import sys; sys.path.insert(0, "../_shared")
    from exchange_base import ExchangeBase
"""

import os
from typing import Optional, Dict, List, Any
from loguru import logger

try:
    import ccxt
except ImportError:
    ccxt = None


class ExchangeBase:
    """Ortak exchange bağlantı sınıfı."""

    def __init__(
        self,
        exchange_name: str = "binance",
        api_key: Optional[str] = None,
        api_secret: Optional[str] = None,
        testnet: bool = False,
        market_type: str = "spot",
    ):
        self.exchange_name = exchange_name
        self.api_key = api_key or os.environ.get("BINANCE_API_KEY", "")
        self.api_secret = api_secret or os.environ.get("BINANCE_API_SECRET", "")
        self.testnet = testnet
        self.market_type = market_type
        self._exchange = None

    def connect(self) -> bool:
        """Exchange'e bağlan."""
        if ccxt is None:
            logger.error("ccxt paketi yüklü değil")
            return False

        try:
            exchange_class = getattr(ccxt, self.exchange_name)
            config = {
                "apiKey": self.api_key,
                "secret": self.api_secret,
                "enableRateLimit": True,
                "options": {"defaultType": self.market_type},
            }

            if self.testnet:
                config["sandbox"] = True

            self._exchange = exchange_class(config)
            self._exchange.load_markets()
            logger.info(f"✅ {self.exchange_name} bağlantısı başarılı")
            return True
        except Exception as e:
            logger.error(f"❌ Exchange bağlantı hatası: {e}")
            return False

    @property
    def exchange(self):
        return self._exchange

    def fetch_ohlcv(
        self,
        symbol: str,
        timeframe: str = "1h",
        limit: int = 100,
    ) -> List:
        """OHLCV verisi çek."""
        if not self._exchange:
            return []
        return self._exchange.fetch_ohlcv(symbol, timeframe, limit=limit)

    def fetch_ticker(self, symbol: str) -> Dict:
        """Anlık fiyat."""
        if not self._exchange:
            return {}
        return self._exchange.fetch_ticker(symbol)

    def fetch_balance(self) -> Dict:
        """Bakiye."""
        if not self._exchange:
            return {}
        return self._exchange.fetch_balance()

    def create_order(
        self,
        symbol: str,
        side: str,
        amount: float,
        order_type: str = "market",
        price: Optional[float] = None,
        params: Optional[Dict] = None,
    ) -> Dict:
        """Order oluştur."""
        if not self._exchange:
            return {}
        return self._exchange.create_order(
            symbol, order_type, side, amount, price, params or {}
        )

    def is_connected(self) -> bool:
        return self._exchange is not None
