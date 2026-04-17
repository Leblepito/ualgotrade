# Copy-Trade System Design

**Date:** 2026-04-10
**Status:** Draft
**Author:** Claude Opus 4.6 + Utku

---

## 1. Overview

Copy-Trade allows u2Algo users to follow top-performing traders and automatically replicate their positions. It's a social trading layer on top of the existing bot infrastructure.

**User flow:** Browse leaderboard → View trader profile → Subscribe with risk settings → Auto-copy trades → Monitor PnL

**Plan gating:**
- Free: View leaderboard (read-only)
- Pro: Subscribe to 1 leader, manual risk controls
- Premium: Subscribe to 3 leaders, advanced risk controls, priority execution

---

## 2. Architecture

```
Frontend (/copy-trade page)
    │
    ▼ /api/copy-trade proxy
Backend (CopyTradeController)
    │
    ├── LeaderService → aggregates trader stats from trade history
    ├── SubscriptionService → manages follow/unfollow + risk params
    └── CopyExecutionService → listens to leader trades → places mirror orders
         │
         ▼ AI Engine (order gateway)
    Exchange (Binance)
```

**Key principle:** Copy-Trade piggybacks on the existing order gateway and risk manager. No new exchange integration needed.

---

## 3. Data Model

### `copy_trade_leaders` table
```sql
CREATE TABLE copy_trade_leaders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    display_name VARCHAR(50) NOT NULL,
    bio TEXT,
    is_public BOOLEAN DEFAULT false,
    min_follower_plan VARCHAR(20) DEFAULT 'pro',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);
```

### `copy_trade_stats` table (materialized, updated hourly)
```sql
CREATE TABLE copy_trade_stats (
    leader_id UUID PRIMARY KEY REFERENCES copy_trade_leaders(id),
    total_pnl_usdt DECIMAL(18,4) DEFAULT 0,
    win_rate DECIMAL(5,4) DEFAULT 0,
    total_trades INT DEFAULT 0,
    avg_risk_reward DECIMAL(5,2) DEFAULT 0,
    max_drawdown_pct DECIMAL(5,2) DEFAULT 0,
    sharpe_ratio DECIMAL(5,2) DEFAULT 0,
    avg_hold_time_hours DECIMAL(8,2) DEFAULT 0,
    follower_count INT DEFAULT 0,
    last_trade_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT now()
);
```

### `copy_trade_subscriptions` table
```sql
CREATE TABLE copy_trade_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    follower_id UUID NOT NULL REFERENCES users(id),
    leader_id UUID NOT NULL REFERENCES copy_trade_leaders(id),
    risk_multiplier DECIMAL(3,2) DEFAULT 1.00 CHECK (risk_multiplier BETWEEN 0.1 AND 3.0),
    max_position_usdt DECIMAL(18,4),
    max_drawdown_pct DECIMAL(5,2) DEFAULT 15.0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    paused_at TIMESTAMPTZ,
    UNIQUE(follower_id, leader_id)
);
```

### `copy_trade_mirrors` table (every copied trade)
```sql
CREATE TABLE copy_trade_mirrors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id UUID NOT NULL REFERENCES copy_trade_subscriptions(id),
    leader_order_id VARCHAR(100) NOT NULL,
    follower_order_id VARCHAR(100),
    symbol VARCHAR(20) NOT NULL,
    side VARCHAR(10) NOT NULL,
    entry_price DECIMAL(18,8),
    quantity DECIMAL(18,8),
    status VARCHAR(20) DEFAULT 'pending',
    pnl_usdt DECIMAL(18,4),
    created_at TIMESTAMPTZ DEFAULT now(),
    closed_at TIMESTAMPTZ
);
```

---

## 4. Backend API (CopyTradeController)

| Method | Endpoint | Auth | Plan | Description |
|--------|----------|------|------|-------------|
| GET | `/api/copy-trade/leaders` | Optional | Any | Leaderboard (paginated, sortable) |
| GET | `/api/copy-trade/leaders/{id}` | Optional | Any | Leader profile + stats |
| GET | `/api/copy-trade/leaders/{id}/trades` | Required | Pro+ | Leader's recent trades |
| POST | `/api/copy-trade/subscribe` | Required | Pro+ | Subscribe to leader |
| POST | `/api/copy-trade/unsubscribe` | Required | Pro+ | Unsubscribe |
| PATCH | `/api/copy-trade/subscriptions/{id}` | Required | Pro+ | Update risk settings |
| GET | `/api/copy-trade/my-subscriptions` | Required | Pro+ | My active subscriptions |
| GET | `/api/copy-trade/my-mirrors` | Required | Pro+ | My copied trades |
| POST | `/api/copy-trade/become-leader` | Required | Premium | Register as leader |

---

## 5. Frontend Pages

### 5.1 `/copy-trade` — Main Page (CopyTradeClient.tsx)

**Tabs:**
- **Leaderboard** — Top traders sorted by PnL/win-rate/Sharpe
- **My Subscriptions** — Active follows with live PnL
- **My Copied Trades** — Mirror trade history

**Leaderboard card layout:**
```
┌─────────────────────────────────────────────┐
│ 🥇 CryptoWolf              +2,847 USDT     │
│    Win: 68% · R:R: 2.3x · DD: -8.2%       │
│    142 trades · 23 followers                 │
│    ━━━━━━━━━━━━━━━━━━━ PnL chart (sparkline)│
│    [Follow]                     Pro required │
└─────────────────────────────────────────────┘
```

### 5.2 Subscribe Dialog
- Risk multiplier slider (0.1x — 3.0x)
- Max position size (USDT)
- Max drawdown auto-pause (%)
- Plan gate: UpgradeModal if not Pro+

### 5.3 Subscription Dashboard Card
```
┌─────────────────────────────────────────────┐
│ Following: CryptoWolf          ● ACTIVE     │
│ Risk: 0.5x · Max: $500 · DD limit: 15%     │
│ Copied: 12 trades · PnL: +$142.30          │
│ [Pause] [Settings] [Unfollow]               │
└─────────────────────────────────────────────┘
```

---

## 6. Copy Execution Flow

```
1. Leader places trade (via bot or manual)
2. Backend detects new position (trade_execution event)
3. CopyExecutionService queries active subscriptions for this leader
4. For each follower:
   a. Check plan validity (Pro+)
   b. Check subscription active + not paused
   c. Calculate position size: leader_size × risk_multiplier, capped at max_position
   d. Check drawdown limit not breached
   e. Place order via existing order_gateway
   f. Record in copy_trade_mirrors
5. When leader closes position → mirror close for all followers
```

**Safety rules:**
- Copy execution uses same risk_manager as regular bots (max 2% per trade)
- Follower's kill switch applies independently
- If follower has insufficient balance → skip, log warning
- Duplicate order prevention via leader_order_id unique constraint
- Leader cannot see follower identities (privacy)

---

## 7. Risk Controls

| Control | Default | Range | Description |
|---------|---------|-------|-------------|
| Risk multiplier | 1.0x | 0.1–3.0x | Scales leader's position size |
| Max position | $1000 | $10–$50,000 | Cap per trade in USDT |
| Max drawdown | 15% | 5%–50% | Auto-pause subscription if breached |
| Cooldown after loss | 0 min | 0–60 min | Delay after losing trade |

---

## 8. Frontend-Only Scope (Phase 1)

Since backend CopyTradeController doesn't exist yet, Phase 1 is frontend-only with mock data:

1. `/copy-trade` page with leaderboard UI (mock leaders)
2. Leader cards with stats, sparkline PnL chart
3. Subscribe dialog with risk controls (non-functional until backend)
4. My subscriptions tab (empty state)
5. Plan gating (UpgradeModal for free users)
6. Loading skeleton + error fallback
7. i18n keys for all text (6 languages)

**This allows:** Full UI review, design iteration, and immediate deploy. Backend can be wired up later without frontend changes.

---

## 9. Tech Decisions

- **No WebSocket for copy execution** — HTTP polling is sufficient for v1. Leader trades happen at most every few minutes, not milliseconds.
- **Stats materialized view** — Updated hourly via cron, not computed on every request.
- **Sparkline** — Lightweight SVG inline, no heavy chart library.
- **Mock data** — `lib/mock/copy-trade.ts` with 8-10 fake leaders for development.

---

## 10. Out of Scope (Future)

- Paid subscriptions (leader charges followers)
- Social features (comments, likes, chat)
- Leader verification/KYC
- Copy-trade for spot (only futures for now)
- Backtested leader performance simulation
