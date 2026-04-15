# U2ALGO — AI-Powered Crypto Trading Platform

![Railway](https://img.shields.io/badge/Railway-deployed-green?logo=railway)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)
![Python](https://img.shields.io/badge/Python-3.12-blue?logo=python)
![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![.NET](https://img.shields.io/badge/.NET-9.0-purple?logo=dotnet)
![License](https://img.shields.io/badge/license-Proprietary-red)

U2Algo is an AI-powered cryptocurrency trading platform where users generate strategies via natural language prompts, backtest them against historical data, and deploy automated trading bots. The platform combines a hierarchical AI agent swarm for signal generation with a full-featured trading dashboard and strategy marketplace.

The system targets algorithmic traders and quantitative trading enthusiasts who want to automate crypto strategies without writing low-level exchange integration code. Users describe their trading intent in plain language, the AI engine generates a validated strategy, and the bot executor handles order placement, risk management, and position tracking against live exchange data.

Key differentiators: multi-timeframe Elliott Wave + Smart Money Concepts analysis, a 5-agent swarm that reaches consensus before generating signals, a sandboxed strategy executor that prevents LLM-generated code from running unchecked, and 13 hardcoded bot safety invariants enforced at every execution cycle.

---

## Features

**Dashboard**
Real-time KPI cards, bot status, AI signal feed, live trade table, portfolio PnL summary, and risk gauge — all on a single configurable dashboard with widget drag-and-drop.

**AI Trading Signals**
5-agent swarm (Alpha Scout, Technical Analyst, Risk Sentinel, Prime Orchestrator, Quant Lab) scans the market every 60 seconds and votes on signals. Only consensus signals with sufficient agent agreement are surfaced to users.

**Multi-Timeframe Analysis**
Simultaneous analysis across 1m, 5m, 15m, 1h, 4h, 1d, and 1w timeframes. Indicators: RSI, Bollinger Bands, MACD, VWAP, ATR, Elliott Wave, SMC (Order Blocks, Fair Value Gaps, Liquidity Sweeps), and Support/Resistance.

**Bot Command Center**
Deploy EW+SMC bots and hedge bots with configurable risk parameters. Live position overlay on charts, drawdown gauge, emergency stop, and per-bot audit log. Kill switch persisted in the database — survives restarts.

**Markets Overview**
Live coin table with real-time Binance prices, 24h change, volume, and market cap via WebSocket streaming. Multi-mirror fallback handles geo-blocking automatically.

**Backtest Engine**
Run strategies against historical kline data with full PnL reporting, Sharpe/Sortino ratios, max drawdown, and trade-by-trade breakdown. Rate-limited to 5 requests/minute per user.

**Strategy Builder**
Prompt-to-strategy AI pipeline: describe a trading idea, the AI engine generates validated Python strategy code, the sandbox runner executes it safely, and the strategy is stored for backtesting or live deployment.

**Strategy Marketplace**
Browse, purchase, and publish strategies. Star ratings, reviews, and a comparison table. Subscription-gated: free users get 3 strategies/day, pro users get unlimited.

**Multi-Provider AI Chat**
Streaming chat with Claude, GPT, and Gemini — all proxied through the backend. Context-aware trading Q&A.

**Education Games**
7 interactive trading games (Block Master, Bollinger Storm, Market Pacman, Shinobi Temple, etc.) built around trading metaphors: candles, price action, whales, order blocks. XP and progression system.

**Internationalization**
Full 6-language support: English, Turkish, Thai, Arabic, Russian, Chinese. Every page includes i18n metadata with hreflang alternates.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16.2, React 19.2, TypeScript 5.9, Tailwind CSS 4 |
| AI Engine | Python 3.12, FastAPI 0.115+, asyncpg, APScheduler, NumPy, Pandas |
| Backend | C# .NET 9, ASP.NET Core, Clean Architecture |
| Database | PostgreSQL 15 (64 migrations) |
| Realtime | Binance WebSocket, WebSockets (Python), SWR |
| AI Providers | Anthropic Claude SDK, Google Gemini, OpenAI |
| Payments | Stripe, PayTR, Iyzico, NOWPayments (crypto) |
| Charting | lightweight-charts 5.1 |
| Testing | Jest, Playwright, pytest, xUnit |
| Deploy | Railway (all services) |

---

## Architecture

```
Browser
    |
Next.js Frontend (Railway)
    |
    +-- /api/* proxy routes (no direct backend calls from components)
    |
    +----------+------------------+
               |                  |
    .NET 9 Backend (Railway)   AI Engine - FastAPI (Railway)
    Port 8080                  Port 8000
               |                  |
               +----+-------------+
                    |
              PostgreSQL 15 (Railway)
                    |
              Binance WebSocket (external)
```

Frontend components never call backend services directly. All outbound requests go through Next.js API proxy routes (`frontend/app/api/`). This enforces a single point for auth header injection, timeout management, and Railway internal URL routing.

The AI Engine runs a 5-agent swarm in background loops:
- Alpha Scout: RSS/NLP sentiment, 60s cycle
- Technical Analyst: SMC + Elliott Wave + indicators, 60s cycle
- Risk Sentinel: portfolio protection + kill switch, 5s cycle
- Prime Orchestrator: consensus voting + signal aggregation, 60s cycle
- Quant Lab: nightly parameter optimization, daily at 00:00 UTC

---

## Quick Start

### Prerequisites
- Node.js 20+
- Python 3.12+
- .NET 9 SDK
- PostgreSQL 15+ (or use Railway)

### Frontend

```bash
cd frontend
npm install
npm run dev
# Runs on http://localhost:3000
```

### AI Engine

```bash
cd ai-engine
pip install -e .
uvicorn src.main:app --reload --port 8000
```

### Backend

```bash
cd backend
dotnet restore
dotnet run --project src/FinancePlatform.API
# Runs on http://localhost:8080
```

---

## Environment Variables

### Frontend (`frontend/.env.local`)

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_APP_URL` | Yes | Frontend base URL |
| `BACKEND_URL` | Yes | .NET backend URL (proxy target) |
| `AI_ENGINE_URL` | Yes | Python AI engine URL (proxy target) |
| `RAILWAY_ENVIRONMENT` | Railway | Set by Railway automatically |
| `RAILWAY_PROJECT_ID` | Railway | Set by Railway automatically |
| `NEXT_PUBLIC_WS_URL` | No | WebSocket endpoint for real-time data |

### Backend (`backend/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `ConnectionStrings__DefaultConnection` | Yes | PostgreSQL connection string |
| `Jwt__Key` | Yes | JWT signing secret |
| `Anthropic__ApiKey` | Yes | Claude API key for AI chat |
| `Gemini__ApiKey` | No | Google Gemini fallback |
| `Stripe__SecretKey` | No | Stripe payment processing |
| `Stripe__WebhookSecret` | No | Stripe webhook validation |
| `PayTr__MerchantId` | No | PayTR Turkish gateway |
| `Iyzico__ApiKey` | No | Iyzico Turkish gateway |
| `NowPayments__ApiKey` | No | Crypto payment gateway |
| `Resend__ApiKey` | No | Transactional email |
| `Telegram__BotToken` | No | Telegram alert integration |
| `Binance__ApiKey` | No | Binance market data |
| `Binance__TradeApiKey` | No | Binance bot trading |

### AI Engine (`ai-engine/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `ANTHROPIC_API_KEY` | Yes | Claude API for strategy generation |
| `OPENAI_API_KEY` | No | GPT fallback |
| `GEMINI_API_KEY` | No | Gemini fallback |
| `BINANCE_API_KEY` | No | Binance data feed |
| `TELEGRAM_BOT_TOKEN` | No | Trade execution notifications |
| `REDIS_URL` | No | Job queue (arq) |
| `ENCRYPTION_KEY` | Yes | Fernet key for exchange API secrets |
| `INTERNAL_SECRET` | Yes | X-Internal-Secret sidecar auth header |

**Railway URL pattern:** Railway services communicate via internal hostnames. The frontend detects Railway automatically:
```typescript
const isRailway = !!(process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID);
const BACKEND_URL = process.env.BACKEND_URL ||
  (isRailway ? "http://backend.railway.internal:8080" : "http://localhost:8080");
```

---

## Project Structure

```
u2Algo/
├── frontend/                   Next.js 16 trading dashboard
│   ├── app/
│   │   ├── (platform)/         Protected routes (auth required)
│   │   │   ├── admin/          User management, audit log, payments
│   │   │   ├── analysis/       Multi-timeframe market analysis
│   │   │   ├── backtest/       Strategy backtesting engine
│   │   │   ├── bot/            Bot command center
│   │   │   ├── copy-trade/     Copy trading
│   │   │   ├── dashboard/      KPI, signals, trade table
│   │   │   ├── indicators/     Chart workbench with indicators
│   │   │   ├── marketplace/    Strategy marketplace
│   │   │   ├── markets/        Live coin table with prices
│   │   │   ├── performance/    Portfolio PnL, heatmaps
│   │   │   ├── portfolio/      Portfolio overview
│   │   │   ├── settings/       Profile, 2FA, API keys
│   │   │   ├── signals/        AI signal feed
│   │   │   ├── strategies/     Strategy builder
│   │   │   ├── swarm/          AI agent swarm dashboard
│   │   │   └── trading/        Unified trading command center
│   │   ├── api/                BFF proxy routes
│   │   │   ├── [...proxy]/     Catch-all to .NET backend
│   │   │   ├── binance/        Binance REST proxy (multi-mirror)
│   │   │   ├── bot/            Bot start/stop/status
│   │   │   ├── chat/           Claude + Gemini streaming chat
│   │   │   ├── markets/        Live market data
│   │   │   ├── signals-v2/     Enhanced signal endpoints
│   │   │   ├── smc-scanner/    SMC pattern scanner
│   │   │   ├── strategies/     Strategy CRUD + AI generation
│   │   │   ├── swarm/          Swarm signals and status
│   │   │   └── trading/        Trading hub endpoints
│   │   └── auth/               signin, signup pages
│   ├── components/             React components
│   ├── contexts/               SwarmWebSocketContext, TradingContext
│   ├── hooks/                  useBinanceStream, useBotEvents, useUser, etc.
│   ├── lib/                    auth, i18n, fetcher, design-tokens, schemas
│   └── types/                  TypeScript type definitions
│
├── ai-engine/                  Python FastAPI AI agent swarm
│   └── src/
│       ├── agents/             5 trading agents + orchestrator
│       ├── api/endpoints/      REST + WebSocket endpoints
│       ├── bots/               EW-SMC bot, hedge bot, order execution
│       ├── indicators/         RSI, Bollinger, MACD, Elliott Wave, SMC
│       └── services/           Trade execution, risk manager, reconciler
│
├── backend/                    .NET 9 Clean Architecture API
│   └── src/
│       ├── FinancePlatform.API/            22 controllers, middleware, auth
│       ├── FinancePlatform.Application/    Services, use cases
│       ├── FinancePlatform.Domain/         Entities, value objects
│       ├── FinancePlatform.Infrastructure/ DB, Binance provider
│       └── FinancePlatform.Tests/          xUnit tests
│
├── database/postgres/          64 PostgreSQL migration files
├── docs/superpowers/           Architecture specs and implementation plans
│   ├── specs/                  Design documents per feature area
│   └── plans/                  TDD implementation plans
├── scripts/                    Setup and utility scripts
└── tests/                      Integration tests
```

---

## Risk Management

The platform enforces these limits at the bot executor level. They cannot be overridden by strategy code:

| Rule | Limit |
|------|-------|
| Max risk per trade | 2% of account |
| Max exposure per asset | 25% of account |
| Kill switch trigger | 15% portfolio drawdown |
| Max daily trades | 10 |
| Hedge cooldown | 5 minutes same symbol |
| Max hedge positions | 3 |
| TP1 fill behavior | Move SL to breakeven |
| Position size formula | `(Account * Risk%) / abs(Entry - SL)` |

Kill switch state is persisted in the database. A process restart does not reset it — the bot checks the DB record on every startup before placing any orders.

---

## Deployment

All services deploy to **Railway** from the `main` branch via auto-deploy. Push to main triggers Railway's build pipeline for each changed service.

| Service | Railway URL pattern | Internal URL |
|---------|--------------------|-----------—-|
| Frontend | `u2algo.up.railway.app` | — |
| Backend | `backend.up.railway.app` | `backend.railway.internal:8080` |
| AI Engine | `ai-engine.up.railway.app` | `ai-engine.railway.internal:8000` |
| PostgreSQL | Managed by Railway | `postgres.railway.internal:5432` |

Each service directory contains a `railway.toml` with its build and deploy configuration.

**Do not run `railway up` or `railway deploy` manually.** Production deploys are triggered exclusively by pushing to `main`.

---

## Development Workflow

This project follows a structured superpowers workflow for every feature:

1. **Brainstorm** — analyze requirements, surface 2-3 approaches, get alignment before writing code
2. **Plan** — break the work into 2-5 minute tasks, save to `docs/superpowers/plans/`
3. **TDD** — write failing tests first (RED), implement to pass (GREEN), refactor (REFACTOR)
4. **Subagent Review** — dispatch an independent agent for code review before merging
5. **Verify** — run build, tests, and lint; only mark complete after all checks pass

Specifications live in `docs/superpowers/specs/`, plans in `docs/superpowers/plans/`.

---

## Contributing

### Branch Naming

```
feat/<scope>/<description>    new feature
fix/<scope>/<description>     bug fix
refactor/<scope>/<description>
```

### Commit Format

```
feat(frontend): add markets overview page
fix(ai-engine): remove nonexistent strategy_code column
refactor(backend): extract order placement into separate service
```

Run lint and type-check before committing:

```bash
# Frontend
cd frontend && npm run lint && npx tsc --noEmit

# Backend
cd backend && dotnet build

# AI Engine
cd ai-engine && python -m pytest
```

### Pull Request Process

1. All PRs target `main`
2. Require passing CI (lint, typecheck, unit tests)
3. Backend changes require explicit review — do not modify backend endpoints without confirming no breaking changes
4. Exchange API keys and secrets must never appear in source code — use `.env` files only

---

## License

Proprietary — AntiGravity Ventures. All rights reserved.
