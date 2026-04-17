"""
Shared Risk Base
=================
Ortak risk kontrol fonksiyonları. Her bot kendi özel risk
kurallarını bunun üzerine ekler.
"""

from typing import Optional
from loguru import logger


class RiskBase:
    """Temel risk yönetimi — tüm botlar kullanır."""

    def __init__(
        self,
        max_risk_per_trade_pct: float = 1.5,
        max_daily_loss_pct: float = 5.0,
        max_open_positions: int = 3,
        kill_switch_drawdown_pct: float = 10.0,
    ):
        self.max_risk_per_trade = max_risk_per_trade_pct
        self.max_daily_loss = max_daily_loss_pct
        self.max_positions = max_open_positions
        self.kill_switch_drawdown = kill_switch_drawdown_pct
        self.daily_pnl: float = 0
        self._killed = False

    def check_position_size(
        self, balance: float, risk_amount: float
    ) -> tuple[bool, str]:
        """Pozisyon büyüklüğü limiti kontrol."""
        max_risk = balance * (self.max_risk_per_trade / 100)
        if risk_amount > max_risk:
            return False, f"Risk {risk_amount:.2f} > max {max_risk:.2f}"
        return True, "OK"

    def check_daily_loss(
        self, current_balance: float, initial_balance: float
    ) -> tuple[bool, str]:
        """Günlük kayıp limiti kontrol."""
        daily_loss_pct = ((initial_balance - current_balance) / initial_balance) * 100
        if daily_loss_pct >= self.max_daily_loss:
            return False, f"Günlük kayıp %{daily_loss_pct:.1f} >= limit %{self.max_daily_loss}"
        return True, "OK"

    def check_kill_switch(
        self, current_balance: float, initial_balance: float
    ) -> tuple[bool, str]:
        """Kill switch — kritik drawdown kontrolü."""
        drawdown_pct = ((initial_balance - current_balance) / initial_balance) * 100
        if drawdown_pct >= self.kill_switch_drawdown:
            self._killed = True
            return True, f"🚨 KILL SWITCH: Drawdown %{drawdown_pct:.1f}"
        return False, "OK"

    def can_open_position(self, open_count: int) -> tuple[bool, str]:
        """Açık pozisyon limiti kontrol."""
        if self._killed:
            return False, "Kill switch aktif — trading durduruldu"
        if open_count >= self.max_positions:
            return False, f"Max pozisyon limiti: {open_count}/{self.max_positions}"
        return True, "OK"

    def calculate_position_size(
        self,
        balance: float,
        entry_price: float,
        stop_loss: float,
        risk_pct: Optional[float] = None,
    ) -> float:
        """Risk bazlı pozisyon büyüklüğü hesapla."""
        risk = risk_pct or self.max_risk_per_trade
        risk_amount = balance * (risk / 100)
        price_risk = abs(entry_price - stop_loss)
        if price_risk == 0:
            return 0
        return risk_amount / price_risk
