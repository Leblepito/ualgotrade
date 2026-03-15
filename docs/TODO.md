# u2Algo — Future Improvements (Nice-to-Have)

Saved from 2026-03-15 development session. Not urgent — revisit when capacity allows.

## Backend
- [ ] Controller integration tests (auth, payment, bot endpoints)
- [ ] Service unit tests for untested services (AnthropicService, FundingRateService)
- [ ] Payment flow end-to-end tests (mock Stripe/iyzico)
- [ ] Database migration system (replace runtime CREATE TABLE IF NOT EXISTS)
- [ ] API rate limiting per-user (currently per-IP only)
- [ ] Webhook IP allowlisting for payment providers

## Frontend
- [ ] Analytics/telemetry setup (Plausible or PostHog)
- [ ] A/B testing infrastructure for pricing page
- [ ] PWA improvements (offline mode, push notifications)
- [ ] Bundle size audit (webpack-bundle-analyzer)
- [ ] Image optimization audit (convert remaining PNGs to WebP)
- [ ] Storybook for UI components

## Mobile (React Native / Expo)
- [ ] Sync mobile app with latest API changes
- [ ] Push notifications for signals
- [ ] Biometric auth (Face ID / fingerprint)

## AI Engine
- [ ] Telegram bot commands (start/stop bot, check status, get signals)
- [ ] Quant Lab nightly optimization improvements
- [ ] Agent memory system enhancements
- [ ] Backtest result caching (Redis)

## Infrastructure
- [ ] Staging environment on Railway
- [ ] CI/CD pipeline (GitHub Actions: lint, test, deploy)
- [ ] Uptime monitoring (Uptime Robot or Better Stack)
- [ ] Log aggregation (Logflare or Axiom)
- [ ] Database backups automation
