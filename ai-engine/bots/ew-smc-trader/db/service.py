"""
Database Service
=================
Sinyal ve trade kayıt/sorgulama operasyonları.
Bot manager ve API route'lar tarafından kullanılır.
"""

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import select, desc, func
from sqlalchemy.ext.asyncio import AsyncSession

from db.models import SignalRecord, TradeRecord, PerformanceSnapshot
from loguru import logger


class DBService:
    """Veritabanı CRUD operasyonları."""

    def __init__(self, session: AsyncSession):
        self.session = session

    # ── Signals ───────────────────────────────────────

    async def save_signal(self, signal_data: dict) -> Optional[SignalRecord]:
        """Sinyal kaydet."""
        try:
            record = SignalRecord(
                symbol=signal_data.get("symbol", ""),
                signal_type=signal_data.get("signal", ""),
                direction=signal_data.get("direction", ""),
                ew_score=signal_data.get("ew_score", 0),
                smc_score=signal_data.get("smc_score", 0),
                ai_confidence=signal_data.get("ai_confidence", 0),
                final_score=signal_data.get("final_score", 0),
                current_price=signal_data.get("current_price"),
                entry_price=signal_data.get("entry_price"),
                stop_loss=signal_data.get("stop_loss"),
                take_profit=signal_data.get("take_profit"),
                position_size=signal_data.get("position_size"),
                details=signal_data.get("details"),
            )
            self.session.add(record)
            await self.session.commit()
            await self.session.refresh(record)
            return record
        except Exception as e:
            await self.session.rollback()
            logger.error(f"Signal kayıt hatası: {e}")
            return None

    async def get_signals(
        self,
        symbol: Optional[str] = None,
        limit: int = 50,
    ) -> list[SignalRecord]:
        """Sinyalleri getir."""
        q = select(SignalRecord).order_by(desc(SignalRecord.created_at))
        if symbol:
            q = q.where(SignalRecord.symbol == symbol)
        q = q.limit(limit)
        result = await self.session.execute(q)
        return list(result.scalars().all())

    # ── Trades ────────────────────────────────────────

    async def save_trade(self, position_data: dict, signal_id: Optional[int] = None) -> Optional[TradeRecord]:
        """Trade kaydet."""
        try:
            record = TradeRecord(
                position_id=position_data.get("id", ""),
                signal_id=signal_id,
                symbol=position_data.get("symbol", ""),
                side=position_data.get("side", ""),
                entry_price=position_data.get("entry_price", 0),
                size=position_data.get("size", 0),
                stop_loss=position_data.get("stop_loss"),
                take_profit=position_data.get("take_profit"),
                ew_score=position_data.get("ew_score"),
                smc_score=position_data.get("smc_score"),
                final_score=position_data.get("final_score"),
                status="OPEN",
            )
            self.session.add(record)
            await self.session.commit()
            await self.session.refresh(record)
            return record
        except Exception as e:
            await self.session.rollback()
            logger.error(f"Trade kayıt hatası: {e}")
            return None

    async def close_trade(
        self,
        position_id: str,
        exit_price: float,
        pnl: float,
        pnl_pct: float,
        exit_reason: str,
    ) -> bool:
        """Trade'i kapat."""
        try:
            q = select(TradeRecord).where(TradeRecord.position_id == position_id)
            result = await self.session.execute(q)
            record = result.scalar_one_or_none()
            if not record:
                return False

            record.exit_price = exit_price
            record.pnl = pnl
            record.pnl_pct = pnl_pct
            record.exit_reason = exit_reason
            record.status = "CLOSED"
            record.closed_at = datetime.now(timezone.utc)

            await self.session.commit()
            return True
        except Exception as e:
            await self.session.rollback()
            logger.error(f"Trade kapatma hatası: {e}")
            return False

    async def get_open_trades(self) -> list[TradeRecord]:
        q = (
            select(TradeRecord)
            .where(TradeRecord.status == "OPEN")
            .order_by(desc(TradeRecord.opened_at))
        )
        result = await self.session.execute(q)
        return list(result.scalars().all())

    async def get_trade_history(self, limit: int = 100) -> list[TradeRecord]:
        q = (
            select(TradeRecord)
            .where(TradeRecord.status == "CLOSED")
            .order_by(desc(TradeRecord.closed_at))
            .limit(limit)
        )
        result = await self.session.execute(q)
        return list(result.scalars().all())

    # ── Performance ───────────────────────────────────

    async def save_performance_snapshot(self, perf: dict) -> None:
        """Performans snapshot'ı kaydet."""
        try:
            record = PerformanceSnapshot(
                balance=perf.get("current_balance", 0),
                total_pnl=perf.get("total_pnl", 0),
                total_return_pct=perf.get("total_return_pct", 0),
                total_trades=perf.get("total_trades", 0),
                win_rate=perf.get("win_rate", 0),
                max_drawdown_pct=perf.get("max_drawdown_pct", 0),
                open_positions=perf.get("open_positions", 0),
            )
            self.session.add(record)
            await self.session.commit()
        except Exception as e:
            await self.session.rollback()
            logger.error(f"Performance kayıt hatası: {e}")

    async def get_equity_curve(self, limit: int = 500) -> list[PerformanceSnapshot]:
        q = (
            select(PerformanceSnapshot)
            .order_by(PerformanceSnapshot.timestamp)
            .limit(limit)
        )
        result = await self.session.execute(q)
        return list(result.scalars().all())

    # ── Stats ─────────────────────────────────────────

    async def get_trade_stats(self) -> dict:
        """Genel trade istatistikleri."""
        total = await self.session.execute(
            select(func.count()).select_from(TradeRecord).where(TradeRecord.status == "CLOSED")
        )
        winners = await self.session.execute(
            select(func.count()).select_from(TradeRecord).where(
                TradeRecord.status == "CLOSED", TradeRecord.pnl > 0
            )
        )
        total_pnl = await self.session.execute(
            select(func.sum(TradeRecord.pnl)).where(TradeRecord.status == "CLOSED")
        )

        total_count = total.scalar() or 0
        win_count = winners.scalar() or 0
        pnl_sum = total_pnl.scalar() or 0

        return {
            "total_trades": total_count,
            "winners": win_count,
            "losers": total_count - win_count,
            "win_rate": (win_count / total_count * 100) if total_count else 0,
            "total_pnl": round(pnl_sum, 2),
        }
