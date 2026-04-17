# Multi-Bot Dashboard Design

**Date**: 2026-03-15
**Status**: Approved
**Scope**: Transform single-bot /bot page into multi-bot dashboard with admin controls and testnet trading

## Overview

Transform the monolithic single-bot `/bot` page into a multi-bot dashboard where all users can view bot performance, and admins can start/stop bots and adjust settings. Both bots trade on Binance testnet with real market data.

## 1. Frontend `/bot` Page Structure

**Current**: Single `BotDashboard.tsx` (1614 lines) for EW-SMC only.

**New structure**:

```
/bot page (BotPageClient.tsx → AdminGuard wraps controls only, not viewing)
├── BotGrid — all bots as cards at top
│   ├── BotCard: EW-SMC Trader [status badge] [admin: toggle switch]
│   └── BotCard: Hedge Bot [status badge] [admin: toggle switch]
├── BotDetail — selected bot's details below
│   ├── Overview tab (PnL, equity curve, key metrics)
│   ├── Positions tab (open positions with live prices)
│   ├── Trades tab (closed trade history)
│   ├── Signals tab (active signals)
│   └── Settings tab (admin only — risk params, symbols, timeframe)
```

### Access Control
- **All users**: View bot cards, performance, positions, trades, signals
- **Admin only**: Start/stop toggle, settings tab, config changes
- Admin detection via `useUser().isAdmin` (JWT role claim)

### New Components

**`BotCard.tsx`** — Compact card showing:
- Bot name, description, market type
- Status badge (running/stopped/error)
- Key metrics: total PnL, win rate, open positions count
- Admin: toggle switch for start/stop

**`BotGrid.tsx`** — Grid layout rendering BotCard for each registered bot

**`BotDetail.tsx`** — Refactored from existing BotDashboard.tsx:
- Receives `botId` prop instead of hardcoded endpoints
- All API calls parameterized by `botId`
- Tabs: Overview, Positions, Trades, Signals, Settings
- Settings tab only visible to admin

### Bot Registry (frontend constant)
```typescript
const BOTS = [
  {
    id: "ew-smc",
    name: "EW-SMC Trader",
    description: "Elliott Wave + Smart Money Concepts strategy",
    market: "USDT-M Futures",
    icon: "📊",
  },
  {
    id: "hedge",
    name: "Hedge Bot",
    description: "Funding rate arbitrage — spot long + perp short",
    market: "Spot + USDT-M Futures",
    icon: "🛡️",
  },
];
```

## 2. Bot Config Model

Standard config structure shared by all bots:

```typescript
interface BotStatus {
  id: string;
  name: string;
  status: "running" | "stopped" | "error";
  mode: "paper" | "testnet" | "live";
  maxPortfolioUsdt: number;
  symbols: string[];
  timeframe: string;
  uptime: number | null;
  lastScanAt: string | null;
  riskParams: {
    maxRiskPerTradePct: number;
    maxDailyLossPct: number;
    maxOpenPositions: number;
    stopLossPct: number;
    takeProfitPct: number;
  };
  performance: {
    totalPnl: number;
    totalPnlPct: number;
    winRate: number;
    totalTrades: number;
    openPositions: number;
    sharpeRatio: number | null;
    maxDrawdown: number | null;
  };
}
```

## 3. Frontend API Route Updates

**File**: `frontend/app/api/bot/route.ts`

Current route proxies all requests to a single AI Engine. Update to support multi-bot routing:

```
GET  /api/bot?action=list                    → aggregate status from all bot services
GET  /api/bot?action=status&botId=ew-smc     → ew-smc-trader:8080/api/v1/bot/status
GET  /api/bot?action=status&botId=hedge      → hedge-bot:8081/health (+ status)
POST /api/bot?action=start&botId=ew-smc      → ew-smc-trader:8080/api/v1/bot/start
POST /api/bot?action=stop&botId=ew-smc       → ew-smc-trader:8080/api/v1/bot/stop
GET  /api/bot?action=trades&botId=ew-smc     → ew-smc-trader:8080/api/v1/trades/history
GET  /api/bot?action=positions&botId=ew-smc  → ew-smc-trader:8080/api/v1/trades
PATCH /api/bot?action=config&botId=ew-smc    → ew-smc-trader:8080/api/v1/bot/config/risk
```

**Bot service URL resolution**:
```typescript
const BOT_SERVICES: Record<string, string> = {
  "ew-smc": process.env.EW_SMC_BOT_URL || "http://ew-smc-trader.railway.internal:8080",
  "hedge": process.env.HEDGE_BOT_URL || "http://hedge-bot.railway.internal:8081",
};
```

The `list` action fetches status from all bot services in parallel with 5s timeout per service. If a service is down, it returns `status: "error"` for that bot.

## 4. Testnet Configuration

Both bots share the same Binance testnet account but enforce their own portfolio limits:

| Bot | Market | Max Portfolio | Symbols |
|-----|--------|--------------|---------|
| EW-SMC Trader | USDT-M Futures | 5,000 USDT | BTC/USDT, ETH/USDT |
| Hedge Bot | Spot + USDT-M Futures | 5,000 USDT | BTC/USDT, ETH/USDT |

**Environment variables** (shared):
```
BINANCE_TRADE_API_KEY=<testnet key>
BINANCE_TRADE_API_SECRET=<testnet secret>
BINANCE_TESTNET=true
```

**Per-bot config** (in their respective config files):
- EW-SMC: `config/config.yaml` → `trading.mode: testnet`, `account.initial_balance: 5000`
- Hedge: equivalent config → `max_portfolio_usdt: 5000`

Real market data flows from `data-api.binance.vision` (Binance CDN, no geo-block).
Testnet orders execute on `testnet.binancefuture.com`.

## 5. BotDashboard.tsx Refactor

The existing 1614-line `BotDashboard.tsx` is split into:

| New File | Responsibility | Lines (approx) |
|----------|---------------|-----------------|
| `BotGrid.tsx` | Bot cards grid, toggle controls | ~150 |
| `BotCard.tsx` | Single bot card with status/metrics | ~100 |
| `BotDetail.tsx` | Tabbed detail view (refactored from BotDashboard) | ~800 |
| `BotOverviewTab.tsx` | PnL, equity curve, performance metrics | ~200 |
| `BotPositionsTab.tsx` | Open positions with live prices | ~150 |
| `BotTradesTab.tsx` | Closed trade history table | ~150 |
| `BotSettingsTab.tsx` | Admin-only risk/config panel | ~200 |

`BotPageClient.tsx` becomes the orchestrator:
```tsx
export default function BotPageClient() {
  const [selectedBot, setSelectedBot] = useState("ew-smc");
  const { isAdmin } = useUser();

  return (
    <>
      <Navbar />
      <BotGrid
        selectedBot={selectedBot}
        onSelect={setSelectedBot}
        isAdmin={isAdmin}
      />
      <BotDetail botId={selectedBot} isAdmin={isAdmin} />
    </>
  );
}
```

No AdminGuard on the entire page — all users can view. Admin controls are conditionally rendered within components.

## 6. Summary of Changes

| # | Change | New Files | Modified Files |
|---|--------|-----------|----------------|
| 1 | BotCard + BotGrid components | `BotCard.tsx`, `BotGrid.tsx` | — |
| 2 | BotDetail (refactored dashboard) | `BotDetail.tsx`, `BotOverviewTab.tsx`, `BotPositionsTab.tsx`, `BotTradesTab.tsx`, `BotSettingsTab.tsx` | — |
| 3 | BotPageClient orchestrator | — | `BotPageClient.tsx` |
| 4 | Multi-bot API route | — | `frontend/app/api/bot/route.ts` |
| 5 | Bot page entry point | — | `frontend/app/bot/page.tsx` |
| 6 | EW-SMC config update | — | `bots/ew-smc-trader/config/config.yaml` |

**Total**: 7 new files, 4 modified files

## 7. Testing Strategy

- BotCard renders correctly with running/stopped/error states
- BotGrid shows all registered bots
- Admin toggle only visible when `isAdmin=true`
- API route correctly routes to different bot services by `botId`
- API route returns `status: "error"` when bot service is unreachable
- Settings tab hidden for non-admin users
- Bot detail tabs switch correctly
- Live price updates in positions tab
