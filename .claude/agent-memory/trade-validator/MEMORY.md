# Trade Validator Memory Index

## Validated Patterns
- [pattern_adx_wilder_smoothing.md](pattern_adx_wilder_smoothing.md) — Known-good ADX/Wilder's smoothing implementation details
- [pattern_ob_fvg_sr_logic.md](pattern_ob_fvg_sr_logic.md) — OB/FVG S/R adjustment logic and proximity thresholds

## Known Issues / Edge Cases
- [issue_regime_kline_format.md](issue_regime_kline_format.md) — detect_regime receives raw Binance klines but expects dict-keyed candles (FAIL)
- [issue_sr_collapse.md](issue_sr_collapse.md) — support==resistance edge case not guarded after OB/FVG adjustment
- [issue_atr_zero.md](issue_atr_zero.md) — ATR==0 causes division-by-zero path in _calculate_sr (range validation bypassed)
- [issue_reconciler_tp_qty.md](issue_reconciler_tp_qty.md) — Retry TP1 in reconciler uses current pos_qty not original split qty (over-orders)
- [issue_regime_scale_zero.md](issue_regime_scale_zero.md) — position_scale=0.0 for TRENDING causes zero-size order that silently skips (WARN)

## Validation Sessions
- 2026-03-19: market_regime.py + hedge_bot.py — regime gate, dynamic threshold, OB/FVG S/R
- 2026-03-19: hedge_bot.py TP split logic + scanner.py setup grading — see new issues below
- 2026-03-19: hedge_agent.py Phase 1C — wave5 protective hedge, funding tighten, priority matrix, cooldown

## Issues (2026-03-19 — earlier sessions)
- [issue_tp_split_scanner_mismatch.md](issue_tp_split_scanner_mismatch.md) — scanner.py paper-mode always closes 50% at TP1; ignores narrow-range 100% split from hedge_bot
- [issue_wide_range_tp3_no_tracking.md](issue_wide_range_tp3_no_tracking.md) — HedgePosition has no tp3_order_id field; wide-range TP3 order unrecoverable if placement fails
- [issue_grade_b_position_pct_cap.md](issue_grade_b_position_pct_cap.md) — scanner.py does not apply regime scaling; executor.py 2% cap unverified

## Issues (2026-03-19 — Phase 1C hedge_agent.py)
- [issue_wave_context_not_passed_to_hedge_loop.md](issue_wave_context_not_passed_to_hedge_loop.md) — _hedge_loop never passes wave_context to analyze_positions; wave5_protective permanently dead in production (FAIL)
- [issue_tighten_action_unhandled.md](issue_tighten_action_unhandled.md) — action="tighten" emitted for 0.03-0.05% funding but no executor branch exists; signal silently dropped (FAIL)
- [issue_cooldown_not_applied_to_agent.md](issue_cooldown_not_applied_to_agent.md) — HedgeCooldownTracker never used by HedgeAgent; Telegram spams high-urgency alerts every 5s during cooldown window (WARN)
- [issue_priority_matrix_post_execution.md](issue_priority_matrix_post_execution.md) — resolve_hedge_conflicts never called in _hedge_loop; priority matrix is dead code in production (FAIL)
- [issue_reduce_all_no_save_per_trade.md](issue_reduce_all_no_save_per_trade.md) — _execute_hedge_reduce_all saves state only once after full loop; mid-loop error leaves state inconsistent (WARN)

## Issues (2026-03-19 — SL-Hedge Feasibility)
- [issue_sl_hedge_concept.md](issue_sl_hedge_concept.md) — Full SL-Hedge system validation: Binance API constraints, seal conflict, margin, race conditions, reconciler blocker

## Analysis Sessions
- [analysis_sl_alternatives_2026_03_19.md](analysis_sl_alternatives_2026_03_19.md) — SL-Hedge vs. 4 alternatives ranked; trailing SL to TP1 after TP2 is #1 recommendation

## Validation Sessions (2026-03-19 — Trailing SL + STOP type + hedge cap)
- [issue_tp2_threshold_lifecycle.md](issue_tp2_threshold_lifecycle.md) — TP2 threshold 0.25 math validation: PASS with partial-fill edge case noted
- [issue_stop_algo_type.md](issue_stop_algo_type.md) — "STOP" is correct type for /fapi/v1/algoOrder CONDITIONAL; "STOP_LIMIT" is wrong

## Issues (2026-03-19 — Phase 2B/2C portfolio_risk.py + shared_wallet.py)
- [issue_portfolio_risk_dead_code.md](issue_portfolio_risk_dead_code.md) — PortfolioRiskManager never imported in src/; all cross-bot budget/drawdown circuit breakers are dead in production (FAIL)
- [issue_shared_wallet_stale_no_gate.md](issue_shared_wallet_stale_no_gate.md) — shared_wallet.stale flag never checked before position sizing; executor trades on potentially zero balance (WARN)
