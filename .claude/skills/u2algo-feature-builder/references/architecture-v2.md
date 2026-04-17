# U2Algo Architecture Reference v2.0.0

Complete patterns and scaffolds for building features. Read the relevant section
before generating code.

## Table of Contents

1. [Strategy Builder Pattern](#strategy-builder-pattern)
2. [Backtest Integration](#backtest-integration)
3. [Bot Deploy Wizard](#bot-deploy-wizard)
4. [Education Academy Lesson](#education-academy-lesson)
5. [Prediction Arena](#prediction-arena)
6. [u2coin Transactions](#u2coin-transactions)
7. [Notification Dispatch](#notification-dispatch)
8. [Signal Engine Integration](#signal-engine-integration)
9. [Exchange Adapter](#exchange-adapter)
10. [Security Patterns](#security-patterns)
11. [Full Page with Tabs](#full-page-with-tabs)
12. [Dashboard with Stats Grid](#dashboard-with-stats-grid)
13. [API Route with Multiple Actions](#api-route-with-multiple-actions)
14. [Real-time Component with Binance](#real-time-component-with-binance)
15. [Plan-gated Feature](#plan-gated-feature)
16. [Education Game Template](#education-game-template)
17. [Common Pitfalls](#common-pitfalls)

---

## Strategy Builder Pattern

Used in: `/strategies/new`

### Frontend: Chat UI + Templates

```tsx
"use client";

import { useState } from "react";

const TEMPLATES = [
  {
    name: "RSI Mean Reversion",
    difficulty: "Basit",
    prompt: "RSI 30 altina dusunce al, 70 ustune cikinca sat. 4h timeframe, BTCUSDT.",
  },
  {
    name: "EMA Cross",
    difficulty: "Orta",
    prompt: "EMA 21 ve EMA 55 cross oldugunda al/sat. Stop-loss ATR 1.5x.",
  },
  {
    name: "Bollinger Band Squeeze",
    difficulty: "Ileri",
    prompt: "BB sikisma sonrasi breakout'ta al. Volume 10 bar ortalamasinin 2 kati.",
  },
  {
    name: "SMC Order Block",
    difficulty: "Profesyonel",
    prompt: "Order block tespit + FVG olusumunda al. Liquidity sweep sonrasi.",
  },
];

// Template secildiginde prompt input'a doldur
// Kullanici duzenleyebilir
// "Send" -> POST /api/strategies?action=generate
// Cevap: { python_code, js_code, parameters, description }
```

### API: Strategy Generation

```tsx
// app/api/strategies/route.ts
// action=generate -> ai-engine /strategies/generate
// action=list -> ai-engine /strategies/list
// action=detail -> ai-engine /strategies/{id}

// Rate limiting: X-RateLimit-Remaining header oku
// Frontend'de RateLimitBadge component'i ile goster
```

### Backend: LLM Strategy Service

```python
# ai-engine/services/llm_strategy.py
# System prompt -> kullanici prompt -> Claude API -> JSON response
# Response: python_code, js_indicator_code, parameters (with min/max/default), risk_notes
# Her uretilen kod code_validator.py'den gecmeli
# Conversation history DB'de saklanir (iterate icin)
```

---

## Backtest Integration

Used in: `/backtest`

### Frontend

```tsx
// Backtest form: symbol, timeframe, start_date, end_date, parameters
// Plan-gating: Free -> 3/day, Pro -> 50/day, Premium -> 200/day
// Submit -> POST /api/backtest?action=run -> task_id doner
// Polling: GET /api/backtest?action=status&task_id=xxx
// Sonuc: equity curve (Recharts AreaChart), metrics (StatCard grid), trade log (table)
```

### Backend

```python
# ai-engine/routers/backtest.py
# POST /backtest/run -> Celery task baslat -> task_id dondur
# GET /backtest/status/{task_id} -> pending/running/completed/failed
# GET /backtest/result/{id} -> equity_curve, trade_log, metrics

# Execution: sandbox_runner.py ile RestrictedPython
# OHLCV data: Binance REST -> TimescaleDB cache
# Slippage: +/-0.05%, Commission: 0.1%
```

---

## Bot Deploy Wizard

Used in: `/strategies/[id]/deploy`

### Multi-step Flow

```
Step 1: Plan Gate -> planCode !== "premium" ? UpgradeModal : continue
Step 2: Exchange Connect -> API key input, test, withdraw check
        OR Paper Trade shortcut (no API key needed)
Step 3: Risk Settings -> sliders for position size, SL%, TP%, daily loss, max positions
Step 4: Bot Dashboard -> status, P&L, positions, activity log, emergency stop
```

### Key Components

```tsx
// ExchangeConnect.tsx -- API key input (type="password"), test button, withdraw reject
// RiskSettings.tsx -- slider'lar, 7 gun paper trade zorunlulugu uyarisi
// BotDashboardPanel.tsx -- status badge, stat cards, P&L chart, SignalR live updates
// EmergencyStop.tsx -- kirmizi buton + onay modal + pozisyon kapatma
// ActivityLog.tsx -- trade history table, color-coded, paginated
```

### Backend Endpoints

```python
# ai-engine/routers/bot_deploy.py -- 8 endpoints:
# POST /exchange/connect -- key dogrula + encrypt + kaydet
# POST /bots/start -- premium check + paper trade zorunlulugu + signal engine register
# POST /bots/{id}/stop -- unregister + pozisyonlari kapat
# POST /bots/{id}/pause -- sinyal almayi duraklat
# GET /bots -- kullanicinin bot'lari
# GET /bots/{id} -- tekil bot detay
# GET /bots/{id}/trades -- trade gecmisi
# DELETE /bots/{id} -- bot sil
```

---

## Education Academy Lesson

Used in: `/education/academy/*`

### Lesson Page Scaffold

```tsx
"use client";

import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import { addXP } from "@/lib/game-engine";

export default function LessonPage() {
  const { t } = useI18n();
  const [quizAnswers, setQuizAnswers] = useState({});
  const [completed, setCompleted] = useState(false);

  const handleComplete = () => {
    addXP(150);
    setCompleted(true);
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 py-8">
        <Link href="/education/academy" className="text-sm text-slate-400 hover:text-white">
          Back to Academy
        </Link>
        <h1 className="text-3xl font-bold mt-4">{t("lesson_title")}</h1>
        {/* Key Concepts */}
        {/* Interactive Element */}
        {/* KaTeX Formula */}
        {/* Quiz */}
        <button onClick={handleComplete}
          className="mt-8 w-full py-4 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-xl font-bold">
          Complete Lesson (+150 XP)
        </button>
      </div>
    </div>
  );
}
```

---

## Prediction Arena

Used in: `/education/arena`

### Backend: Betting Flow

```python
# POST /predictions/{id}/bet
# 1. Atomic transaction: SELECT FOR UPDATE balance
# 2. Plan limit check (free:3, pro:20, premium:unlimited)
# 3. Deduct u2coin
# 4. Log transaction
# 5. Update pool (pool_yes or pool_no)
# 6. Create prediction_bet record

# Auto-resolve: APScheduler every 60s
# 1. Get expired predictions
# 2. Fetch Binance price
# 3. Determine result
# 4. Pay winners (pool minus 5% commission)
# 5. Notify via notification_service
```

---

## u2coin Transactions

### Atomic Pattern

```python
# ALWAYS use database transaction for u2coin operations:
async with db.transaction():
    balance = await db.get_balance_for_update(user_id)  # SELECT FOR UPDATE
    if balance < amount:
        raise InsufficientBalance()
    new_balance = balance - amount
    await db.update_balance(user_id, new_balance)
    await db.log_transaction(user_id, -amount, source, reference_id, new_balance)
```

---

## Notification Dispatch

```python
# ai-engine/services/notification_service.py
# dispatch(user_id, event_type, data)
# Event types: trade_executed, prediction_resolved, bot_started, bot_stopped,
# daily_summary, strategy_generated, emergency_stop
```

---

## Security Patterns

### Code Validation (ALWAYS before execution)

```python
# code_validator.py: 20+ forbidden patterns (import os, eval, exec, subprocess, etc.)
# AST import whitelist (pandas, numpy, ta, talib, math, datetime, json, typing)
# Max 50,000 chars, while True detection
```

### API Key Encryption

```python
# encryption.py: Fernet (AES-256)
# ENCRYPTION_KEY from Railway env var
# DB stores ONLY encrypted values
# Frontend shows masked: sk-****...****3f2a
```

---

## Common Pitfalls

1. **Hardcoded backend URLs** -- Always use `/api/` proxy routes
2. **Missing `"use client"`** -- Any component with hooks/state/events needs it
3. **Solid color borders** -- Use `border-white/10` not `border-gray-700`
4. **u2coin without transaction** -- ALWAYS atomic (SELECT FOR UPDATE)
5. **Running LLM code without validation** -- ALWAYS code_validator + sandbox
6. **Storing API keys unencrypted** -- ALWAYS Fernet AES-256
7. **Missing i18n keys** -- New strings must be added to ALL 6 locale files
8. **Missing disclaimers** -- Arena, strategies, bot pages need legal text
9. **KaTeX in wrong pages** -- Only import in academy pages (bundle size)
