# u2Algo — AI-Powered Crypto Trading Platform

## Project Overview
u2Algo is an AI-powered crypto trading platform where users write prompts to generate strategies, backtest them, and deploy AI trading bots. Pure trading focus: signals, analysis, bot management, marketplace.

## Architecture
- **Frontend**: Next.js 16 + React 19 + TypeScript + Tailwind 4 (`frontend/`)
- **Backend**: .NET 9 + C# — Vercel Serverless via API routes (`frontend/app/api/`)
- **AI Engine**: Python 3.12 + FastAPI → Vercel Python Serverless (`ai-engine/`)
- **Database**: Supabase PostgreSQL (`gjfndaaewpssvooqnudr`)

## Deploy
- **Platform: Vercel (frontend + API) + Supabase (database) — NO Railway**
- Frontend + API routes: Vercel auto-deploy from main
- AI Engine: Vercel Python serverless functions
- Database: Supabase `gjfndaaewpssvooqnudr` (ap-southeast-1)
- Vercel Project: `prj_MyudARK9HI0GKWWI1XS2LcheKPT8` (u2-algo)

## Environment Variables (Vercel + .env.local)
```
NEXT_PUBLIC_SUPABASE_URL=https://gjfndaaewpssvooqnudr.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon_key>
SUPABASE_SERVICE_ROLE_KEY=<service_role_key>
NEXT_PUBLIC_APP_URL=https://u2algo.vercel.app
```

## Supabase Tables
- `users` — trader profiles, plan
- `bots` — trading bot configs + performance
- `signals` — buy/sell signals (Realtime enabled)
- `trades` — executed trades (Realtime enabled)
- `backtests` — strategy backtest results
- `marketplace_strategies` — published strategies

## Key Rules
- **NO Railway. NO Docker in production.** All infra = Vercel + Supabase
- Use `src/lib/supabase/server.ts` (service role) in API routes
- Use `src/lib/supabase/client.ts` (anon key) in React components
- LLM üretilen kod ASLA doğrudan exec() ile çalıştırılmaz — sandbox + code_validator
- NEVER break the running bot system — protect production logic

## Multi-Terminal Development (3 Paralel Oturum)
- **FRONTEND** (`frontend/`), **BACKEND** (`frontend/app/api/`), **AI-ENGINE** (`ai-engine/`)
- Her görevde 3 faz ZORUNLU: Başlangıç (brainstorm+plan) → Geliştirme (TDD+debug) → Doğrulama (verify+review)

## Git Flow
- Branch: `feat/<feature>` | `fix/<bug>` | `agent/<role>/<feature>`
- Commit: `feat(frontend): add signal dashboard`
- PR → main (never push directly)
