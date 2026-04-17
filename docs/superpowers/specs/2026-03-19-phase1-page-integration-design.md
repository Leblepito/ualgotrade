# Phase 1: Cross-Page Integration — Analysis ↔ Bot ↔ Swarm ↔ Signals

**Date:** 2026-03-19
**Status:** Approved (Rev 2 — C1/C2/C3 resolved)
**Author:** Claude + User consensus
**Phase:** 1 of 5

---

## Problem

Each page (/analysis, /bot, /swarm, /signals) operates in isolation. Symbol selection doesn't sync across pages. Clicking a signal doesn't navigate to the chart. The swarm page is a shell with no agent control. There's no unified state layer for bot status, positions, or signals.

## Solution

1. **Shared Trading Context** — React Context providing symbol, timeframe, bot status, positions, signals across all trading pages
2. **Cross-page navigation** — Signal click → analysis chart, position click → analysis overlay, bot action → swarm feed
3. **Swarm Dashboard rebuild** — Real agent control panel with activity feed, command interface
4. **Timeframe sync** — Visual indicator when scan TF ≠ chart TF, one-click sync

---

## 1. SharedTradingContext (Global State)

### Problem
Currently each page has its own `useState` for symbol, timeframe, bot status. Data is fetched redundantly (bot status polled on /analysis AND /bot separately).

### Solution
Single React Context that all trading pages consume:

```typescript
// frontend/contexts/TradingContext.tsx

interface TradingState {
  // Symbol & timeframe
  selectedSymbol: string;
  selectedTimeframe: string;
  setSelectedSymbol: (s: string) => void;
  setSelectedTimeframe: (tf: string) => void;

  // Bot status (polled once, shared everywhere)
  botStatus: BotStatus | null;
  activePositions: WalletPosition[];

  // Sealed orders (per symbol)
  sealedOrders: SealedOrderData[] | null;

  // Signals (from WebSocket + REST fallback)
  signals: TradingSignal[];

  // Navigation helpers
  navigateToChart: (symbol: string, timeframe?: string) => void;
}

// C3 FIX: Use bot-types.ts BotStatus as canonical type.
// All pages must remove their local BotStatus redeclarations and import from bot-types.ts.
```

### Data fetching
- Bot status: single 15s poll shared across all pages
- Sealed orders: fetched when selectedSymbol changes
- Signals: WebSocket primary (existing useSwarmContext), REST fallback
- No duplicate fetches — context owns all polling

### Integration (C2 FIX)
Do NOT use a `(trading)` route group (requires file-system migration, risky for production).
Instead, add TradingProvider to the existing root layout alongside SwarmProvider:
```
/app/layout.tsx → <SwarmProvider> → <TradingProvider>
  /analysis, /bot, /signals, /swarm, /indicators, /backtest, /performance
```
This is a single-line change in layout.tsx — no file moves required.

---

## 2. Cross-Page Navigation

### Signal → Chart (W3 FIX: merged navigateToSignal into navigateToChart)
When user clicks a signal in /signals or /analysis:
```
signal.click → TradingContext.navigateToChart(signal.symbol, signal.timeframe)
             → router.push("/analysis?tab=chart&symbol=X&tf=Y")
```

The analysis chart auto-loads the signal's symbol with sealed order overlay. No separate signal detail page — chart IS the detail view.

### Position → Chart
Already implemented (position click → symbol change → overlay). Enhance with:
- From /bot positions tab → navigate to /analysis?tab=chart&symbol=BTCUSDT
- Deep link support via URL params

### Bot Event → Swarm Feed
When bot places an order or fills a trade:
- Event published via existing message bus
- Swarm activity feed shows real-time entry

### URL Param Sync
All trading pages read/write URL params:
```
/analysis?symbol=BTCUSDT&tf=1h&tab=chart
/bot?symbol=BTCUSDT
/signals?symbol=BTCUSDT&status=approved
```

On mount, pages read URL params → set context. On context change → update URL.

---

## 3. Timeframe Sync Indicator

### Problem
User scans on 1h but views chart on 4h without knowing they're mismatched.

### Solution
When scan timeframe ≠ chart timeframe, show a yellow warning bar:

```
⚠️ Scan: 1h | Chart: 4h — Results may not match chart view [Sync to 1h]
```

"Sync" button sets chart TF to match scan TF.

Stored in TradingContext:
```typescript
scanTimeframe: string;   // TF used for last scan
chartTimeframe: string;  // TF displayed on chart
isTimeframeSynced: boolean; // computed: scan === chart
```

---

## 4. Swarm Dashboard Rebuild

### Current State
- Admin-only shell with basic stats
- Mock activity feed
- No agent control

### New Design

**4a. Real-Time Activity Feed**
Replace mock entries with real events from message bus:
- Signal approved/rejected (with agent votes)
- Order placed/filled/cancelled
- Reconciliation fixes
- Kill switch events
- Agent errors

Source (C1 FIX): Route through existing WebSocket message bus (SwarmWebSocketContext), NOT a new SSE proxy. The existing WS connection already streams agent events. Add event types to the WS handler:
- `signal.approved`, `signal.rejected` → signal events
- `order.placed`, `order.filled` → trade events
- `reconciliation.fix_applied` → reconciliation events
- `order.sealed` → seal events

No new SSE endpoint needed — WS is already live and multi-consumer safe.

**4b. Agent Status Cards**
Show each agent's current state:
```
┌─ AlphaScout ──────────────────────┐
│ Status: Active  │  Last: 12s ago  │
│ Signals: 47     │  Accuracy: 68%  │
│ Current: Analyzing BTCUSDT...     │
└───────────────────────────────────┘
```

Source: `/api/swarm?action=status` (already returns agent data)

**4c. Consensus Viewer**
When a signal is generated, show the 3-agent voting breakdown:
- TechnicalAnalyst: APPROVE (82%)
- AlphaScout: APPROVE (71%)
- RiskSentinel: APPROVE (65%)
- Weighted consensus: 74% → APPROVED

Source: `/api/swarm?action=consensus&signal_id=X` (new, proxies to existing orchestrator endpoint)

**4d. Kill Switch Control**
Move from /bot admin section to /swarm:
- Current status (active/inactive)
- Activate/deactivate buttons (admin-only)
- Kill switch history log

---

## 5. Analysis Page Enhancements

### Signal Feed Integration
In the Signals tab, clicking a signal:
1. Sets symbol to signal's symbol
2. Switches to Chart tab
3. Shows signal's entry/TP/SL as temporary overlay (different color from sealed orders)

### Position Summary Bar
Show mini portfolio summary at top of page:
```
Portfolio: $12,450 | Open: 3 positions | Daily P&L: +$180 (+1.4%) | Bot: Running ✅
```

Source: TradingContext.botStatus (no extra fetch)

---

## 6. Bot Page Enhancements

### Pre-flight Order Validation
Before manual order submission, validate:
- Sufficient available balance
- Symbol exists in tradeable list
- Leverage within configured limits
- Show confirmation modal with risk calculation

### Position → Analysis Link
Each position card gets a "View Chart" button:
```typescript
<Button onClick={() => navigateToChart(pos.symbol)}>📊 Chart</Button>
```

---

## 7. File Changes

### New Files
- `frontend/contexts/TradingContext.tsx` — Shared state provider
- `frontend/app/(trading)/layout.tsx` — Layout wrapper with provider
- `frontend/components/swarm/ActivityFeed.tsx` — Real-time event feed
- `frontend/components/swarm/AgentStatusCard.tsx` — Agent status display
- `frontend/components/swarm/ConsensusViewer.tsx` — Vote breakdown
- `frontend/components/PortfolioSummaryBar.tsx` — Mini portfolio bar
- `frontend/components/TimeframeSyncBanner.tsx` — TF mismatch warning

### Modified Files
- `frontend/app/analysis/page.tsx` — Use TradingContext, remove local state duplication
- `frontend/app/bot/page.tsx` — Use TradingContext, add pre-flight validation, chart link
- `frontend/app/swarm/page.tsx` — Complete rebuild with new components
- `frontend/app/signals/page.tsx` — Use TradingContext, add signal click navigation
- `frontend/app/api/bot/route.ts` — Add consensus proxy action
- `frontend/app/api/swarm/route.ts` — Add events SSE proxy

### Protected
- `backend/**` — untouched
- `ai-engine/**` — untouched (existing endpoints sufficient)

---

## 8. Edge Cases

- **No bot running**: Portfolio bar shows "Bot: Stopped ⏹️", positions empty
- **WebSocket disconnect**: Signals fall back to REST polling, status badge shows "Reconnecting"
- **Admin vs user**: Swarm page kill switch only for admins, other sections visible to all authenticated users (or plan-gated)
- **Mobile**: Portfolio bar collapses to single line, swarm cards stack vertically
- **URL deep link with invalid symbol**: Falls back to BTCUSDT default
- **useSearchParams**: Wrapped in Suspense boundary per Next.js 16 requirement (S2)

---

## 9. Review Issues Resolution Log

| ID | Fix |
|----|-----|
| C1 | Drop SSE proxy; route activity feed through existing WebSocket message bus |
| C2 | No route group; add TradingProvider to root layout.tsx alongside SwarmProvider |
| C3 | Use bot-types.ts BotStatus as canonical; pages remove local redeclarations |
| W1 | Add plan-gate check to consensus proxy (premium-only data) |
| W3 | Remove navigateToSignal; merge into navigateToChart |
| S1 | Confirmed: React Context is sufficient, no zustand needed |
| S2 | Note: useSearchParams requires Suspense boundary in client components |
