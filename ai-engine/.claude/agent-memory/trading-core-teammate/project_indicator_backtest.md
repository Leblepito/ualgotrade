---
name: indicator_backtest_engine
description: Indicator-based backtest engine using real Binance OHLCV — location, design decisions, test status
type: project
---

Implemented 2026-03-28. Three files added:

- `src/services/indicator_backtest.py` — core engine
- `src/api/endpoints/strategies.py` — added `IndicatorBacktestRequest` model + `POST /strategies/indicator-backtest` endpoint
- `tests/test_indicator_backtest.py` — 16 tests, all passing

**Why:** Frontend backtest page needed a real indicator-based engine that doesn't fall back to synthetic data. Existing `backtest_engine.py` runs LLM-generated strategy code; this new engine is declarative (RSI/MACD/BB config dict).

**Key design decisions:**
- `fetch_binance_ohlcv_strict` raises `RuntimeError` (-> 503) on any Binance failure — no synthetic fallback
- ATR-based SL/TP: SL = entry ± ATR * sl_mult (default 1.5), TP = entry ± ATR * tp_mult (default 2.5)
- Position sizing: 2% equity risk per trade, capped at 25% equity (matches trading invariants)
- Confluence modes: AND (all active indicators must agree) or OR (min_confluence indicators agree)
- Entry modes: long_short | long_only | short_only
- Equity curve sampled to max 200 points; trade log capped at 500 entries for response size
- Per-indicator win rate stats returned in `indicator_stats` field

**Pre-existing test failure (unrelated):** `tests/test_ew_smc_bot.py::test_reset_all_orders_places_orders_for_state_trades` was already failing before this work.

**How to apply:** When extending indicator coverage (e.g., adding VWAP, ATR, MACD divergence), add to `generate_indicator_signals()` following the same bull_votes/bear_votes pattern. Keep `fetch_binance_ohlcv_strict` strict — no fallback ever.
