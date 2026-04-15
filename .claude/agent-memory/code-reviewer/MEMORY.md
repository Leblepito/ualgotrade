# Code Reviewer Agent Memory Index

## Project Patterns
- [pattern_bare_except.md](pattern_bare_except.md) — Recurring bare `except Exception` blocks in binance_trading.py; partially fixed, many remain
- [pattern_sql_injection.md](pattern_sql_injection.md) — signals.py query build is safe (parameterized), but status field is unvalidated enum
- [pattern_docker_user.md](pattern_docker_user.md) — Both Dockerfiles now have USER 1001 before CMD; ai-engine Dockerfile does not COPY scripts/ dir
- [pattern_silent_catch_blocks.md](pattern_silent_catch_blocks.md) — Silent catch blocks across frontend and backend; CoinalyzeFundingScraper TryXxxHistoricalAsync helpers still bare as of 2026-03-18
- [pattern_missing_input_validation.md](pattern_missing_input_validation.md) — String route/query params missing regex or allow-list validation; partially fixed 2026-03-18 (symbol regex added in MarketDataController, [Range] on limit params, but slug/ageGroup/gameId still unvalidated)

## Backend Conventions
- [convention_docker_secrets.md](convention_docker_secrets.md) — AUTH_SIGNING_KEY and AI_ENGINE_SECRET use :? fail-fast syntax; postgres port bound to 127.0.0.1; DB_PASSWORD still has weak dev default `postgres`

## Regime Detection & HedgeBot (2026-03-19)
- [pattern_regime_detection.md](pattern_regime_detection.md) — ADX Wilder smoothing wrong initialization, Binance list-vs-dict format mismatch silences regime gate, TP1 threshold hardcoded, _calculate_sr_enhanced type inconsistency

## Order Seal System (2026-03-19)
- [pattern_order_seal.md](pattern_order_seal.md) — Schema divergences, missing ActiveTrade fields, update_seal omits tp2_quantity, ensure_future deprecation, position_side BOTH causes wrong order side in reconciliation _place_order, float prices vs Decimal, Telegram reconciliation buffer global race
- [pattern_cross_phase_context.md](pattern_cross_phase_context.md) — TradingContext polls bot API on all pages including non-trading; zone extraction duplicated in technical_analyst.py + setups.py; ConsensusViewer uses fake votes instead of real /api/swarm?action=consensus data

## Phase 1B — EW-SMC Signal Quality (2026-03-19)
- [pattern_setup_grading.md](pattern_setup_grading.md) — SetupGrade.position_pct dead field, grade gate missing on execute_approved_signals path, calculate_wave_quality_bonus never called in scanner, main.py still at 0.50 default

## Phase 3 Smart Synergy (2026-03-19)
- [pattern_phase3_smart_synergy.md](pattern_phase3_smart_synergy.md) — msg.data vs msg.payload kills range context, preemptive hedge double-open race, stale wave context no TTL, Scanner subscription leak

## SL-Hedge Concept (2026-03-19)
- [pattern_sl_hedge_review.md](pattern_sl_hedge_review.md) — SL-Hedge agents missed existing hedge_coord.py; EV likely negative after fees; hedge counter-positions lack Seal records; 5s polling loop too slow; funding rate signal is stale by up to 8h

## FAZ 1-5 System Cleanup (2026-03-20)
- [pattern_faz1_5_cleanup.md](pattern_faz1_5_cleanup.md) — Security hardening patterns (hmac, CORS, body limit), dead-code removal, test quality issues, metadata factory, image optimization gaps
- [pattern_order_replace_cooldown.md](pattern_order_replace_cooldown.md) — 60s cooldown on replace_orders_for_trade (both orchestrator_core + order_placer); instance-level dict is safe, but close_partial, reanalysis, and no-orders recovery are silently suppressed; 3s frontend polling too aggressive for non-trading pages

## Frontend
- [project_frontend_conventions.md](project_frontend_conventions.md) — u2Algo frontend conventions: bot module layout, chart module layout, error boundary template
- [project_recurring_issues.md](project_recurring_issues.md) — Recurring issues: type re-declaration, unused props, kill switch pattern, loose risk limit fallbacks, hardcoded R:R badge

## School Service
- [pattern_school_quiz_security.md](pattern_school_quiz_security.md) — Quiz system is 100% client-side; correctIndex in JS bundle, all XP/certs in localStorage, no server validation. Safe now (decorative only), dangerous if linked to financial rewards.
- [pattern_school_performance.md](pattern_school_performance.md) — InteractiveChart Math.random IIFEs cause hydration mismatch; DrWaveChat loads history as guest (userId undefined at init); QuizEngine timer race corrupts answer record; no dynamic() imports on gated components; /dashboard link resolves to school domain
