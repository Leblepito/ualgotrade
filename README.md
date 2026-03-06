# u2ALGO — AI-Powered Trading Platform

A polyglot monorepo combining a .NET trading backend, Next.js frontend, Python AI agent swarm, and automated trading bots for algorithmic cryptocurrency trading.

## Architecture

```
Browser → Next.js Frontend (u2algo.com)
              ↓  (API proxy routes)
         .NET Backend (api.u2algo.com)
           ↓              ↓
    PostgreSQL     Python AI Engine (internal)
   (shared DB)       ↓         ↓         ↓
                 Alpha     Technical   Risk
                 Scout     Analyst    Sentinel
                    ↘        ↓        ↙
                   PrimeOrchestrator
                        ↓
                    Quant Lab (nightly optimization)
                        ↓
                  Trading Bots (automated execution)
```

## Services

| Service | Tech | Port | Description |
|---------|------|------|-------------|
| **backend** | .NET 9.0 (C#) | 8080 | Trading API, auth, indicators, backtesting, market data |
| **frontend** | Next.js 16 | 3000 | Trading dashboard, charts, AI chat |
| **ai-engine** | Python 3.12 (FastAPI) | 8000 | AI agent swarm, signals, orchestration |
| **school** | Next.js 15 | 3001 | Trading education platform |
| **games** | Next.js | 3002 | Interactive trading games |
| **cockpit** | Next.js | 3003 | Admin/operations dashboard |
| **bots** | Python | — | Automated trading bots (arbitrage, EW-SMC, hedge) |
| **PostgreSQL** | PostgreSQL 15+ | 5432 | Shared database |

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

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Yes | Claude API key for AI features |
| `GEMINI_API_KEY` | No | Google Gemini fallback |
| `AUTH_SIGNING_KEY` | Prod | JWT signing key (auto-generated in dev) |
| `DATABASE_URL` | No | PostgreSQL connection string |
| `BINANCE_API_KEY` | No | Binance API (for bots only) |
| `TELEGRAM_BOT_TOKEN` | No | Telegram alert integration |
| `STRIPE_SECRET_KEY` | No | Payment processing |

## Project Structure

```
u2Algo/
├── backend/              → .NET 9.0 Clean Architecture API
│   └── src/
│       ├── FinancePlatform.API/           → Controllers, filters, middleware
│       ├── FinancePlatform.Application/   → Services, interfaces
│       ├── FinancePlatform.Domain/        → Entities, value objects
│       └── FinancePlatform.Infrastructure/→ Binance/CoinGecko providers, DB
├── frontend/             → Next.js 16 Trading Dashboard
│   ├── app/api/          → API proxy routes (eliminates CORS issues)
│   └── cockpit/          → Admin operations dashboard
├── ai-engine/            → Python AI Agent Swarm (FastAPI)
├── school/               → Next.js Education Platform
├── games/                → Next.js Interactive Trading Games
├── bots/                 → Automated Trading Bots
│   ├── arbitrage-bot/    → Cross-exchange arbitrage
│   ├── ew-smc-trader/    → Elliott Wave + SMC strategy
│   └── hedge-bot/        → Hedging strategy
├── database/             → PostgreSQL migration files
├── docs/                 → Architecture & deployment docs
└── scripts/              → Setup and utility scripts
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
- Multi-source market data with automatic failover (Binance mirror rotation + CoinGecko fallback)
- Backtesting engine with strategy simulation
- JWT authentication with subscription tiers (Free/Pro/Premium)
- Telegram alert integration
- Claude AI-powered trading education and chat
- Multi-agent signal generation and risk management
- Automated trading bots (arbitrage, EW-SMC, hedging)

## Market Data Resilience

The backend uses a multi-endpoint rotation strategy to handle Binance geo-blocking:

1. `data-api.binance.vision` (CDN-backed, no geo-block) — primary
2. `api1.binance.com` through `api4.binance.com` — fallbacks
3. CoinGecko — last resort with volume estimation

All API controllers are protected by a global exception filter that returns structured JSON errors instead of unhandled 500s.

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

## Development

```bash
# Backend (requires .NET 9 SDK)
cd backend && dotnet run --project src/FinancePlatform.API

# Frontend (requires Node 20+)
cd frontend && npm install && npm run dev

# AI Engine (requires Python 3.12+)
cd ai-engine && pip install -r requirements.txt && uvicorn src.main:app --reload

# School
cd school && npm install && npm run dev
```

## License

Proprietary — AntiGravity Ventures
