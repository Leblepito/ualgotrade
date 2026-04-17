"""
Bot Manager
============
Mevcut TradingBot sınıfını FastAPI lifecycle içinde yönetir.
Bot loop'u asyncio task olarak çalışır; senkron bot kodları
asyncio.to_thread ile sarılır.
"""

import os
import asyncio
import time
from datetime import datetime, timezone
from typing import Optional, Callable, Awaitable, Any
from pathlib import Path

from loguru import logger


class BotManager:
    """Trading bot'u yöneten singleton."""

    def __init__(self):
        # Durum
        self.is_running: bool = False
        self._task: Optional[asyncio.Task] = None
        self._start_time: Optional[float] = None

        # Bot instance (lazy)
        self._bot = None

        # İstatistik
        self.cycle_count: int = 0
        self._last_signals: list[dict] = []
        self._last_error: Optional[str] = None

        # Callback'ler (WS broadcast için)
        self.on_signal: Optional[Callable[..., Awaitable]] = None
        self.on_trade: Optional[Callable[..., Awaitable]] = None

    # ── Properties ────────────────────────────────────

    @property
    def uptime_seconds(self) -> int:
        if self._start_time:
            return int(time.time() - self._start_time)
        return 0

    @property
    def last_signals(self) -> list[dict]:
        return list(self._last_signals)

    @property
    def bot(self):
        return self._bot

    @property
    def status(self) -> dict:
        perf = {}
        if self._bot and self._bot.paper_trader:
            try:
                perf = self._bot.paper_trader.get_performance_summary()
            except Exception:
                pass

        return {
            "running": self.is_running,
            "uptime_seconds": self.uptime_seconds,
            "cycle_count": self.cycle_count,
            "trading_mode": os.environ.get("TRADING_MODE", "paper"),
            "last_error": self._last_error,
            "active_signals": len(self._last_signals),
            "performance": perf,
        }

    # ── Lifecycle ─────────────────────────────────────

    async def start(self):
        if self.is_running:
            logger.warning("Bot zaten çalışıyor")
            return
        self.is_running = True
        self._start_time = time.time()
        self._task = asyncio.create_task(self._run_loop())
        logger.info("🤖 Bot background task başlatıldı")

    async def stop(self):
        self.is_running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        if self._bot:
            await asyncio.to_thread(self._bot.shutdown)
        logger.info("🛑 Bot durduruldu")

    async def restart(self):
        await self.stop()
        self.cycle_count = 0
        self._last_signals = []
        self._last_error = None
        await self.start()

    # ── Bot Initialization ────────────────────────────

    def _init_bot(self):
        """TradingBot instance'ı oluştur — senkron, to_thread ile çağrılacak."""
        if self._bot is not None:
            return

        import sys
        sys.path.insert(0, str(Path(__file__).parent.parent))
        from main import TradingBot

        config_path = os.environ.get("BOT_CONFIG", "config/config.yaml")
        self._bot = TradingBot(config_path=config_path)

        if not self._bot.initialize():
            raise RuntimeError("Bot başlatılamadı — config veya bağlantı hatası")

        logger.info("✅ TradingBot instance hazır")

    # ── Main Loop ─────────────────────────────────────

    async def _run_loop(self):
        """Ana bot döngüsü."""
        try:
            await asyncio.to_thread(self._init_bot)
        except Exception as e:
            self._last_error = f"Init hatası: {e}"
            logger.error(f"❌ Bot init başarısız: {e}")
            self.is_running = False
            return

        # Parametreler
        interval = int(os.environ.get("ANALYSIS_INTERVAL", "900"))
        symbols_raw = os.environ.get("BOT_SYMBOLS", "")
        timeframe = os.environ.get("BOT_TIMEFRAME", "")

        # Env varsa kullan, yoksa config'den al
        if symbols_raw:
            symbols = [s.strip() for s in symbols_raw.split(",") if s.strip()]
        else:
            symbols = self._bot.config.get("trading", {}).get("symbols", ["BTC/USDT"])

        if not timeframe:
            timeframe = self._bot.config.get("trading", {}).get("timeframe", "1h")

        if not interval:
            interval = self._bot.config.get("trading", {}).get(
                "analysis_interval_seconds", 900
            )

        logger.info(
            f"🔄 Bot loop başladı | "
            f"Interval={interval}s | Symbols={symbols} | TF={timeframe}"
        )

        while self.is_running:
            try:
                self.cycle_count += 1
                cycle_signals: list[dict] = []

                # ── 1. Açık pozisyonları güncelle ──
                if self._bot.paper_trader:
                    closed = await asyncio.to_thread(
                        self._bot.paper_trader.update_positions
                    )
                    if closed:
                        logger.info(f"🔴 {len(closed)} pozisyon kapatıldı")
                        for pos in closed:
                            if self.on_trade:
                                await self.on_trade({
                                    "type": "trade_closed",
                                    "data": pos.to_dict(),
                                    "timestamp": datetime.now(timezone.utc).isoformat(),
                                })

                # ── 2. Her sembol için analiz ──
                for symbol in symbols:
                    signal = await asyncio.to_thread(
                        self._bot._analyze_symbol, symbol, timeframe
                    )

                    if signal and signal.get("signal") not in ("NEUTRAL", None):
                        cycle_signals.append(signal)

                        # WS broadcast
                        if self.on_signal:
                            await self.on_signal({
                                "type": "new_signal",
                                "data": signal,
                                "timestamp": datetime.now(timezone.utc).isoformat(),
                            })

                        # Paper trade execute
                        if (
                            self._bot.paper_trader
                            and self._bot.trading_mode == "paper"
                        ):
                            position = await asyncio.to_thread(
                                self._bot.paper_trader.execute_signal, signal
                            )
                            if position and self.on_trade:
                                await self.on_trade({
                                    "type": "trade_opened",
                                    "data": position.to_dict(),
                                    "timestamp": datetime.now(timezone.utc).isoformat(),
                                })

                # ── 3. State kaydet (her 10 döngüde) ──
                if self._bot.paper_trader and self.cycle_count % 10 == 0:
                    await asyncio.to_thread(
                        self._bot.paper_trader.save_trade_history
                    )
                    await asyncio.to_thread(self._bot.paper_trader.save_state)

                # ── 4. Risk kontrolü ──
                if self._bot.paper_trader:
                    should_stop, reason = (
                        self._bot.paper_trader.risk_manager.should_stop_trading(
                            self._bot.paper_trader.balance,
                            self._bot.paper_trader.initial_balance,
                            self._bot.paper_trader.positions,
                        )
                    )
                    if should_stop:
                        logger.warning(f"⚠️ Risk limit aşıldı: {reason}")
                        await asyncio.to_thread(
                            self._bot.paper_trader.close_all_positions, "RISK_LIMIT"
                        )

                self._last_signals = cycle_signals
                self._last_error = None

                # ── Bekleme ──
                await asyncio.sleep(interval)

            except asyncio.CancelledError:
                raise
            except Exception as e:
                self._last_error = str(e)
                logger.error(f"❌ Döngü hatası: {e}")
                import traceback
                logger.debug(traceback.format_exc())
                await asyncio.sleep(30)  # hata sonrası kısa bekleme

        logger.info("🏁 Bot loop sona erdi")
