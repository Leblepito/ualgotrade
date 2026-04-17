# u2Algo — TODO List

Last updated: 2026-03-16

## Completed ✅

### Session 1 (2026-03-15) — Platform Improvement
- [x] DB unification, structured error handling, Stripe webhook, guest tracking
- [x] SEO, i18n (43 keys), WebSocket reconnection, full light mode
- [x] Homepage redesign, multi-bot dashboard, hedge bot dashboard
- [x] Error boundaries, 404 page, OG image, accessibility, performance
- [x] Bot trading: order dedup, position sizing, volume filter, settings propagation

### Session 2 (2026-03-15-16) — Bot Fixes + P0 + P1
- [x] Binance User Data Stream + frontend SSE
- [x] Close-all batch processing with rate limit handling
- [x] Risk sentinel reset on start/close-all + DB trade cleanup
- [x] Hedge bot integrated into AI Engine (range-based strategy)
- [x] Frontend → AI Engine URL fix (public URL)
- [x] Auto-detect Binance hedge mode
- [x] Auto-round quantity precision + auto-infer positionSide
- [x] Symbol validation before order placement
- [x] Position limit removed → balance-based guard (>50%)
- [x] Auto-restart uses saved user config (symbols, timeframes, all settings)
- [x] P0: Telegram bot commands (12 commands including /signals, /uptime)
- [x] P0: CI/CD pipeline (GitHub Actions: lint+test+build → auto-deploy)
- [x] P0: Uptime monitoring (self-hosted, Telegram alerts)
- [x] P1: Controller integration tests (124 total, 20 new)
- [x] P1: Database migration runner (MigrationRunner + 29 migrations)
- [x] P1: Per-user rate limiting (auth 300/min, anon 60/min)
- [x] P1: Mobile app sync (SecureStore, auto refresh, auth gate)
- [x] P1: Push notifications (Expo notifications hook + Android channel)
- [x] Backend bugfixes: WalletService, PredictionSettlement, PayTR, AlertService, OrderManager
- [x] Admin grant-premium endpoint
- [x] Code review fixes: CSP, Cache-Control, i18n regression, WebSocket offline

---

## Upcoming — Priority Order

### P2 — Medium Priority
- [ ] Analytics/telemetry — Plausible or PostHog for user behavior tracking
- [ ] Backtest result caching (Redis) — faster repeat backtests
- [ ] Quant Lab nightly optimization — improve agent parameter tuning
- [ ] Agent memory system enhancements — persistent conversation context
- [ ] A/B testing for pricing page — test $29.99 vs $39.99 pro tier
- [ ] Bundle size audit — webpack-bundle-analyzer, reduce JS payload
- [ ] Service unit tests for AnthropicService, FundingRateService, GeminiService

### P3 — Nice to Have
- [ ] Staging environment on Railway (separate from production)
- [ ] Log aggregation (Logflare or Axiom)
- [ ] Database backups automation (pg_dump cron)
- [ ] Webhook IP allowlisting for Stripe/iyzico/PayTR
- [ ] PWA improvements (offline mode, install prompt)
- [ ] Storybook for UI component documentation
- [ ] Biometric auth for mobile app (Face ID / fingerprint)
- [ ] Image optimization audit (WebP conversion)
- [ ] Payment flow end-to-end tests (mock Stripe/iyzico)
- [ ] Cross-browser testing (Safari, Firefox edge cases)

---

## Session Stats

| Metric | Value |
|---|---|
| Total commits | 85+ |
| Files changed | 100+ |
| Lines added | ~6000 |
| Lines removed | ~1800 |
| Backend tests | 124 passed |
| Frontend build | Clean, 0 errors |
| Python files | 63 syntax OK |
