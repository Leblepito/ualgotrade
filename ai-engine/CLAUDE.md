# u2Algo AI Engine — Python 3.12 FastAPI Trading Intelligence

## Quick Start
```bash
cd ai-engine && uvicorn src.main:app --reload --port 8000   # Dev server
cd ai-engine && python -m pytest tests/ -x --tb=short       # Run tests
```

## Tech Stack
- **Framework**: FastAPI 0.115+ / Uvicorn
- **Language**: Python 3.12
- **Database**: PostgreSQL via asyncpg (async pool singleton)
- **AI/LLM**: Google Gemini (Dr. Wave tutor) + OpenAI + Anthropic (Claude) SDKs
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
    endpoints/               # 16 route modules:
      health.py              #   /health, /ping, /readiness
      signals.py             #   Signal scanning & retrieval
      agents.py              #   Agent status & heartbeats
      orchestrator.py        #   Consensus orchestration
      setups.py              #   EW+SMC setup scanner + hedge router
      bot_deploy.py          #   Bot start/stop/status/config/wallet/positions
      execution.py           #   Orders, positions, emergency stop
      education.py           #   Academy, u2coin, predictions, modules, quiz
      strategies.py          #   LLM strategy generation + backtest
      indicators.py          #   MACD, RSI divergence, multi-TF analysis
      drwave.py              #   Dr. Wave AI Tutor (ask/hint/explain)
      copy_trade.py          #   Copy-trade leader analysis + signal generation
      learning.py            #   AI learning insights + performance metrics
      admin.py               #   Admin operations, weight management
      smc_scanner.py         #   SMC pattern scanning
      daily_analysis.py      #   Daily market analysis
  agents/                    # AI Agent Swarm (5 trading + 6 marketing)
    base_agent.py            # Abstract base: heartbeat, memory, feedback
    orchestrator.py          # PrimeOrchestrator: coordinates scan cycles
    alpha_scout.py           # Sentiment hunter (RSS + NLP)
    technical_analyst.py     # Price action master (multi-indicator)
    risk_sentinel.py         # Portfolio guardian (kill switch, veto power)
    quant_lab.py             # Nightly optimizer, agent accuracy analysis
    hedge_agent.py           # Defensive hedge strategies
    signal_team.py           # Multi-agent signal consensus
    marketing/               # SEO, content, localization, analytics, social media agents
  core/
    decision_engine.py       # Consensus: 70% supermajority + performance-based weights
    message_bus.py           # Async pub/sub (dead-letter queue, throttling, 20+ topics)
    memory.py                # PostgreSQL persistent agent memory (TTL-based)
    pipeline.py              # Round-based parallel agent execution
    portfolio_risk.py        # Regime-based risk allocation (trending/ranging/transition)
    swarm_config.py          # Dynamic swarm configuration
  services/
    db.py                    # AsyncPG pool singleton (in-memory fallback)
    bot/                     # EWSMCBot modules:
      orchestrator.py        #   Core bot loop
      orchestrator_core.py   #   State management, config persistence
      executor.py            #   Order execution pipeline
      scanner.py             #   Symbol scanning + setup detection
      order_placer.py        #   Binance order placement
      position_mgmt.py       #   Position tracking + TP/SL management
      reconciler.py          #   Order/position sync (idempotent)
      lifecycle.py           #   Position lifecycle (TP1->breakeven, etc.)
      hedge_coord.py         #   Cross-bot hedge coordination
      notifier.py            #   Trade notifications
      state.py, utils.py     #   State + utilities
    binance_trading.py       # REST order execution + candle cache (5min)
    binance_ws.py            # WebSocket market data streams
    binance_user_stream.py   # User data stream (position updates)
    exchanges/               # Exchange adapters (Binance ABC)
    telegram_bot.py          # Telegram bot (9 commands)
    ew_smc_bot.py            # Elliott Wave + SMC automated trader
    hedge_bot.py             # Cooperative hedge position management
    paper_trade.py           # Simulated execution
    order_gateway.py         # REST order placement
    order_manager.py         # Order CRUD
    order_seal.py            # Prevents duplicate orders (immutable seal)
    position_tracker.py      # Open positions tracking
    reconciliation.py        # Exchange vs DB sync
    risk_manager.py          # Risk management (daily trade limit, kill switch gate)
    encryption.py            # Fernet AES-256 for API keys
    code_validator.py        # RestrictedPython LLM code sandbox
    sandbox_runner.py        # LLM code execution sandbox
    llm_strategy.py          # AI strategy code generation
    academy_service.py       # Education: lesson tracking, XP/u2coin (5 lessons)
    education_content_service.py # Module/lesson registry + quiz (5 modules, 14 lessons)
    drwave_service.py        # Dr. Wave AI Tutor (Gemini + 20-concept template fallback)
    copy_trade_service.py    # Copy-trade: leader analysis (Sharpe, risk score) + signal gen
    learning_insights_service.py # AI learning: confidence scoring, pattern aggregation
    u2coin_service.py        # u2coin balance, credit/debit, XP->coin conversion
    prediction_service.py    # Prediction arena + binary betting pools (95/5 split)
    shared_wallet.py         # Shared wallet management
    backtest_engine.py       # Strategy backtesting
    combined_backtest.py     # Multi-strategy combined backtest
    signal_engine.py         # Signal generation engine
    smc_engine.py            # SMC pattern detection engine
    funding_rate.py          # Funding rate monitoring
    content_generator.py     # AI blog/content generation
    notification_service.py  # Multi-channel notifications
    discord_notifier.py      # Discord webhook notifications
    cowork_bridge.py         # COWORK 3D office bridge (ireska.com)
    uptime_monitor.py        # Health checks + Telegram alerts
    trade_feedback.py        # trade.closed -> ualgo_trade_history + signal.outcome
    trade_learning.py        # Stop-loss analysis -> ualgo_trade_lessons + recommendations
  indicators/
    rsi.py                   # RSI + Wilder smoothing (overbought/oversold)
    macd.py                  # MACD (EMA12-EMA26, signal EMA9, histogram, crossover)
    bollinger.py             # Bollinger Bands + %B + squeeze detection
    rsi_divergence.py        # RSI divergence (bullish/bearish pivot analysis)
    multi_timeframe.py       # Multi-TF orchestrator (RSI+MACD+BB+trend -> consensus)
    smc.py                   # Order Blocks + Fair Value Gaps + Breaker Blocks
    elliott_wave.py          # Elliott Wave detection + Fibonacci validation
    support_resistance.py    # Pivot-based S/R levels
    elliott_smc_setup.py     # Combined EW+SMC setup scanner
    market_regime.py         # ADX-based regime (trending/ranging/transition)
  models/                    # Pydantic: Signal, Trade, Position, OrderSeal, etc.
  tasks/                     # APScheduler: scan_loop.py, scheduler.py
tests/                       # 60 test files, 773+ tests (pytest-asyncio)
```

## AI Agent Swarm
```
PrimeOrchestrator (The Brain)
  |-- AlphaScout (0.25)        -- RSS sentiment (CoinTelegraph, CoinDesk), TextBlob NLP
  |-- TechnicalAnalyst (0.40)  -- RSI, Bollinger, OB, FVG, Elliott Wave, S/R, ATR
  |-- RiskSentinel (0.35)      -- Kill switch authority, drawdown protection, HARD VETO
  |-- QuantLab                 -- Nightly optimizer, agent accuracy analysis
  |-- HedgeAgent               -- Defensive hedge strategies
  +-- SignalTeam               -- Multi-agent signal consensus
```

**Consensus** (3 layers):
1. **Performance-based weights**: 30-day agent accuracy -> weight = default * (0.5 + accuracy), range [0.5x, 1.5x]
2. **70% supermajority**: approve_count / voting_agents >= 0.70, minimum 2 non-abstaining voters
3. **Risk sentinel hard-veto**: confidence > 0.7 -> signal rejected regardless of votes

## API Endpoints (70+)
| Category | Endpoint | Method | Purpose |
|----------|----------|--------|---------|
| **Health** | `/health` | GET | Service health + agent heartbeats |
| | `/health/ready` | GET | DB readiness check |
| **Signals** | `/signals/scan` | POST | Trigger orchestration |
| | `/signals/recent` | GET | Recent signals |
| **Agents** | `/agents/status` | GET | Agent heartbeats |
| **Orchestrate** | `/orchestrate/run` | POST | Manual consensus cycle |
| **Setups** | `/setups/scan` | GET | EW+SMC setup scan |
| | `/setups/hedge/*` | POST | Hedge bot management |
| **Bot Deploy** | `/bot-deploy/bot/start` | POST | Start trading bot |
| | `/bot-deploy/bot/stop` | POST | Stop trading bot |
| | `/bot-deploy/bot/status` | GET | Bot status/P&L |
| | `/bot-deploy/bot/config` | GET/PATCH | Bot configuration |
| | `/bot-deploy/bot/positions` | GET | Open positions |
| | `/bot-deploy/bot/trades` | GET | Trade history |
| | `/bot-deploy/bot/wallet` | GET | Wallet balance |
| | `/bot-deploy/bot/sealed-orders` | GET | Order seal records |
| | `/bot-deploy/bot/kill-switch/*` | POST | Kill switch control |
| | `/bot-deploy/bot/close-all` | POST | Close all positions |
| **Execution** | `/execution/orders/recent` | GET | Recent orders |
| | `/execution/positions/open` | GET | Open positions |
| | `/execution/emergency-stop` | POST | Emergency stop |
| **Indicators** | `/indicators/macd/{symbol}` | GET | MACD + crossover detection |
| | `/indicators/rsi-divergence/{symbol}` | GET | RSI divergence + pivots |
| | `/indicators/multi-timeframe/{symbol}` | GET | Multi-TF consensus |
| **Dr. Wave** | `/drwave/ask` | POST | AI tutor answer (10/min) |
| | `/drwave/hint` | POST | 3-level progressive hint |
| | `/drwave/explain/{concept}` | GET | 20+ concept explanations |
| **Copy-Trade** | `/copy-trade/analyze-leader/{user_id}` | POST | Sharpe, risk score 1-10 |
| | `/copy-trade/generate-signal` | POST | Leader->follower signal |
| **Learning** | `/learning/insights/{symbol}` | GET | Pattern insights |
| | `/learning/performance` | GET | Agent accuracy metrics |
| **Education** | `/education/modules` | GET | 5 education modules |
| | `/education/modules/{id}/lessons` | GET | Lessons + quiz |
| | `/education/quiz/evaluate` | POST | Quiz scoring |
| | `/education/progress/{user_id}` | GET | Module progress |
| | `/education/u2coin/*` | GET/POST | u2Coin economy |
| | `/education/academy/*` | GET/POST | Lesson tracking |
| | `/education/predictions/*` | GET/POST | Prediction arena |
| | `/education/leaderboard/{period}` | GET | Arena leaderboard |
| **Strategies** | `/strategies/generate` | POST | AI strategy generation |
| | `/strategies/{id}/backtest` | POST | Run backtest |
| | `/strategies/{id}` | GET/PUT/DELETE | Strategy CRUD |
| **Admin** | `/admin/agent-weights` | GET/POST | Consensus weights |
| **WebSocket** | `/ws/events` | WS | Real-time agent events |

## Key Rules
- **NEVER run LLM-generated code with exec()** -- always `code_validator.py` + RestrictedPython
- **Exchange API keys encrypted at rest** -- Fernet AES-256 via `encryption.py`
- **Rate limiting**: SlowAPI (60 req/min default) + DailyRateLimiter (free=3, pro=50, premium=999)
- **Sidecar auth**: `X-Internal-Secret` header on all internal service calls
- **Kill switch**: DB-persisted (`ualgo_kill_switch_state`), checked before every trade
- **Max risk/trade**: 2%, enforced in `risk_sentinel.py` + `copy_trade_service.py`
- **Max 25% per asset**: enforced with existing exposure check
- **Reconciler is idempotent** -- never recreates existing orders
- **Withdraw permission rejection** -- API keys with withdraw perms rejected
- **Gemini API key**: sent via `x-goog-api-key` header (never in URL)

## Bot Safety Invariants (13 madde -- KRITIK)
1. Kill switch DB'de persist -- process restart'ta kaybolmaz
2. Reconciler idempotent -- mevcut order'i yeniden olusturmaz (cooldown key: ONE_WAY fallback)
3. Her pozisyona TAM 1 SL + max 2 TP -- duplicate YASAK
4. Hedge mode: `(symbol, positionSide)` tuple ile key'lenmeli (reconciliation.py get_position fixed)
5. WebSocket kopma: otomatik reconnect + state recovery
6. Exchange API hata: exponential backoff, max 5 retry (async_retry in bot/utils.py)
7. TP1-TP2 arasi pozisyon 0 olursa: graceful handle
8. Order seal: bir kez yerlestirildiyse tekrar yerlestirilmez
9. `live_pos_map` key: `(symbol, positionSide)` tuple (reconciliation.py position_side passed)
10. Hedge cooldown: 5 dakika ayni symbol'e hedge YASAK (state JSON'a persist edilir)
11. Hedge pozisyon sayisi <= `max_hedge_positions` (default 3)
12. Order seal: duplicate placement YASAK
13. Cancel operations `positionSide`-aware olmali (blanket cancel kaldirildi, hedge_coord.py)
14. Max risk/trade = 2%, max exposure/asset = 25% (executor.py hard cap)

## Database Tables
| Table | Purpose |
|-------|---------|
| `ualgo_signal` | Signal records (symbol, direction, status, outcome) |
| `ualgo_consensus_vote` | Agent votes per signal |
| `ualgo_agent_heartbeat` | Agent liveness tracking |
| `ualgo_agent_memory` | Persistent agent memory (TTL) |
| `ualgo_agent_weights` | Per-agent voting weights |
| `ualgo_swarm_config` | Dynamic config (key/value JSON) |
| `ualgo_trade_history` | Complete trade records (PnL, indicators) |
| `ualgo_trade_lessons` | AI learning: stop-loss analysis |
| `ualgo_kill_switch_state` | Kill switch persistence |
| `ualgo_portfolio_snapshot` | Daily metrics (Sharpe, drawdown) |
| `bot_trade` | Live position tracking |
| `ualgo_order` | Order records |
| `ualgo_position` | Position state |
| `academy_progress` | Lesson completion + quiz scores |

## Startup Sequence (main.py lifespan)
1. DB pool connect + load kill switch + load agent weights + load performance weights
2. Register trade feedback/learning handlers on MessageBus
3. Start APScheduler (scan 60s, risk 5s, heartbeat 30s, nightly)
4. Start Telegram bot (long-polling)
5. Start uptime monitor
6. Auto-restart EWSMCBot from `/tmp/bot_last_config.json`
7. Start COWORK bridge (ireska.com 3D visualization)

## MessageBus Event Flow
```
trade.closed -> trade_feedback (history) + trade_learning (lessons)
signal.outcome -> quant_lab (accuracy buffer)
signal.approved -> trade execution pipeline
trade.lesson -> agent adaptation
order.placed / filled / failed -> audit trail
position.opened / closed / tp1_hit -> lifecycle
hedge.opened / closed / range_update -> cross-bot coordination
```

## Environment Variables (U2ALGO_ prefix)
```
U2ALGO_DATABASE_URL              -- PostgreSQL connection
U2ALGO_BINANCE_API_KEY           -- Read-only market data key
U2ALGO_BINANCE_API_SECRET        -- Market data secret
U2ALGO_BINANCE_TRADE_API_KEY     -- Trading key (encrypted)
U2ALGO_BINANCE_TRADE_API_SECRET  -- Trading secret (encrypted)
U2ALGO_BINANCE_TESTNET=true      -- Testnet mode
U2ALGO_TELEGRAM_BOT_TOKEN        -- Telegram bot
U2ALGO_TELEGRAM_CHAT_ID          -- Notification chat
U2ALGO_GEMINI_API_KEY            -- Google Gemini (Dr. Wave tutor)
U2ALGO_SCAN_INTERVAL_SECONDS=60  -- Scan frequency
U2ALGO_RISK_CHECK_INTERVAL_SECONDS=5
OPENAI_API_KEY                   -- GPT models
ANTHROPIC_API_KEY                -- Claude models
ENCRYPTION_KEY                   -- Fernet key
SENTRY_DSN                       -- Error tracking
INTERNAL_SECRET                  -- X-Internal-Secret auth
```

## Testing
```bash
pytest                          # All tests (48 files, 576+ tests)
pytest tests/ -v                # Verbose
pytest tests/ -k "test_bot"     # Filter
pytest --asyncio-mode=auto      # Async (default)
```

**Fixtures**: `mock_db` (AsyncMock), `real_bus` (MessageBus), `test_client` (httpx), `_bypass_auth`

## Telegram Bot Commands
```
/status      -- Bot status & active positions
/positions   -- Open positions list
/orders      -- Pending orders
/wallet      -- Balance info
/pnl         -- Profit/loss summary
/config      -- Current bot config
/stop        -- Stop bot (confirmation required)
/start_bot   -- Start bot
/close_all   -- Close all positions (30s TTL)
```

## DOKUNMA (Baska terminal'in sorumlulugunda)
- `frontend/` → FRONTEND terminal'i
- `backend/` → BACKEND terminal'i
- `games/` → GAMES terminal'i
- `school/` → SCHOOL terminal'i
- `office/` → Supervisor sistemi
