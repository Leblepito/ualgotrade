---
name: FAZ 6 Signal Engine Implementation
description: Signal engine, risk manager, scheduler jobs, and enhanced endpoints added in FAZ 6
type: project
---

FAZ 6 signal engine work is complete. Five files were created or enhanced.

**Why:** FAZ 6 required a production-grade signal dispatch pipeline with pre-trade risk gating and bar-close scheduling.

**How to apply:** When making changes to signal generation, trade dispatch, or risk limits, touch these files and follow the patterns established here.

## Files created
- `ai-engine/src/services/signal_engine.py` — `SignalEngine` class + module singleton `signal_engine`. Fetches Binance klines, runs strategy via sandbox_runner (with subprocess fallback), persists to `ualgo_signal`, dispatches via `RiskManager`.
- `ai-engine/src/services/risk_manager.py` — `RiskManager` class. 6 ordered checks: kill switch, open position count, daily loss %, position size %, daily trade count, duplicate position guard. `emergency_shutdown(bot_id)` closes positions via BotOrchestrator and activates the persistent kill switch.

## Files enhanced
- `ai-engine/src/tasks/scheduler.py` — Added `CronTrigger` import and 6 signal engine jobs (1m/5m/15m/1h/4h/1d), each staggered by 2-4 seconds to avoid DB pool contention. `max_instances=1, coalesce=True` on every job.
- `ai-engine/src/api/endpoints/execution.py` — Added `POST /execution/emergency-stop?bot_id=...` endpoint calling `RiskManager.emergency_shutdown`.
- `ai-engine/src/api/endpoints/signals.py` — Added `GET /active` (pending+approved with timeframe/symbol filters) and `POST /manual` (admin signal injection).

## Key design decisions
- `sandbox_runner` is imported with try/except — subprocess fallback ensures signal checks work even before teammate 1's sandbox is merged.
- `trading_bots` table is queried for running bots; table-not-found exceptions are caught and degraded gracefully (returns empty list).
- `_get_account_balance` delegates to the BotOrchestrator singleton's trading client — no duplicate Binance client instantiation.
