# u2ALGO — AI-Powered Algorithmic Trading Platform

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js) ![.NET](https://img.shields.io/badge/.NET-9.0-purple?logo=dotnet) ![Python](https://img.shields.io/badge/Python-3.12-blue?logo=python) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15+-blue?logo=postgresql) ![Railway](https://img.shields.io/badge/Railway-deployed-green?logo=railway) ![Tests](https://img.shields.io/badge/tests-258%20unit%20%2B%2014%20E2E-brightgreen)

A polyglot monorepo combining a .NET trading backend, Next.js frontend, Python AI agent swarm, automated trading bots, and a mobile app for algorithmic cryptocurrency trading.

## Architecture

```
Browser / Mobile App
        ↓
  Next.js Frontend (u2algo.com)
        ↓  (API proxy routes)
  .NET Backend (api.u2algo.com)
     ↓              ↓
PostgreSQL    Python AI Engine (internal)
(shared DB)     ↓         ↓         ↓
            Alpha     Technical   Risk
            Scout     Analyst    Sentinel
               ↘        ↓        ↙
              PrimeOrchestrator
                   ↓
             Quant Lab (nightly optimization)
                   ↓
           Trading Bots (automated execution)
              ↓         ↓         ↓
          Arbitrage   EW-SMC    Hedge
```

## Services

| Service | Tech | Port | Description |
|---------|------|------|-------------|
| **backend** | .NET 9.0 (C#) | 8080 | Trading API, auth, indicators, backtesting, market data, payments |
| **frontend** | Next.js 16 | 3000 | Trading dashboard, charts, AI chat, signal feed |
| **ai-engine** | Python 3.12 (FastAPI) | 8000 | AI agent swarm, signals, orchestration, trade execution |
| **school** | Next.js 15 | 3001 | Trading education platform |
| **games** | Next.js 15 | 3002 | Interactive trading games |
| **cockpit** | Next.js 15 | 3003 | Admin/operations dashboard |
| **mobile** | React Native (Expo) | — | iOS & Android trading app |
| **bots** | Python | — | Automated trading bots (arbitrage, EW-SMC, hedge) |
| **PostgreSQL** | PostgreSQL 15+ | 5432 | Shared database (52 migrations) |

## Quick Start

```bash
# 1. Clone
git clone https://github.com/Leblepito/u2Algo.git
cd u2Algo

# 2. Environment
cp .env.example .env
# Edit .env with your values (API keys, DB credentials, etc.)

# 3. Run with Docker
docker compose up

# 4. Run migrations (optional, tables auto-create on first boot)
./scripts/run-migrations.sh
```

### Local Development

```bash
# Backend (requires .NET 9 SDK)
cd backend && dotnet run --project src/FinancePlatform.API

# Frontend (requires Node 20+)
cd frontend && npm install && npm run dev

# AI Engine (requires Python 3.12+)
cd ai-engine && pip install -e . && uvicorn src.main:app --reload

# School
cd school && npm install && npm run dev

# Games
cd games && npm install && npm run dev

# Mobile (requires Expo CLI)
cd mobile && npx expo start
```

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Yes | Claude API key for AI features |
| `GEMINI_API_KEY` | No | Google Gemini fallback |
| `AUTH_SIGNING_KEY` | Prod | JWT signing key (auto-generated in dev) |
| `DATABASE_URL` | No | PostgreSQL connection string |
| `BINANCE_API_KEY` | No | Binance API for market data |
| `BINANCE_TRADE_API_KEY` | No | Binance API for bot trading |
| `TELEGRAM_BOT_TOKEN` | No | Telegram alert integration |
| `STRIPE_SECRET_KEY` | No | Stripe payment processing |
| `PAYTR_*` | No | PayTR Turkish payment integration |
| `IYZICO_*` | No | Iyzico Turkish payment integration |
| `RESEND_API_KEY` | No | Email notifications |

## Project Structure

```
u2Algo/
├── backend/                → .NET 9.0 Clean Architecture API
│   └── src/
│       ├── FinancePlatform.API/           → Controllers (24), filters, middleware, auth
│       ├── FinancePlatform.Application/   → Services, interfaces (12)
│       ├── FinancePlatform.Domain/        → Entities (60+), value objects
│       ├── FinancePlatform.Infrastructure/→ Binance/CoinGecko providers, DB access
│       └── FinancePlatform.Tests/         → Unit & integration tests
├── frontend/               → Next.js 16 Trading Dashboard
│   ├── app/                → App Router pages
│   │   ├── api/            → API proxy routes (eliminates CORS)
│   │   ├── analysis/       → Technical analysis
│   │   ├── backtest/       → Strategy backtesting
│   │   ├── bot/            → Bot management
│   │   ├── education/      → Education hub & games
│   │   ├── indicators/     → Indicator library
│   │   ├── marketplace/    → Strategy marketplace
│   │   ├── performance/    → Performance analytics
│   │   ├── portfolio/      → Portfolio tracking
│   │   ├── pricing/        → Subscription plans
│   │   ├── signals/        → Signal feed
│   │   └── swarm/          → AI swarm dashboard
│   ├── components/         → 135+ UI components
│   ├── contexts/           → React contexts
│   ├── hooks/              → Custom hooks
│   ├── lib/                → Utilities (auth, fetcher, schemas, etc.)
│   └── types/              → TypeScript definitions
├── ai-engine/              → Python AI Agent Swarm (FastAPI)
│   └── src/
│       ├── agents/         → 5 AI agents (orchestrator, analyst, scout, sentinel, quant)
│       ├── api/endpoints/  → REST + WebSocket endpoints
│       ├── core/           → Decision engine, memory, message bus
│       ├── indicators/     → RSI, Bollinger, Elliott Wave, SMC, S/R
│       ├── services/       → Trade execution pipeline
│       └── tasks/          → Scheduled tasks (nightly optimization)
├── school/                 → Next.js 15 Education Platform
├── games/                  → Next.js 15 Interactive Trading Games
├── cockpit/                → Next.js 15 Admin Dashboard
├── mobile/                 → React Native (Expo) Mobile App
│   └── app/(tabs)/        → Home, analysis, signals, settings
├── bots/                   → Automated Trading Bots
│   ├── arbitrage-bot/      → Cross-exchange arbitrage
│   ├── ew-smc-trader/      → Elliott Wave + SMC strategy
│   └── hedge-bot/          → Hedging strategy
├── database/postgres/      → 52 PostgreSQL migration files
├── agents/                 → Agent specification docs
├── docs/                   → Architecture & deployment docs
├── scripts/                → Setup and utility scripts
├── docker-compose.yml      → 7-service orchestration
└── deploy.sh               → Railway deployment automation
```

## Available Scripts

```bash
# Frontend
cd frontend && npm run dev       # Development server (port 3000)
cd frontend && npm run build     # Production build
cd frontend && npm run lint      # ESLint check
cd frontend && npx jest          # Unit tests (258 tests)
cd frontend && npx playwright test  # E2E tests (14 specs)
cd frontend && ANALYZE=true npm run build  # Bundle analysis

# Backend
cd backend && dotnet run --project src/FinancePlatform.API  # Dev server (port 8080)
cd backend && dotnet build       # Build check
cd backend && dotnet test        # Unit tests

# AI Engine
cd ai-engine && uvicorn src.main:app --reload  # Dev server (port 8000)
cd ai-engine && python -m pytest               # Unit tests (40 test files)
```

## AI Agent Swarm

The platform uses a hierarchical multi-agent system with consensus voting:

| Agent | Role | Cycle |
|-------|------|-------|
| **Alpha Scout** | Sentiment analysis via 50+ RSS feeds and NLP | 60s |
| **Technical Analyst** | SMC (Order Blocks, FVG), Elliott Wave, S/R, RSI, Bollinger | 60s |
| **Risk Sentinel** | Portfolio protection, kill switch, volatility monitoring | 5s |
| **PrimeOrchestrator** | Consensus voting, signal aggregation, final decision | 60s |
| **Quant Lab** | Nightly performance optimization and parameter tuning | Daily 00:00 UTC |

### Risk Management

- Per-trade max risk: 2%
- Portfolio max drawdown: 15%
- Max daily trades: 10
- Max single asset allocation: 25%
- Cool-down after loss: 1+ hour
- Kill switch veto authority on Risk Sentinel

## Key Features

### Trading & Analysis
- Real-time crypto charting with TradingView-style indicators (lightweight-charts)
- Multi-timeframe analysis (1m, 5m, 15m, 1h, 4h, 1d, 1w)
- Smart Money Concepts (Order Blocks, Fair Value Gaps, Breaker Blocks)
- Elliott Wave pattern detection
- Support/Resistance identification
- Strategy backtesting with historical simulation
- Multi-indicator composite alerts
- Drawing tools (trend lines, rectangles)
- Portfolio performance analytics (Sharpe, Sortino, Max Drawdown)

### AI & Automation
- 5-agent hierarchical swarm with consensus voting
- Real-time signal generation (60-second scan cycle)
- Event-driven trade execution pipeline
- Agent memory system (persistent learning via PostgreSQL)
- Claude AI-powered chat and analysis
- Automated trading bots (arbitrage, EW-SMC, hedge)

### Marketplace & Payments
- Indicator and bot marketplace with reviews
- Subscription tiers: Free / Pro / Premium
- Stripe payment integration
- Turkish payment methods (PayTR, Iyzico)
- Cryptocurrency payments
- U2Coin virtual currency system

### Education
- 7+ interactive trading games (Block Master, Bollinger Storm, Market Pacman, Shinobi Temple, etc.)
- Kids-focused trading curriculum
- AI-powered tutoring (Dr. Wave)
- Lesson progress tracking

### Platform
- Multi-language support (6 languages: EN, TR, TH, AR, RU, ZH)
- Dark/light theme
- Mobile app (iOS & Android)
- WebSocket real-time updates
- Telegram alert integration
- Admin cockpit dashboard

## Market Data Resilience

The backend uses a multi-endpoint rotation strategy to handle Binance geo-blocking:

1. `data-api.binance.vision` (CDN-backed, no geo-block) — primary
2. `api1.binance.com` through `api4.binance.com` — fallbacks
3. CoinGecko — last resort with volume estimation

All API controllers are protected by a global exception filter that returns structured JSON errors.

## Deployment

Deployed on **Railway** with subdomain routing:

| URL | Service |
|-----|---------|
| `u2algo.com` | Main trading dashboard |
| `api.u2algo.com` | Backend API |
| `school.u2algo.com` | Education platform |
| `games.u2algo.com` | Trading games |
| Internal only | AI Engine, Bots |

Each service has its own `railway.toml` and `Dockerfile` for independent deployment.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 16, React 19, TypeScript 5.9, TailwindCSS 4 |
| **Backend** | .NET 9.0, ASP.NET Core, C# |
| **AI Engine** | Python 3.12, FastAPI, asyncpg, APScheduler |
| **Mobile** | React Native, Expo |
| **Database** | PostgreSQL 15+ |
| **Charting** | lightweight-charts 5.1 |
| **AI** | Anthropic Claude SDK, Google Gemini |
| **Payments** | Stripe, PayTR, Iyzico, Crypto |
| **Deployment** | Railway, Docker |
| **Testing** | Jest, React Testing Library, pytest, xUnit |

## License

Proprietary — AntiGravity Ventures
