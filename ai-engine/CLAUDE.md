# u2Algo AI Engine — Python 3.12 FastAPI Trading Intelligence

## Quick Start
```bash
cd src && uvicorn main:app --reload --port 8000   # Dev server
pytest                                             # Run tests
```

## Tech Stack
- **Framework**: FastAPI 0.115+ / Uvicorn
- **Language**: Python 3.12
- **Database**: PostgreSQL via asyncpg (async pool singleton)
- **AI/LLM**: OpenAI + Anthropic (Claude) SDKs
- **Trading**: Binance REST + WebSocket, numpy/pandas
- **Scheduling**: APScheduler (scan 60s, risk 5s, heartbeat 30s, nightly optimization)
- **Observability**: Structlog (JSON) + Sentry + Prometheus
- **Security**: RestrictedPython sandbox, Fernet AES-256 encryption
- **Notifications**: Telegram bot (long-polling) + Discord
- **Deploy**: Railway (Docker standalone)

## Project Structure
```
src/
  main.py                    # FastAPI app + lifespan (startup/shutdown hooks)
  config.py                  # Pydantic Settings (U2ALGO_ prefix)
  observability.py           # Logging, Sentry, Prometheus instrumentation
  api/
    router.py                # Main API router aggregator
    rate_limit.py            # SlowAPI + DailyRateLimiter (plan-based)
    marketing_router.py      # Marketing/SEO endpoints
    endpoints/               # Route handlers (health, signals, agents, setups, bot-deploy, education, strategies, admin)
  agents/                    # AI Agent Swarm (5 trading + marketing)
    base_agent.py            # Abstract base: heartbeat, memory, feedback
    orchestrator.py          # PrimeOrchestrator: coordinates scan cycles
    alpha_scout.py           # Sentiment hunter (RSS + NLP)
    technical_analyst.py     # Price action master (multi-indicator)
    risk_sentinel.py         # Portfolio guardian (kill switch, veto power)
    quant_lab.py             # Nightly optimizer
    hedge_agent.py           # Defensive hedge strategies
    signal_team.py           # Multi-agent signal consensus
    marketing/               # SEO, content, localization, analytics agents
  core/
    decision_engine.py       # Weighted consensus voting (TA=0.40, Risk=0.35, Alpha=0.25)
    message_bus.py           # Async pub/sub (dead-letter queue, throttling)
    memory.py                # PostgreSQL persistent agent memory (TTL-based)
    pipeline.py              # Round-based parallel agent execution
    portfolio_risk.py        # Portfolio risk calculations
    swarm_config.py          # Dynamic swarm configuration
  services/
    db.py                    # AsyncPG pool singleton (in-memory fallback)
    bot/                     # EWSMCBot modules (orchestrator_core, executor, scanner, reconciler, etc.)
    binance_trading.py       # REST order execution + candle cache (5min)
    binance_ws.py            # WebSocket streams
    binance_user_stream.py   # User data stream (position updates)
    exchanges/               # Exchange adapters (Binance)
    telegram_bot.py          # Telegram bot (/status, /positions, /pnl, /stop, etc.)
    ew_smc_bot.py            # Elliott Wave + SMC automated trader
    hedge_bot.py             # Cooperative hedge position management
    paper_trade.py           # Simulated execution
    order_gateway.py         # REST order placement
    order_manager.py         # Order CRUD
    order_seal.py            # Prevents duplicate orders
    position_tracker.py      # Open positions tracking
    reconciliation.py        # Exchange vs DB sync
    encryption.py            # Fernet AES-256 for API keys
    code_validator.py        # RestrictedPython LLM code sandbox
    llm_strategy.py          # AI strategy code generation
    academy_service.py       # Education: lesson tracking, XP/u2coin
    prediction_service.py    # Prediction arena
    backtest_engine.py       # Strategy backtesting
    content_generator.py     # AI blog/content generation
    cowork_bridge.py         # COWORK 3D office bridge (ireska.com)
    uptime_monitor.py        # Health checks + Telegram alerts
    trade_feedback.py        # MessageBus handlers for learning
  indicators/
    rsi.py                   # RSI + Wilder smoothing + divergence
    bollinger.py             # Bollinger Bands + %B + squeeze
    smc.py                   # Order Blocks + Fair Value Gaps
    elliott_wave.py          # Elliott Wave pattern detection
    support_resistance.py    # Pivot-based levels
    elliott_smc_setup.py     # Combined EW+SMC setup scanner
    market_regime.py         # Market condition detection
  models/                    # Pydantic request/response schemas
  tasks/                     # APScheduler background jobs
tests/                       # 30+ test files (pytest-asyncio)
```

## AI Agent Swarm
```
PrimeOrchestrator (The Brain)
  ├── AlphaScout (0.25)        — RSS sentiment (CoinTelegraph, CoinDesk), TextBlob NLP
  ├── TechnicalAnalyst (0.40)  — RSI, Bollinger, OB, FVG, Elliott Wave, S/R, ATR
  ├── RiskSentinel (0.35)      — Kill switch authority, drawdown protection, HARD VETO
  ├── QuantLab                 — Nightly optimizer, parameter tuning
  ├── HedgeAgent               — Defensive hedge strategies
  └── SignalTeam               — Multi-agent signal consensus
```

**Consensus**: DecisionEngine weighted voting. RiskSentinel can hard-veto (confidence > 0.7). Min threshold: 0.50.

## API Endpoints
| Category | Endpoint | Method | Purpose |
|----------|----------|--------|---------|
| Health | `/health` | GET | Service health + agent heartbeats |
| Health | `/health/ready` | GET | DB readiness check |
| Signals | `/signals/scan` | POST | Trigger orchestration (10/min limit) |
| Signals | `/signals/recent` | GET | Recent signals (filterable) |
| Agents | `/agents/status` | GET | All agent heartbeats |
| Orchestrate | `/orchestrate/run` | POST | Manual consensus cycle |
| Setups | `/setups/scan` | GET | EW+SMC setup scan |
| Setups | `/setups/{id}/activate` | POST | Start bot from setup |
| Bot Deploy | `/bot-deploy/bot/start` | POST | Start trading bot |
| Bot Deploy | `/bot-deploy/bot/status` | GET | Bot status/P&L |
| Bot Deploy | `/bot-deploy/bot/stop` | POST | Stop trading bot |
| Education | `/education/u2coin/balance` | GET | u2Coin balance |
| Education | `/education/academy/progress` | GET | Lesson progress |
| Strategies | `/strategies/generate` | POST | AI strategy generation |
| Strategies | `/strategies/backtest` | POST | Run backtest |
| Marketing | `/marketing/run-weekly-cycle` | POST | Content cycle |
| WebSocket | `/ws/events?secret=<SECRET>` | WS | Real-time agent events |
| Admin | `/admin/weights/update` | POST | Update consensus weights |

## Key Rules
- **NEVER run LLM-generated code with exec()** — always `code_validator.py` + RestrictedPython
- **Exchange API keys encrypted at rest** — Fernet AES-256 via `encryption.py`
- **Rate limiting**: SlowAPI (60 req/min default) + DailyRateLimiter (plan-based: free=3, pro=50, premium=999)
- **Sidecar auth**: `X-Internal-Secret` header on all internal service calls
- **Kill switch**: DB-persisted (`ualgo_swarm_config`), checked before every trade
- **Max risk/trade**: 2%, enforced in `risk_sentinel.py`
- **Reconciler is idempotent** — never recreates existing orders
- **Withdraw permission rejection** — API keys with withdraw perms are rejected
- **Sensitive field masking** in logs (api_key, secret, password, token)

## Bot Safety Invariants (13 madde — KRiTiK)
1. Kill switch DB'de persist — process restart'ta kaybolmaz
2. Reconciler idempotent — mevcut order'i yeniden olusturmaz
3. Her pozisyona TAM 1 SL + max 2 TP — duplicate YASAK
4. Hedge mode: `(symbol, positionSide)` tuple ile key'lenmeli
5. WebSocket kopma: otomatik reconnect + state recovery
6. Exchange API hata: exponential backoff, max 5 retry
7. TP1-TP2 arasi pozisyon 0 olursa: graceful handle
8. Order seal: bir kez yerlestirildiyse tekrar yerlestirilmez
9. `live_pos_map` key: `(symbol, positionSide)` tuple
10. Hedge cooldown: 5 dakika ayni symbol'e hedge YASAK
11. Hedge pozisyon sayisi <= `max_hedge_positions` (default 3)
12. Order seal: duplicate placement YASAK
13. Cancel operations `positionSide`-aware olmali

## Bot Default Config
```
Symbols:          48 cryptos (BTC, ETH, SOL, DOGE, ...)
Timeframes:       4h, 1h, 15m
Leverage:         1-10x (testnet)
Market type:      Futures
Hedge mode:       On/Off
Max positions:    200
Scan interval:    60s
Risk per trade:   2%
Position size:    10%
Reserved balance: 50%
```

## Database Tables
```
ualgo_signal, ualgo_consensus_vote, ualgo_agent_heartbeat,
ualgo_agent_memory, ualgo_agent_weights, ualgo_swarm_config,
bot_trade, ualgo_order, ualgo_position
```

## Startup Sequence (main.py lifespan)
1. DB pool connect + load kill switch + load agent weights
2. Register trade feedback/learning handlers on MessageBus
3. Start APScheduler (scan 60s, risk 5s, heartbeat 30s, nightly)
4. Start Telegram bot (long-polling)
5. Start uptime monitor
6. Auto-restart bots from `/tmp/bot_last_config.json`
7. Start COWORK bridge (ireska.com 3D visualization)

## Environment Variables (U2ALGO_ prefix)
```
U2ALGO_DATABASE_URL              — PostgreSQL connection
U2ALGO_BINANCE_API_KEY           — Read-only market data key
U2ALGO_BINANCE_API_SECRET        — Market data secret
U2ALGO_BINANCE_TRADE_API_KEY     — Trading key (encrypted)
U2ALGO_BINANCE_TRADE_API_SECRET  — Trading secret (encrypted)
U2ALGO_BINANCE_TESTNET=true      — Testnet mode
U2ALGO_TELEGRAM_BOT_TOKEN        — Telegram bot
U2ALGO_TELEGRAM_CHAT_ID          — Notification chat
U2ALGO_SCAN_INTERVAL_SECONDS=60  — Scan frequency
U2ALGO_RISK_CHECK_INTERVAL_SECONDS=5
OPENAI_API_KEY                   — GPT models
ANTHROPIC_API_KEY                — Claude models
ENCRYPTION_KEY                   — Fernet key
SENTRY_DSN                       — Error tracking
INTERNAL_SECRET                  — X-Internal-Secret auth
```

## Testing
```bash
pytest                          # All tests (30+ files)
pytest tests/ -v                # Verbose
pytest tests/ -k "test_bot"     # Filter by name
pytest --asyncio-mode=auto      # Async tests (default)
```

**Fixtures**: `mock_db` (AsyncMock), `real_bus` (fresh MessageBus), `test_client` (httpx), `_bypass_auth`

## Telegram Bot Commands
```
/status      — Bot status & active positions
/positions   — Open positions list
/orders      — Pending orders
/wallet      — Balance info
/pnl         — Profit/loss summary
/config      — Current bot config
/stop        — Stop bot (confirmation required)
/start_bot   — Start bot
/close_all   — Close all positions (confirmation, 30s TTL)
```
