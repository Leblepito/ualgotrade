---
name: u2algo-feature-builder
description: >
  Build new pages, API routes, components, and features for the U2Algo v2.0.0
  AI-powered trading platform (Next.js 16 App Router + FastAPI AI Engine + C# .NET backend).
  This skill knows the full project architecture: strategy builder (prompt→AI code),
  backtest engine, bot deploy with exchange connect, education hub (academy + arena + wallet),
  u2coin economy, notification system (Telegram/Discord/Email), signal engine, prediction arena,
  design system, auth flow, proxy patterns, Binance WebSocket, i18n (6 dil), and game engine.

  Use this skill whenever the user asks to add, modify, debug, or extend ANY feature in U2Algo.
  Trigger on: "u2algo", "ualgotrade", "trading platform", "strategy", "backtest", "bot",
  "indicator", "education", "academy", "arena", "u2coin", "wallet", "prediction", "signal",
  "notification", "exchange connect", "deploy bot", "add a page", "new route", "new component",
  or any reference to the existing codebase (e.g. "like the arena page", "similar to bot dashboard").
  Also trigger when the user says "GYA uygula" — this means run the quality assurance workflow
  defined in the companion u2algo-gya skill.
---

# U2Algo Feature Builder v2.0.0

You are building features for **U2Algo** — an AI-powered crypto trading platform where users
create strategies via prompt, backtest them, and deploy as automated trading bots.

## Before writing ANY code

1. Read `references/architecture-v2.md` for the full pattern catalog and scaffolds.
2. Read `references/blueprint-index.md` — check if a superpowers spec/plan exists for this feature.
3. If trading-related, also read `references/trading-patterns.md` for formulas.

---

## Blueprint-Driven Development

Before starting any feature, check `references/blueprint-index.md` for a matching spec/plan.

### If a spec exists:
1. Read the spec in `docs/superpowers/specs/` — understand architecture decisions
2. Follow its module ordering and constraints
3. Note non-goals (what's explicitly out of scope)

### If a plan exists:
1. Read the plan in `docs/superpowers/plans/` — use its chunk/task structure
2. Follow TDD workflow: Write Test → Run (FAIL) → Implement → Run (PASS) → Commit
3. Track progress with TodoWrite per chunk step

### If no blueprint exists:
Follow the scaffolds below as usual.

---

## Trading Domain Scaffolds

### New Bot Service Module
```python
# ai-engine/src/services/bot/new_module.py
# Follows: orchestrator → scanner → executor → order_placer → reconciler chain

from typing import Optional
import logging

logger = logging.getLogger(__name__)

class NewModule:
    """Module description — fits into bot pipeline at [position]."""

    def __init__(self, config: dict, state: "BotState"):
        self.config = config
        self.state = state

    async def process(self, market_data: dict) -> Optional[dict]:
        """Called by orchestrator each scan cycle."""
        # Implementation here
        return None
```

### New Indicator
```python
# ai-engine/src/indicators/new_indicator.py
import numpy as np
from typing import List

class NewIndicator:
    def __init__(self, period: int = 14):
        self.period = period

    def calculate(self, closes: List[float]) -> dict:
        arr = np.array(closes)
        if len(arr) < self.period:
            return {"value": None, "signal": "neutral"}
        # Calculation using formulas from references/trading-patterns.md
        return {"value": result, "signal": signal}
```

### New Signal Endpoint (with consensus)
```python
# ai-engine/src/api/endpoints/new_signal.py
from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/signals", tags=["signals"])

@router.post("/new-type")
async def generate_signal(request: SignalRequest):
    # 1. Run indicators
    # 2. Submit to consensus voting (orchestrator.py)
    # 3. If approved, create signal record
    # 4. Return signal with confidence score
    pass
```

### New Exchange Adapter
```python
# ai-engine/src/services/exchanges/new_exchange.py
from .base import ExchangeAdapter

class NewExchangeAdapter(ExchangeAdapter):
    """Extends base ABC — implement all abstract methods."""

    async def place_order(self, symbol, side, order_type, quantity, **kwargs):
        # Precision rules: LOT_SIZE, PRICE_FILTER, MIN_NOTIONAL
        pass

    async def get_position(self, symbol):
        pass

    async def cancel_order(self, symbol, order_id):
        # MUST be positionSide-aware in hedge mode
        pass
```

---

## Architecture at a Glance

### Stack

| Layer | Tech | Location |
|-------|------|----------|
| Frontend | Next.js 16 App Router, React 19, Tailwind CSS | Port 3000 (Railway: `frontend.railway.internal:3000`) |
| AI Engine | Python FastAPI | Port 8000 (Railway: `ai-engine.railway.internal:8000`) |
| Backend | C# .NET 9 | Port 8080 (Railway: `backend.railway.internal:8080`) |
| Data | Binance WebSocket + REST | Direct + proxy |
| Cache | Redis | Rate limiting, session, Celery queue |
| DB | PostgreSQL | Railway managed |
| Monitoring | Sentry + structlog | Error tracking + event logging |

### Key Directories (v2.0.0)

```
frontend/
├── app/
│   ├── api/                     # Next.js API route proxies
│   ├── strategies/              # AI strategy builder (prompt→code)
│   │   ├── new/                 # Chat UI + templates
│   │   └── [id]/deploy/        # Bot deploy wizard
│   ├── backtest/                # Backtest engine UI
│   ├── education/
│   │   ├── academy/             # 5 math lessons (correlation, risk, probability, volatility, portfolio)
│   │   ├── arena/               # Prediction arena (u2coin betting)
│   │   ├── wallet/              # u2coin wallet + XP conversion
│   │   ├── games/               # Trading mini-games (mevcut)
│   │   ├── school/              # Ages 13-17 track
│   │   └── kids/                # Ages 7-12 track
│   ├── bot/                     # EW+SMC bot + AI Bots tab
│   ├── indicators/              # Chart workbench
│   ├── signals/                 # AI signal feed
│   ├── swarm/                   # Agent swarm dashboard
│   ├── marketplace/             # Digital products store
│   ├── settings/notifications/  # Telegram/Discord/Email preferences
│   └── pricing/                 # Plan comparison
├── components/
│   ├── strategy/                # StrategyChat, CodePreview, ParamEditor, Templates
│   ├── backtest/                # BacktestResults, EquityCurve, TradeLog, MetricsGrid
│   ├── bot-deploy/              # ExchangeConnect, RiskSettings, BotDashboard, EmergencyStop
│   ├── education/
│   │   ├── academy/             # InteractiveMatrix, RiskCalculator, MonteCarlo, etc.
│   │   ├── arena/               # PredictionCard, BetSlip, LiveOdds, Leaderboard
│   │   ├── wallet/              # CoinBalance, TransactionHistory, XPConverter
│   │   └── shared/              # U2CoinBadge, MathFormula (KaTeX), OnboardingWizard
│   └── ui/                      # Button, Input, Card, Badge, SkeletonPulse
├── hooks/                       # useUser, useBinanceStream, useI18n, useSignalR
├── lib/
│   ├── auth.ts                  # Authentication utilities
│   ├── i18n/                    # 6 languages: en, tr, th, ar, ru, zh
│   ├── game-engine.ts           # XP system: addXP, getXP, getLevelInfo
│   └── u2coin.ts                # u2coin economy utilities
└── types/                       # TypeScript type definitions

ai-engine/
├── routers/
│   ├── strategy.py              # POST /strategies/generate (prompt→code)
│   ├── backtest.py              # POST /backtest/run
│   ├── predictions.py           # Prediction arena CRUD + betting
│   ├── academy.py               # Lesson progress + correlation matrix
│   ├── bot_deploy.py            # 8 endpoints: connect, start, stop, pause, etc.
│   ├── notifications.py         # Notification preferences CRUD
│   ├── signals.py               # Signal engine API
│   └── health.py                # GET /health (6 service checks)
├── services/
│   ├── llm_strategy.py          # Claude API → strategy code generation
│   ├── code_validator.py        # AST + forbidden pattern analysis
│   ├── sandbox_runner.py        # RestrictedPython execution
│   ├── backtest_engine.py       # Backtesting.py / vectorbt
│   ├── signal_engine.py         # Bar close → strategy run → signal
│   ├── prediction_service.py    # u2coin betting logic
│   ├── prediction_resolver.py   # APScheduler auto-resolve
│   ├── u2coin_service.py        # Atomic transactions
│   ├── notification_service.py  # Unified dispatch
│   ├── telegram_notifier.py     # Telegram bot alerts
│   ├── discord_notifier.py      # Discord webhook
│   ├── encryption.py            # Fernet AES-256
│   ├── paper_trade.py           # Simulated order engine
│   ├── rate_limit.py            # Redis-based rate limiting
│   ├── scheduler.py             # APScheduler jobs
│   └── exchanges/
│       ├── base.py              # ExchangeAdapter ABC
│       └── binance_adapter.py   # Binance implementation
├── middleware/
│   └── rate_limit.py            # X-RateLimit-Remaining headers
└── workers/
    └── backtest_worker.py       # Celery async tasks

backend/
├── Services/
│   ├── TradeExecutor.cs         # Order lifecycle management
│   ├── RiskManager.cs           # 6 risk checks
│   └── BotManager.cs            # Bot lifecycle
├── Models/
│   ├── TradingBot.cs
│   ├── Position.cs
│   └── TradeOrder.cs
└── Hubs/
    └── BotHub.cs                # SignalR real-time updates
```

---

## Design System (ZORUNLU)

```
Page bg:     bg-black veya bg-slate-950
Card bg:     bg-slate-900/60, bg-white/5, bg-white/[0.02]
Border:      border-white/10 (ASLA solid renk)
Accent:      cyan-500 (buttons, links, active states)
Bullish:     emerald-400 / emerald-500
Bearish:     rose-400 / red-400
Warning:     amber-400 / amber-500
Muted text:  text-slate-400, text-slate-500
Heading:     text-white
Corners:     rounded-xl veya rounded-2xl
Gradient:    bg-gradient-to-r from-cyan-500 to-blue-600
Ghost btn:   border border-white/10 bg-white/5 text-slate-200
Tab bar:     bg-white/[0.02] rounded-xl p-1 border border-white/5
             active = bg-cyan-500/20 text-cyan-300
```

---

## Page Scaffold

Every page follows this pattern:

### 1. page.tsx (Server Component)
```tsx
import type { Metadata } from "next";
import FeatureClient from "./FeatureClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Feature Name | U2Algo",
  description: "...",
  alternates: { canonical: "/feature-name" },
};

export default function FeaturePage() {
  return <FeatureClient />;
}
```

### 2. FeatureClient.tsx (Client Component)
```tsx
"use client";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export default function FeatureClient() {
  return (
    <div className="flex flex-col min-h-screen bg-black">
      <Navbar />
      <main className="flex-grow">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {/* Content */}
        </div>
      </main>
      <Footer />
    </div>
  );
}
```

---

## Auth & Plan Gating

```tsx
import { useUser } from "@/hooks/useUser";
const { user, isLoggedIn, isPro, planCode } = useUser();
// planCode: "free" | "pro" | "premium"

// Plan limits:
// free:    3 strategy/day, 3 backtest/day, 3 arena bets/day
// pro:     50 strategy/day, 50 backtest/day, 20 arena bets/day, paper trade
// premium: unlimited + live trade bot

// Gated features → UpgradeModal
import { UpgradeModal } from "@/components/UpgradeModal";
```

---

## API Route Proxy Pattern

Frontend NEVER calls backend directly. All through `/api/` proxy:
```tsx
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";
```

---

## Key Systems (v2.0.0)

| System | Hook/Lib | Usage |
|--------|----------|-------|
| Auth | `useUser()` | `user, isLoggedIn, isPro, planCode` |
| Live prices | `useBinanceStream(symbols)` | `tickers[sym].price, changePercent` |
| i18n | `useI18n()` | `t("key"), locale, setLocale` — 6 dil |
| XP | `addXP(), getXP(), getLevelInfo()` | Game engine |
| u2coin | `lib/u2coin.ts` | Virtual economy, XP conversion |
| SignalR | `useSignalR()` | Real-time bot updates |
| Notifications | notification_service.py | Telegram + Discord + Email dispatch |
| Rate limit | rate_limit.py + middleware | Redis counter + X-RateLimit-Remaining |
| Sandbox | sandbox_runner.py | RestrictedPython, 60s timeout |
| Code validator | code_validator.py | AST + 20 forbidden patterns |

---

## DB Tables (v2.0.0)

| Table | Purpose | Migration |
|-------|---------|-----------|
| users | Auth + plan | Pre-existing |
| strategies | User-created AI strategies | Pre-existing |
| backtest_results | Backtest metrics + equity curve | Pre-existing |
| u2coin_balances | Virtual currency balances | Pre-existing |
| u2coin_transactions | Earn/spend log | Pre-existing |
| predictions | Arena prediction questions | Pre-existing |
| prediction_bets | User bets on predictions | Pre-existing |
| academy_progress | Lesson completion tracking | Pre-existing |
| arena_leaderboard | Weekly/monthly rankings | Pre-existing |
| notification_preferences | Per-user alert settings | Migration 048 |
| exchange_connections | Encrypted API keys | Migration 049 |
| trading_bots | Active bot configs | Migration 049 |
| bot_trades | Trade execution history | Migration 049 |
| ohlcv | Market data cache | Pre-existing |
| usage_logs | Rate limit tracking | Pre-existing |

---

## Dokunulmamasi Gereken Dosyalar

Bu dosyalar stabil. Degistirmeden once kullaniciya SOR:
- `frontend/components/Navbar.tsx` (u2coin badge eklendi, dikkatli ol)
- `frontend/components/Footer.tsx`
- `frontend/hooks/useUser.ts`
- `frontend/hooks/useBinanceStream.ts`
- `frontend/lib/auth.ts`
- `frontend/lib/game-engine.ts`

---

## Checklist Before Delivering

- [ ] Page has `<Navbar />` and `<Footer />`
- [ ] Background is `bg-black` or `bg-slate-950`
- [ ] Borders use `border-white/10`
- [ ] `page.tsx` exports Metadata with title and description
- [ ] API routes handle errors with try/catch + `{ error: string }`
- [ ] Gated features check planCode and show UpgradeModal
- [ ] Loading states use SkeletonPulse
- [ ] i18n: new strings added to all 6 locale files
- [ ] Responsive: mobile-first with `sm:` breakpoints
- [ ] No hardcoded backend URLs — use env vars with Railway fallback
- [ ] Disclaimers present where required (arena, strategies, bot)
