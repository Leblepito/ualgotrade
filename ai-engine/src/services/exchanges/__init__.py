"""Multi-exchange adapter registry.

Currently supports Binance only. Future: Coinbase, OKX, Bybit.
"""

from src.services.exchanges.base import ExchangeAdapter
from src.services.exchanges.binance_adapter import BinanceAdapter


def get_adapter(exchange: str = "binance") -> ExchangeAdapter:
    """Factory: get exchange adapter by name."""
    adapters = {
        "binance": BinanceAdapter,
    }
    cls = adapters.get(exchange.lower())
    if cls is None:
        raise ValueError(f"Unsupported exchange: {exchange}. Supported: {list(adapters.keys())}")
    return cls()


__all__ = ["ExchangeAdapter", "BinanceAdapter", "get_adapter"]
