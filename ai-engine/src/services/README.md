# Services

External service integrations and data sources.

## Key Files

| File | Purpose |
|------|---------|
| `db.py` | AsyncPG connection pool singleton — shared PostgreSQL access (prefers `DATABASE_PRIVATE_URL`) |
| `binance_ws.py` | Binance REST API candle fetching with in-memory 5-minute cache |
| `telegram_notifier.py` | Telegram bot API — signal alerts with formatted messages |
| `content_generator.py` | AI content generation service |
| `ew_smc_bot.py` | Elliott Wave + SMC automated trading bot logic |
| `setup_manager.py` | Trade setup detection and management |
