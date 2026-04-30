# u2Algo — AI-Powered Crypto Trading Platform

## Project Overview

u2Algo is an AI-powered crypto trading platform where users write prompts to generate strategies, backtest them, and deploy AI trading bots. Pure trading focus: signals, analysis, bot management, marketplace.

## Architecture

- **Frontend**: Next.js 16 + React 19 + TypeScript + Tailwind 4 (`frontend/`) — deployed to **Vercel**
- **Backend**: .NET 9 + C# (`backend/`) — deployed to **Railway** (Docker)
- **AI Engine**: Python 3.12 + FastAPI (`ai-engine/`) — deployed to **Railway** (Docker), hosts the in-process trading bot
- **Database**: Supabase PostgreSQL (`gjfndaaewpssvooqnudr`, ap-southeast-1)
- **Local Agent Infrastructure**: Mac mini + bağlı sunucu — 7/24 çalışan Leblep + otomasyon ajanları (production değil, dev/asistan tarafı)

## Deploy (Hybrid: Railway + Supabase + Vercel)

- **Frontend**: Vercel auto-deploy from main (`vercel.json`, project `prj_MyudARK9HI0GKWWI1XS2LcheKPT8` / u2-algo)
- **Backend**: Railway (Dockerfile, `backend/railway.toml`, health `/health/live`)
- **AI Engine + Bot**: Railway (Dockerfile, `ai-engine/railway.toml`, health `/readiness`)
- **Database**: Supabase managed Postgres + Realtime channels for `signals`/`trades`
- **Local agents**: Mac mini + sunucu üzerinde lokal çalışır — repo'yu klonlar, Leblep/Claude Code/otomasyon scriptleri burada koşar (production servisi değil)

## Service Routing

- `frontend/app/api/bot/route.ts` → `AI_ENGINE_URL` (Railway) for bot endpoints, `BACKEND_URL` (Railway) for `/api/account/me`
- Frontend reads Supabase directly via `NEXT_PUBLIC_SUPABASE_*` (anon)
- API routes use `SUPABASE_SERVICE_ROLE_KEY` for privileged DB ops
- AI Engine → Supabase Postgres via SQLAlchemy/asyncpg (server-side)

## Environment Variables

```
# Frontend (Vercel + .env.local)
NEXT_PUBLIC_SUPABASE_URL=https://gjfndaaewpssvooqnudr.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon_key>
SUPABASE_SERVICE_ROLE_KEY=<service_role_key>
NEXT_PUBLIC_APP_URL=https://u2algo.vercel.app
AI_ENGINE_URL=https://<railway-ai-engine>.up.railway.app
BACKEND_URL=https://<railway-backend>.up.railway.app
AI_ENGINE_SECRET=<internal-secret>

# Railway services (.NET + ai-engine)
DATABASE_URL=postgresql://...supabase...
AI_ENGINE_SECRET=<internal-secret>     # AI Engine accepts X-Internal-Secret
ADMIN_EMAILS=utkucanuysall@gmail.com
EFLOUD_ALLOW_MAINNET=                  # leave unset until cutover
```

## Supabase Tables (Realtime where relevant)

- `users` — trader profiles, plan
- `bots` — trading bot configs + performance
- `signals` — buy/sell signals (Realtime)
- `trades` — executed trades (Realtime)
- `backtests` — strategy backtest results
- `marketplace_strategies` — published strategies
- `bot_config`, `efloud_state` — bot runtime config + persisted breaker/positions

## Key Rules

- Hybrid stack: **Vercel = frontend**, **Railway = backend + AI engine**, **Supabase = database**. None of these is optional; "kill Railway" or "kill Vercel" is a stack-level decision, not an ad-hoc edit.
- Supabase boundary: `frontend/src/lib/supabase/server.ts` (service role) only inside API routes; `client.ts` (anon) only in React components
- LLM üretilen kod ASLA doğrudan `exec()` ile çalıştırılmaz — sandbox + `code_validator` zorunlu
- Bot kodu yazarken 13 güvenlik invariantı (kill switch DB-persisted, max risk/trade %2, TP1→breakeven SL, vb.) ihlal edilmez — detay AGENTS.md TUZAK 4
- NEVER break the running bot system — production logic'i koru

## Multi-Terminal Development (3 Paralel Oturum)

- **FRONTEND** (`frontend/`), **BACKEND** (`backend/`), **AI-ENGINE** (`ai-engine/`)
- Her görevde 3 faz ZORUNLU: Başlangıç (brainstorm+plan) → Geliştirme (TDD+debug) → Doğrulama (verify+review)

## Local Agent Workflow (Mac mini + sunucu)

- Lokal makinelerde repo klonu + Leblep + Claude Code + otomasyon scriptleri
- Agent ordusu deploy edilmez (production değil); dev'i hızlandırma + arka plan otomasyonu için
- Lokal agentların ürettiği commit/PR'lar Vercel/Railway pipeline'larından geçer (uzaktan deploy değişmez)

## Git Flow

- Branch: `feat/<feature>` | `fix/<bug>` | `agent/<role>/<feature>`
- Commit: `feat(frontend): add signal dashboard`
- PR → main (never push directly)
