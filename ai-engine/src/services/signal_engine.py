"""Signal Engine — bar-close strategy evaluation and signal dispatch.

Called by APScheduler at each timeframe boundary.  For every running bot whose
timeframe matches the current bar, fetches fresh candles, runs the strategy
through the sandbox, and persists any non-HOLD signal to the database.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any

import httpx
import structlog

from src.services.db import db_pool

logger = structlog.get_logger()

# Timeframe intervals in seconds — used by scheduler to align job cadence
TIMEFRAMES: dict[str, int] = {
    "1m": 60,
    "5m": 300,
    "15m": 900,
    "1h": 3600,
    "4h": 14400,
    "1d": 86400,
}

# Binance kline limit per request (max 1 000; we only need the last 100 bars)
_KLINE_LIMIT = 100

# Binance public base (no auth needed for klines)
_BINANCE_KLINE_URL = "https://api.binance.com/api/v3/klines"


class SignalEngine:
    """Checks active bot strategies on bar close and generates signals.

    Called by APScheduler at each timeframe interval.
    """

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def check_signals(self, timeframe: str) -> list[dict[str, Any]]:
        """Evaluate every running bot whose timeframe matches *timeframe*.

        Steps per bot:
        1. Fetch latest candles from Binance.
        2. Run the strategy code through sandbox_runner.
        3. Parse output ``{action, price, sl, tp, confidence}``.
        4. If action != HOLD, persist a signal record to the DB.

        Args:
            timeframe: One of ``1m``, ``5m``, ``15m``, ``1h``, ``4h``, ``1d``.

        Returns:
            List of generated signal dicts (may be empty).
        """
        generated: list[dict[str, Any]] = []

        bots = await self.get_active_bots_for_timeframe(timeframe)
        if not bots:
            logger.debug(
                "signal_engine.check_signals.no_bots",
                timeframe=timeframe,
            )
            return generated

        logger.info(
            "signal_engine.check_signals.start",
            timeframe=timeframe,
            bot_count=len(bots),
        )

        for bot in bots:
            bot_id: str = str(bot.get("id", "unknown"))
            symbol: str = bot.get("symbol", "BTCUSDT")
            strategy_code: str | None = bot.get("strategy_code")

            if not strategy_code:
                logger.warning(
                    "signal_engine.no_strategy_code",
                    bot_id=bot_id,
                    symbol=symbol,
                )
                continue

            try:
                candles = await self._fetch_candles(symbol, timeframe)
            except Exception as exc:
                logger.error(
                    "signal_engine.candle_fetch_error",
                    bot_id=bot_id,
                    symbol=symbol,
                    error=str(exc),
                )
                continue

            try:
                output = await self._run_strategy(strategy_code, candles, bot_id)
            except Exception as exc:
                logger.error(
                    "signal_engine.strategy_run_error",
                    bot_id=bot_id,
                    symbol=symbol,
                    error=str(exc),
                )
                continue

            action: str = str(output.get("action", "HOLD")).upper()
            if action == "HOLD":
                continue

            signal = await self._persist_signal(
                bot_id=bot_id,
                symbol=symbol,
                timeframe=timeframe,
                action=action,
                output=output,
                strategy_id=str(bot.get("strategy_id", "default")),
            )
            generated.append(signal)

            logger.info(
                "signal_engine.signal_generated",
                signal_id=signal.get("id"),
                bot_id=bot_id,
                symbol=symbol,
                action=action,
                confidence=signal.get("confidence"),
                timeframe=timeframe,
            )

        return generated

    async def dispatch_signal(self, signal: dict[str, Any]) -> dict[str, Any]:
        """Route an approved signal through risk checks and into trade execution.

        Args:
            signal: Signal dict with at least ``id``, ``symbol``, ``direction``,
                    ``entry_price``, ``stop_loss``, ``take_profit``, ``confidence``.

        Returns:
            Execution result dict with keys ``approved``, ``reason``,
            and ``execution`` (if approved).
        """
        from src.services.risk_manager import RiskManager

        risk = RiskManager()

        # Resolve bot config for the signal's strategy — use empty dict as safe fallback
        bot_config: dict[str, Any] = await self._get_bot_config_for_signal(signal)

        check = await risk.can_execute(signal, bot_config)
        if not check["approved"]:
            logger.warning(
                "signal_engine.dispatch_rejected",
                signal_id=signal.get("id"),
                symbol=signal.get("symbol"),
                reason=check["reason"],
            )
            # Persist rejection status in DB
            if signal.get("id"):
                await db_pool.execute(
                    "UPDATE ualgo_signal SET status='rejected' WHERE id=$1",
                    signal["id"],
                )
            return {"approved": False, "reason": check["reason"], "execution": None}

        # Mark as approved
        if signal.get("id"):
            await db_pool.execute(
                "UPDATE ualgo_signal SET status='approved' WHERE id=$1",
                signal["id"],
            )

        # Delegate to the execution layer
        try:
            execution_result = await self._submit_to_execution(signal)
            logger.info(
                "signal_engine.dispatch_executed",
                signal_id=signal.get("id"),
                symbol=signal.get("symbol"),
                result=execution_result,
            )
            return {"approved": True, "reason": None, "execution": execution_result}
        except Exception as exc:
            logger.error(
                "signal_engine.dispatch_execution_error",
                signal_id=signal.get("id"),
                symbol=signal.get("symbol"),
                error=str(exc),
            )
            return {
                "approved": True,
                "reason": None,
                "execution": {"error": str(exc)},
            }

    async def get_active_bots_for_timeframe(
        self, timeframe: str
    ) -> list[dict[str, Any]]:
        """Query the DB for running bots whose timeframe matches *timeframe*.

        Args:
            timeframe: Candle interval string e.g. ``"1h"``.

        Returns:
            List of bot dicts from ``trading_bots`` table.
        """
        try:
            rows = await db_pool.fetch(
                """SELECT id, symbol, timeframe, strategy_code, strategy_id,
                          config, user_id
                   FROM trading_bots
                   WHERE status = 'running'
                     AND timeframe = $1""",
                timeframe,
            )
            return [dict(r) for r in rows]
        except Exception as exc:
            # Table may not exist yet in all envs; degrade gracefully
            logger.warning(
                "signal_engine.get_active_bots_error",
                timeframe=timeframe,
                error=str(exc),
            )
            return []

    # ------------------------------------------------------------------
    # Private helpers
    # ------------------------------------------------------------------

    async def _fetch_candles(
        self, symbol: str, timeframe: str
    ) -> list[dict[str, Any]]:
        """Fetch the latest *_KLINE_LIMIT* candles from Binance REST API.

        Returns list of OHLCV dicts compatible with the strategy harness.
        """
        params = {
            "symbol": symbol.upper(),
            "interval": timeframe,
            "limit": _KLINE_LIMIT,
        }
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(_BINANCE_KLINE_URL, params=params)
            resp.raise_for_status()
            raw: list[list] = resp.json()

        candles: list[dict[str, Any]] = []
        for kline in raw:
            candles.append(
                {
                    "timestamp": datetime.fromtimestamp(
                        int(kline[0]) / 1000, tz=timezone.utc
                    ).isoformat(),
                    "open": float(kline[1]),
                    "high": float(kline[2]),
                    "low": float(kline[3]),
                    "close": float(kline[4]),
                    "volume": float(kline[5]),
                }
            )
        return candles

    async def _run_strategy(
        self,
        strategy_code: str,
        candles: list[dict[str, Any]],
        bot_id: str,
    ) -> dict[str, Any]:
        """Execute strategy code via sandbox_runner (teammate 1) or subprocess fallback.

        Expected return shape::

            {"action": "BUY" | "SELL" | "HOLD",
             "price": float,
             "sl": float,
             "tp": float,
             "confidence": float}

        Any exception propagates to the caller.
        """
        try:
            # Prefer sandbox_runner if available (created by teammate 1)
            from src.services.sandbox_runner import run_strategy_sandbox

            result = await run_strategy_sandbox(
                strategy_code=strategy_code,
                candles=candles,
                context={"bot_id": bot_id},
            )
            return result if isinstance(result, dict) else {}
        except ImportError:
            # Fallback: run via backtest_engine subprocess harness (signal on last bar)
            import asyncio
            import subprocess
            import sys
            import tempfile
            import textwrap

            harness = textwrap.dedent(
                """
import sys, json
import pandas as pd

{strategy_code}

candles = json.loads(sys.stdin.read())
df = pd.DataFrame(candles)
for col in ('open', 'high', 'low', 'close', 'volume'):
    df[col] = df[col].astype(float)

result_df = generate_signals(df)
last = result_df.iloc[-1]
signal_val = int(last.get('signal', 0))
action = "BUY" if signal_val == 1 else "SELL" if signal_val == -1 else "HOLD"
close = float(last.get('close', 0))
confidence = float(last.get('signal_strength', 0.5))
atr = close * 0.015  # 1.5% fallback ATR
sl = close - atr if action == "BUY" else close + atr
tp = close + atr * 2 if action == "BUY" else close - atr * 2
print(json.dumps({{"action": action, "price": close, "sl": sl, "tp": tp, "confidence": confidence}}))
""".format(
                    strategy_code=strategy_code
                )
            )

            with tempfile.NamedTemporaryFile(
                mode="w", suffix=".py", delete=False, encoding="utf-8"
            ) as f:
                f.write(harness)
                script_path = f.name

            stdin_data = json.dumps(candles).encode("utf-8")
            loop = asyncio.get_event_loop()

            import os as _os

            def _run() -> subprocess.CompletedProcess:
                return subprocess.run(
                    [sys.executable, script_path],
                    input=stdin_data,
                    capture_output=True,
                    timeout=30,
                )

            try:
                proc = await asyncio.wait_for(
                    loop.run_in_executor(None, _run), timeout=32
                )
            finally:
                try:
                    _os.unlink(script_path)
                except OSError:
                    pass

            if proc.returncode != 0:
                stderr = proc.stderr.decode("utf-8", errors="replace")[:400]
                raise RuntimeError(f"Strategy subprocess error: {stderr}")

            return json.loads(proc.stdout.decode("utf-8"))

    async def _persist_signal(
        self,
        bot_id: str,
        symbol: str,
        timeframe: str,
        action: str,
        output: dict[str, Any],
        strategy_id: str,
    ) -> dict[str, Any]:
        """Write a signal row to ``ualgo_signal`` and return the persisted dict."""
        direction = "LONG" if action == "BUY" else "SHORT"
        confidence = float(output.get("confidence", 0.5))
        entry_price = output.get("price")
        stop_loss = output.get("sl")
        take_profit = output.get("tp")

        risk_reward: float | None = None
        if entry_price and stop_loss and take_profit:
            risk = abs(float(entry_price) - float(stop_loss))
            reward = abs(float(take_profit) - float(entry_price))
            risk_reward = round(reward / risk, 3) if risk > 0 else None

        reasoning_json = json.dumps(
            {
                "bot_id": bot_id,
                "raw_output": output,
            }
        )

        signal_id = await db_pool.fetchval(
            """INSERT INTO ualgo_signal
               (symbol, direction, confidence, source_agent,
                reasoning, status, strategy_id, timeframe,
                entry_price, stop_loss, take_profit, risk_reward)
               VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11, $12)
               RETURNING id""",
            symbol,
            direction,
            confidence,
            f"signal_engine_bot_{bot_id}",
            reasoning_json,
            "pending",
            strategy_id,
            timeframe,
            float(entry_price) if entry_price is not None else None,
            float(stop_loss) if stop_loss is not None else None,
            float(take_profit) if take_profit is not None else None,
            risk_reward,
        )

        return {
            "id": signal_id,
            "symbol": symbol,
            "direction": direction,
            "confidence": confidence,
            "source_agent": f"signal_engine_bot_{bot_id}",
            "status": "pending",
            "strategy_id": strategy_id,
            "timeframe": timeframe,
            "entry_price": entry_price,
            "stop_loss": stop_loss,
            "take_profit": take_profit,
            "risk_reward": risk_reward,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }

    async def _get_bot_config_for_signal(
        self, signal: dict[str, Any]
    ) -> dict[str, Any]:
        """Retrieve bot config for risk checks; returns empty dict on failure."""
        try:
            source_agent: str = signal.get("source_agent", "")
            if "bot_" in source_agent:
                bot_id = source_agent.split("bot_")[-1]
                row = await db_pool.fetchrow(
                    "SELECT config FROM trading_bots WHERE id = $1", bot_id
                )
                if row and row.get("config"):
                    cfg = row["config"]
                    return cfg if isinstance(cfg, dict) else json.loads(cfg)
        except Exception:
            pass
        return {}

    async def _submit_to_execution(
        self, signal: dict[str, Any]
    ) -> dict[str, Any]:
        """Forward the signal to the bot orchestrator's execution layer.

        Uses the BotOrchestrator singleton when available, otherwise returns
        a paper-trade stub so the pipeline never hard-fails.
        """
        try:
            from src.services.bot.orchestrator_core import BotOrchestrator
            from src.services.ew_smc_bot import _bot_instance

            if _bot_instance:
                # Build a minimal setup dict the orchestrator understands
                setup = {
                    "symbol": signal["symbol"],
                    "direction": signal["direction"],
                    "entry": signal.get("entry_price"),
                    "sl": signal.get("stop_loss"),
                    "tp1": signal.get("take_profit"),
                    "confidence": signal.get("confidence", 0.5),
                    "signal_id": signal.get("id"),
                    "source": "signal_engine",
                }
                result = await _bot_instance._execute_trade(setup)
                return result or {"status": "submitted"}
        except Exception as exc:
            logger.warning(
                "signal_engine.execution_fallback",
                signal_id=signal.get("id"),
                error=str(exc),
            )

        # Paper-trade stub — signal is recorded but no live order placed
        return {
            "status": "paper_trade",
            "signal_id": signal.get("id"),
            "symbol": signal.get("symbol"),
        }


# Module-level singleton — importable by scheduler and endpoints
signal_engine = SignalEngine()
