# u2Algo — TODO List

Last updated: 2026-03-15

## Completed (2026-03-15 Session) ✅

### Backend
- [x] DB unification — NpgsqlDataSource singleton (11 services migrated)
- [x] Structured error handling (5 exception types, error codes)
- [x] Stripe webhook — invoice.payment_failed handler
- [x] Guest AI tracking — PostgreSQL-backed (was in-memory)
- [x] Bugfixes: WalletService null safety, PredictionSettlement tx order, PayTR collision, AlertService bounds check
- [x] Security: CSP fix, startup config validation, webhook table creation
- [x] Risk Sentinel max_open_positions 5→20

### Frontend
- [x] SEO: OG image, Twitter Card, JSON-LD schema
- [x] i18n: 43 keys, 6 locales, ExpertChat fully translated
- [x] WebSocket reconnection with exponential backoff
- [x] Light mode: ALL pages + ALL components migrated to CSS variables
- [x] Homepage redesign: animated chart, trust bar
- [x] Multi-bot dashboard: BotCard, BotGrid, API routing
- [x] Hedge bot detail dashboard
- [x] Error boundaries + 404 page
- [x] Accessibility: ARIA labels, noscript fallback
- [x] Performance: preconnect, priority loading, dynamic imports
- [x] Pricing CTA fix, Skeleton/Watchlist light mode

### Bot Trading
- [x] Duplicate SL/TP order prevention (once-only placement)
- [x] Position sizing: 10% position, 2% max portfolio loss
- [x] Volume filter: top 10 coins only for position opening
- [x] Bot settings propagation from UI to Binance
- [x] Close-all: batch processing with rate limit handling
- [x] Hedge mode position_side fix
- [x] Binance User Data Stream integration (real-time order/position tracking)
- [x] Frontend SSE for push events

---

## Upcoming — Priority Order

### P0 — Critical (Do Next)
- [ ] Telegram bot commands — start/stop bot, check status, get signals, close-all from Telegram
- [ ] CI/CD pipeline — GitHub Actions: lint, test on PR, auto-deploy to Railway on merge
- [ ] Uptime monitoring — Better Stack or Uptime Robot for u2algo.com + API + AI Engine

### P1 — High Priority
- [ ] Controller integration tests (auth, payment, bot endpoints)
- [ ] Database migration system (replace runtime CREATE TABLE IF NOT EXISTS with proper migrations)
- [ ] API rate limiting per-user (currently per-IP only — logged-in users should have higher limits)
- [ ] Mobile app sync — update React Native app with latest API changes
- [ ] Push notifications for signals (mobile + web)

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
| Total commits | 65+ |
| Files changed | 85+ |
| Lines added | ~4500 |
| Lines removed | ~1300 |
| Backend tests | 104 passed |
| Frontend build | Clean, 0 errors |
