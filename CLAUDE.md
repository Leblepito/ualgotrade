# u2Algo — AI-Powered Trading & Education Platform

## Project Overview
u2Algo is a full-stack algorithmic trading platform with education, marketplace, and AI agent systems.

## Architecture
- **Frontend**: Next.js 16 + React 19 + TypeScript + Tailwind 4 (`frontend/`)
- **Backend**: .NET 9 + C# + PostgreSQL 15 (`backend/`)
- **AI Engine**: Python 3.12 + FastAPI (`ai-engine/`) — trading bots, signals, marketing agents
- **Database**: PostgreSQL with 43 migrations (`database/postgres/`)
- **Virtual Office**: Supervisor + TUI + 3D Office (`office/`) — local dev orchestration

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
| Platform | /admin/*, /settings, /auth, /marketplace, /pricing | platform-infra |
| Education | /education/*, /education/games/*, /education/school | education-games |
| Marketing | /, /blog, /blognews, /swarm | marketing-seo |
| UI | All components, layout, design system | frontend-ui |
