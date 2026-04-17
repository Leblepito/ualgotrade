"""
Database Models
================
PostgreSQL tablo tanımları.
Mevcut JSON dosya yapısıyla (trade_history.json, paper_trader_state.json)
birebir uyumlu.
"""

from datetime import datetime, timezone

from sqlalchemy import (
    Column, Integer, String, Float, DateTime, Boolean,
    JSON, ForeignKey, Text, Index,
)
from sqlalchemy.orm import relationship

from db.database import Base


def _utcnow():
    return datetime.now(timezone.utc)


class SignalRecord(Base):
    """Üretilen trading sinyalleri."""
    __tablename__ = "signals"

    id = Column(Integer, primary_key=True, autoincrement=True)
    symbol = Column(String(20), nullable=False, index=True)
    signal_type = Column(String(20), nullable=False)  # BUY, SELL, STRONG_BUY, etc.
    direction = Column(String(10))  # LONG, SHORT

    # Skorlar
    ew_score = Column(Float, default=0)
    smc_score = Column(Float, default=0)
    ai_confidence = Column(Float, default=0)
    final_score = Column(Float, default=0)

    # Fiyat seviyeleri
    current_price = Column(Float)
    entry_price = Column(Float)
    stop_loss = Column(Float)
    take_profit = Column(Float)
    position_size = Column(Float)

    # Detay JSON (EW wave info, SMC OB/FVG detayları vb.)
    details = Column(JSON)

    created_at = Column(DateTime, default=_utcnow, index=True)

    # İlişki
    trades = relationship("TradeRecord", back_populates="signal")

    __table_args__ = (
        Index("ix_signals_symbol_created", "symbol", "created_at"),
    )


class TradeRecord(Base):
    """Açılan ve kapatılan trade'ler."""
    __tablename__ = "trades"

    id = Column(Integer, primary_key=True, autoincrement=True)
    position_id = Column(String(50), unique=True, index=True)  # Mevcut pos.id ile eşleşir
    signal_id = Column(Integer, ForeignKey("signals.id"), nullable=True)

    symbol = Column(String(20), nullable=False, index=True)
    side = Column(String(10), nullable=False)  # LONG, SHORT

    entry_price = Column(Float, nullable=False)
    exit_price = Column(Float)
    size = Column(Float, nullable=False)
    notional_value = Column(Float)  # entry_price * size

    # PnL
    pnl = Column(Float, default=0)
    pnl_pct = Column(Float, default=0)

    # Risk parametreleri
    stop_loss = Column(Float)
    take_profit = Column(Float)

    # Durum
    status = Column(String(20), default="OPEN", index=True)  # OPEN, CLOSED, CANCELLED
    exit_reason = Column(String(50))  # STOP_LOSS, TAKE_PROFIT, MANUAL, RISK_LIMIT

    # Sinyal detayları (snapshot)
    ew_score = Column(Float)
    smc_score = Column(Float)
    final_score = Column(Float)

    opened_at = Column(DateTime, default=_utcnow)
    closed_at = Column(DateTime)

    # İlişki
    signal = relationship("SignalRecord", back_populates="trades")

    __table_args__ = (
        Index("ix_trades_symbol_status", "symbol", "status"),
        Index("ix_trades_opened", "opened_at"),
    )


class PerformanceSnapshot(Base):
    """Periyodik performans kaydı (equity curve verisi)."""
    __tablename__ = "performance_snapshots"

    id = Column(Integer, primary_key=True, autoincrement=True)

    balance = Column(Float, nullable=False)
    total_pnl = Column(Float, default=0)
    total_return_pct = Column(Float, default=0)
    total_trades = Column(Integer, default=0)
    win_rate = Column(Float, default=0)
    max_drawdown_pct = Column(Float, default=0)
    open_positions = Column(Integer, default=0)

    # Ek metrikler
    sharpe_ratio = Column(Float)
    profit_factor = Column(Float)
    avg_win = Column(Float)
    avg_loss = Column(Float)

    timestamp = Column(DateTime, default=_utcnow, index=True)


class BotConfig(Base):
    """Runtime bot konfigürasyonu (DB'de persist)."""
    __tablename__ = "bot_config"

    key = Column(String(100), primary_key=True)
    value = Column(Text, nullable=False)
    description = Column(String(255))
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)
