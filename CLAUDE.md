# u2Algo — AI-Powered Trading & Education Platform

## Project Overview
u2Algo is an AI-powered crypto trading platform where users write prompts to generate strategies, backtest them, and deploy AI trading bots. Includes education hub with interactive math academy, u2coin economy, and prediction arena.

## Architecture
- **Frontend**: Next.js 16 + React 19 + TypeScript + Tailwind 4 (`frontend/`)
- **Backend**: .NET 9 + C# + PostgreSQL 15 (`backend/`)
- **AI Engine**: Python 3.12 + FastAPI (`ai-engine/`) — trading bots, signals, AI strategy generation, education services
- **Database**: PostgreSQL with 46+ migrations (`database/postgres/`)
- **Virtual Office**: Supervisor + TUI + 3D Office (`office/`) — local dev orchestration
- **COWORK Bridge**: Events → ireska.com 3D visualization (enabled by default)

## Virtual Office (IMPORTANT)
The Virtual Office runs as a background daemon via pm2. Check status:
```bash
cd office && npx pm2 status
```
- **Supervisor**: manages agent teams, runs on WebSocket :3334, health at :3335
- **3D Office**: React Three Fiber at http://localhost:3333
- **Master Consultant**: top-level oracle agent (trading + marketing expert)
- **Agent hierarchy**: Master → Supervisor → Team Agents → Sub-agents

If supervisor is not running:
```bash
cd office && npx tsc -p tsconfig.json && npx pm2 start ecosystem.config.cjs
```

## Deploy
- Platform: **Railway** (NOT Vercel)
- Deploy: `cd frontend && railway up` or push to main (GitHub auto-deploy)
- Services: frontend, backend, ai-engine, games, school, postgres

## Key Rules
- NEVER break the running backend/ai-engine — protect production systems
- Use superpowers skills BEFORE and AFTER every task
- All agents must follow blueprint rules (see office/supervisor/blueprints.ts)
- Backend changes allowed but be careful — no breaking changes to existing endpoints
- LLM ürettiği kod ASLA doğrudan exec() ile çalıştırılmaz — sandbox + code_validator
- u2coin GERÇEK PARA DEĞİL — her yerde "sanal para" / "oyun parası" ifadesi kullan

## Design System (ZORUNLU)
- Card bg: `bg-white/[0.03]`, `bg-white/[0.02]` with `border border-white/[0.06]`
- Primary accent: `text-[#00f0ff]` (cyan)
- Success/bullish: `text-[#00ff88]`, Danger/bearish: `text-[#ff3366]`
- Warning: `text-[#ffaa00]`, Muted: `text-slate-400`, Heading: `text-white font-display`
- Corners: `rounded-xl`, Gradient btn: `bg-gradient-to-r from-[#00f0ff] to-[#0080ff]`

## Auth & Plan Gating
```tsx
const { user, isPro, planCode } = useUser();
// free: 3 strategy/day, 3 backtest/day, 3 predictions/day
// pro: unlimited backtest + paper trade, 20 predictions/day
// premium: live trade bot, unlimited predictions
```

## Dev Commands
```bash
# Frontend dev
cd frontend && npx next dev

# Run tests
cd frontend && npx playwright test          # E2E
cd office && npx vitest run                  # Office tests

# Office management
cd office && npx pm2 status                  # Check supervisor
cd office && npx pm2 logs u2algo-supervisor  # View logs
curl http://localhost:3335/health            # Health check
```

## Domain Structure
| Domain | Pages | Agent |
|--------|-------|-------|
| Trading | /bot, /signals, /analysis, /backtest, /performance, /indicators | trading-core |
| Strategies | /strategies, /strategies/new, /strategies/[id] | trading-core |
| Platform | /admin/*, /settings, /auth, /marketplace, /pricing | platform-infra |
| Education | /education/*, /education/games/*, /education/school | education-games |
| Academy | /education/academy/*, /education/arena/*, /education/wallet | education-games |
| Marketing | /, /blog, /how-it-works, /swarm | marketing-seo |
| UI | All components, layout, design system | frontend-ui |

## Skills
- **u2algo-feature-builder**: Mimari, pattern, scaffold. Her kod yazarken oku.
- **u2algo-gya**: GYA kalite dongusu. Her faz basinda otomatik uygula.
