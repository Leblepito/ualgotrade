"""Abstract base class for exchange adapters.

All exchange integrations must implement this interface.
"""

from abc import ABC, abstractmethod


class ExchangeAdapter(ABC):
    """Exchange adapter interface for multi-exchange support."""

    @abstractmethod
    async def verify_api_key(self, key: str, secret: str, testnet: bool) -> dict:
        """Verify API key and return permissions.

        Returns:
            {
                "valid": bool,
                "permissions": list[str],
                "can_withdraw": bool,
                "can_trade": bool,
                "balances": dict[str, float],
            }
        """

    @abstractmethod
    async def get_balance(self, key: str, secret: str, testnet: bool) -> dict:
        """Get account balance.

        Returns:
            {"total_usdt": float, "available_usdt": float, "assets": list}
        """

    @abstractmethod
    async def place_order(
        self, key: str, secret: str, symbol: str, side: str,
        quantity: float, testnet: bool,
    ) -> dict:
        """Place a market order.

        Returns:
            {"order_id": str, "fill_price": float, "quantity": float, "status": str}
        """

    @abstractmethod
    async def close_position(
        self, key: str, secret: str, symbol: str, side: str,
        quantity: float, testnet: bool,
    ) -> dict:
        """Close position with market order (opposite side)."""

    @abstractmethod
    async def get_current_price(self, symbol: str) -> float:
        """Get current market price for symbol."""
