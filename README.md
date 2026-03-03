# u2Algo — AI-Powered Trading Platform

A polyglot monorepo combining a .NET trading backend, Next.js frontend, Python AI agent swarm, education platform, trading games, and automated trading bots for algorithmic cryptocurrency trading.

## Architecture

```
Browser → Next.js Frontend (u2algo.com)
              ↓  /api/* proxy
         .NET Backend (backend.railway.internal)
           ↓              ↓
    PostgreSQL     Python AI Engine (ai-engine.railway.internal)
   (shared DB)         ↓         ↓         ↓
                 Alpha     Technical   Risk
                 Scout     Analyst    Sentinel
                    ↘        ↓        ↙
                   PrimeOrchestrator
                        ↓
                    Quant Lab (nightly optimization)
```

## Services

| Service | Tech | Port | Description |
|---------|------|------|-------------|
| **frontend** (u2Algo) | Next.js 16 / React 19 | 3000 | Trading dashboard, charts, AI chat, API proxy |
| **backend** | .NET 9.0 (C#) | 8080 | Trading API, auth (JWT), indicators, backtesting, payments |
| **ai-engine** | Python 3.12 (FastAPI) | 8000 | AI agent swarm, signals, orchestration |
| **school** | Next.js | 3001 | Trading education platform |
| **games** | Next.js | 3002 | Trading education games |
| **bots-u2Algo** | Python 3.11 (FastAPI) | 8080 | EW+SMC trader, hedge bot, arbitrage bot |
| **PostgreSQL** | PostgreSQL 15+ | 5432 | Shared database for all services |

## Quick Start

```bash
# 1. Clone
git clone https://github.com/Leblepito/u2Algo.git
cd u2Algo

# 2. Environment
cp .env.example .env
# Edit .env with your API keys and database credentials

# 3. Run with Docker Compose
docker compose up

# 4. Run database migrations
bash scripts/run-migrations.sh
```

Open http://localhost:3000 for the frontend, http://localhost:8080/swagger for backend API docs.

## Project Structure

```
u2Algo/
├── frontend/         → Next.js 16 Trading Dashboard + API Proxy
│   ├── app/          → App Router pages & API routes
│   ├── components/   → 30+ React components
│   ├── lib/          → Auth, i18n, API clients, utilities
│   └── types/        → TypeScript type definitions
├── backend/          → .NET 9.0 Clean Architecture API
│   └── src/FinancePlatform.API/
│       ├── Auth/     → JWT auth, refresh tokens, sessions
│       ├── Controllers/ → 21 REST API controllers
│       └── Services/ → AI, payments, alerts, admin seed
├── ai-engine/        → Python AI Agent Swarm (FastAPI)
│   └── src/
│       ├── agents/   → 5 trading agents
│       ├── core/     → Memory, message bus, consensus engine
│       ├── indicators/ → RSI, Bollinger, SMC, Elliott Wave, S/R
│       └── services/ → Binance, Telegram, DB, content generator
├── school/           → Next.js Education Platform
├── games/            → Next.js Trading Games
├── bots/             → Automated Trading Bots
│   ├── ew-smc-trader/ → Elliott Wave + SMC trading bot
│   ├── hedge-bot/    → Hedging strategy bot
│   └── arbitrage-bot/ → Arbitrage strategy bot
├── database/         → PostgreSQL migration files (001-011)
├── docs/             → Architecture & deployment documentation
├── scripts/          → Setup and utility scripts
├── deploy.sh         → GitHub PR + merge deploy script
└── docker-compose.yml → Local development orchestration
```

## AI Agent Swarm

The platform uses a hierarchical multi-agent system:

- **Alpha Scout** — Sentiment analysis via RSS feeds and NLP
- **Technical Analyst** — SMC (Order Blocks, FVG), Elliott Wave, S/R, RSI, Bollinger
- **Risk Sentinel** — Portfolio protection, kill switch, volatility monitoring
- **PrimeOrchestrator** — Consensus voting, signal aggregation, final decision
- **Quant Lab** — Nightly performance optimization (AutoML)

## Key Features

- Real-time crypto charting with TradingView-style indicators
- Backtesting engine with strategy simulation
- JWT authentication with subscription tiers (Free/Pro/Premium)
- Admin seed service for automated user provisioning
- Next.js API proxy (eliminates CORS, uses Railway internal networking)
- Multi-language support (EN, TR, TH, AR, RU, ZH)
- Telegram alert integration
- Claude & Gemini AI-powered trading education (Dr. Wave)
- Multi-agent signal generation and risk management
- Payment integrations (Stripe, PayTR, iyzico, crypto/USDT)
- Trading education with interactive games

## Deployment (Railway)

All services deploy automatically from the `main` branch on Railway.

| Service | Domain | Internal URL |
|---------|--------|-------------|
| frontend | `u2algo.com` | — |
| backend | `backend-production-*.up.railway.app` | `backend.railway.internal:8080` |
| ai-engine | `ualgotradeai.up.railway.app` | `ai-engine.railway.internal:8000` |
| school | `school-production-*.up.railway.app` | — |
| games | `games-production-*.up.railway.app` | — |
| bots | `bots-u2algo-production.up.railway.app` | — |

The frontend proxies all `/api/*` requests to the backend via Railway's private network — no `api.u2algo.com` domain needed.

Database connections prefer `DATABASE_PRIVATE_URL` over `DATABASE_URL` to avoid egress fees.

## Deploy Script

```bash
# Quick deploy: creates PR, merges to main, triggers Railway auto-deploy
./deploy.sh <GITHUB_TOKEN> [BRANCH]
```

## License

Proprietary — AntiGravity Ventures
