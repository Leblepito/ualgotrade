# Database — PostgreSQL Migrations

PostgreSQL schema migrations for the U2Algo platform. All services (backend, AI engine, bots) share a single PostgreSQL instance on Railway.

## Connection

All services prefer `DATABASE_PRIVATE_URL` (Railway internal networking, no egress fees). Falls back to `DATABASE_URL` if private URL is not set.

## Key Files

| File | Purpose |
|------|---------|
| `postgres/001_auth_and_subscriptions.sql` | Auth users, roles, subscriptions |
| `postgres/002_payments.sql` | Payment transactions |
| `postgres/003_backtest_limits.sql` | Backtest run limits |
| `postgres/004_custom_limits.sql` | Custom plan limits |
| `postgres/005_alerts.sql` | Price alert system |
| `postgres/006_alert_enhancements.sql` | Alert trigger enhancements |
| `postgres/007_ualgo_tables.sql` | Core U2Algo market data and indicator tables |
| `postgres/008_agent_swarm_enhanced.sql` | Agent heartbeat, consensus voting tables |
| `postgres/009_portfolio_tracking.sql` | Position tracking, portfolio snapshots |
| `postgres/010_multi_tenant_strategies.sql` | Strategy definitions, API key vault |
| `postgres/011_agent_memory.sql` | Agent persistent memory with TTL |
| `postgres/012_user_language.sql` | User language preferences |
| `postgres/013_age_groups_and_education.sql` | Education modules and age groups |
| `postgres/014_indicator_marketplace.sql` | Indicator marketplace listings |
| `postgres/015_cross_indicator_alerts.sql` | Cross-indicator alert rules |
| `postgres/016_algo_bots_marketplace.sql` | Algo bots marketplace |
| `postgres/017_crypto_payments.sql` | NOWPayments (USDT) integration |
| `postgres/018_turkish_payments.sql` | PayTR / iyzico Turkish payment providers |
| `postgres/019_top_backtest_setups.sql` | Top backtest setup rankings |
| `postgres/020_admin_premium_grant.sql` | Admin premium grant support |
| `postgres/021_elliott_smc_setups.sql` | Elliott Wave + SMC trade setups |

## Running Migrations

```bash
# Via script
bash scripts/run-migrations.sh

# Manual (from project root)
export DATABASE_URL="postgresql://postgres:postgres@localhost:5432/u2algo"
for f in database/postgres/*.sql; do
  psql "$DATABASE_URL" -f "$f"
done
```

## Schema Overview

### Auth & Payments (001-006)
- User accounts, roles, subscriptions
- Payment transactions (Stripe, PayTR, iyzico, NOWPayments)
- Price alert system

### Core Tables (007)
- `ualgo_market_data` — OHLCV candle data
- `ualgo_indicator_result` — Computed indicators
- `ualgo_signal` — Trading signals
- `ualgo_backtest_*` — Backtest runs and results

### AI Agent Tables (008-011)
- `ualgo_agent_heartbeat` — Agent health status
- `ualgo_consensus_vote` — Consensus voting records
- `ualgo_position` — Open/closed trading positions
- `ualgo_portfolio_snapshot` — Daily portfolio snapshots
- `ualgo_strategy` — Strategy definitions
- `ualgo_api_key` — Encrypted API key vault
- `ualgo_agent_memory` — Agent decision memory with auto-expiry

### Platform Features (012-021)
- User language preferences
- Education modules, age groups, game scores
- Indicator and algo bots marketplace
- Crypto and Turkish payment integrations
- Elliott Wave + SMC trade setups
