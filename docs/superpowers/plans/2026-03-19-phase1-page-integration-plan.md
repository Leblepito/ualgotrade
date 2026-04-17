# Phase 1: Cross-Page Integration — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify /analysis, /bot, /swarm, /signals pages with shared state, cross-page navigation, timeframe sync, and a rebuilt swarm dashboard.

**Architecture:** TradingContext (React Context) at root layout provides shared symbol/timeframe/botStatus/signals. Activity feed via existing WebSocket. No backend changes required.

**Tech Stack:** Next.js 16, React 19, TypeScript, lightweight-charts

**Spec:** `docs/superpowers/specs/2026-03-19-phase1-page-integration-design.md`

---

## Chunk 1: TradingContext + Root Layout Integration

### Task 1: Create TradingContext

**Files:**
- Create: `frontend/contexts/TradingContext.tsx`

- [ ] **Step 1: Create the context provider**

```typescript
"use client";

import { createContext, useContext, useState, useEffect, useMemo, useCallback, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { BotStatus, WalletPosition, SealedOrderData } from "@/app/bot/bot-types";

interface TradingContextValue {
  selectedSymbol: string;
  selectedTimeframe: string;
  setSelectedSymbol: (s: string) => void;
  setSelectedTimeframe: (tf: string) => void;
  botStatus: BotStatus | null;
  activePositions: WalletPosition[];
  sealedOrders: SealedOrderData[] | null;
  navigateToChart: (symbol: string, timeframe?: string) => void;
  scanTimeframe: string;
  setScanTimeframe: (tf: string) => void;
  isTimeframeSynced: boolean;
}

const TradingContext = createContext<TradingContextValue | null>(null);

export function TradingProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [selectedSymbol, setSelectedSymbol] = useState("BTCUSDT");
  const [selectedTimeframe, setSelectedTimeframe] = useState("1h");
  const [scanTimeframe, setScanTimeframe] = useState("1h");
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null);
  const [sealedOrders, setSealedOrders] = useState<SealedOrderData[] | null>(null);

  // Bot status polling (single source, 15s)
  useEffect(() => {
    const fetchBot = async () => {
      try {
        const res = await fetch("/api/bot?action=status");
        if (res.ok) setBotStatus(await res.json());
      } catch { /* silent */ }
    };
    fetchBot();
    const iv = setInterval(fetchBot, 15_000);
    return () => clearInterval(iv);
  }, []);

  // Sealed orders (per symbol, 15s)
  useEffect(() => {
    if (!selectedSymbol) return;
    const fetchSealed = async () => {
      try {
        const res = await fetch(`/api/bot?action=sealed-orders&symbol=${selectedSymbol}`);
        if (res.ok) {
          const data = await res.json();
          setSealedOrders(data.seals?.length ? data.seals : null);
        } else {
          setSealedOrders(null);
        }
      } catch { setSealedOrders(null); }
    };
    fetchSealed();
    const iv = setInterval(fetchSealed, 15_000);
    return () => clearInterval(iv);
  }, [selectedSymbol]);

  const activePositions = useMemo(() => {
    return botStatus?.wallet?.positions?.filter(
      (p: WalletPosition) => Math.abs(p.position_amt) > 0
    ) ?? [];
  }, [botStatus]);

  const isTimeframeSynced = scanTimeframe === selectedTimeframe;

  const navigateToChart = useCallback((symbol: string, timeframe?: string) => {
    setSelectedSymbol(symbol);
    if (timeframe) setSelectedTimeframe(timeframe);
    router.push(`/analysis?tab=chart&symbol=${symbol}&tf=${timeframe || selectedTimeframe}`);
  }, [router, selectedTimeframe]);

  const value = useMemo(() => ({
    selectedSymbol, selectedTimeframe, setSelectedSymbol, setSelectedTimeframe,
    botStatus, activePositions, sealedOrders, navigateToChart,
    scanTimeframe, setScanTimeframe, isTimeframeSynced,
  }), [selectedSymbol, selectedTimeframe, botStatus, activePositions, sealedOrders,
       navigateToChart, scanTimeframe, isTimeframeSynced]);

  return <TradingContext.Provider value={value}>{children}</TradingContext.Provider>;
}

export function useTradingContext() {
  const ctx = useContext(TradingContext);
  if (!ctx) throw new Error("useTradingContext must be used within TradingProvider");
  return ctx;
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/contexts/TradingContext.tsx
git commit -m "feat(context): create TradingContext with shared symbol/bot/sealed state"
```

---

### Task 2: Add TradingProvider to root layout

**Files:**
- Modify: `frontend/app/layout.tsx`

- [ ] **Step 1: Read layout.tsx and find SwarmProvider**
- [ ] **Step 2: Import and wrap with TradingProvider**

```typescript
import { TradingProvider } from "@/contexts/TradingContext";
```

Wrap children inside SwarmProvider:
```typescript
<SwarmProvider>
  <TradingProvider>
    {children}
  </TradingProvider>
</SwarmProvider>
```

- [ ] **Step 3: Commit**

```bash
git add frontend/app/layout.tsx
git commit -m "feat(layout): add TradingProvider to root layout"
```

---

### Task 3: Create shared UI components

**Files:**
- Create: `frontend/components/PortfolioSummaryBar.tsx`
- Create: `frontend/components/TimeframeSyncBanner.tsx`

- [ ] **Step 1: Create PortfolioSummaryBar**

```typescript
"use client";

import { useTradingContext } from "@/contexts/TradingContext";

export function PortfolioSummaryBar() {
  const { botStatus, activePositions } = useTradingContext();
  if (!botStatus) return null;

  const wallet = botStatus.wallet;
  const totalBalance = wallet?.total_wallet_balance ?? 0;
  const unrealizedPnl = wallet?.total_unrealized_pnl ?? 0;
  const pnlPct = totalBalance > 0 ? (unrealizedPnl / totalBalance) * 100 : 0;
  const isRunning = botStatus.is_running;

  return (
    <div className="flex items-center gap-4 px-4 py-2 bg-white/[0.02] border-b border-white/5 text-xs font-mono text-slate-400">
      <span>Portfolio: <span className="text-white">${totalBalance.toLocaleString(undefined, {maximumFractionDigits: 2})}</span></span>
      <span>Open: <span className="text-white">{activePositions.length}</span></span>
      <span>
        P&L:{" "}
        <span className={unrealizedPnl >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}>
          {unrealizedPnl >= 0 ? "+" : ""}${unrealizedPnl.toLocaleString(undefined, {maximumFractionDigits: 2})}
          {" "}({pnlPct >= 0 ? "+" : ""}{pnlPct.toFixed(2)}%)
        </span>
      </span>
      <span className="ml-auto">
        Bot: {isRunning
          ? <span className="text-[#00ff88]">Running</span>
          : <span className="text-slate-500">Stopped</span>
        }
      </span>
    </div>
  );
}
```

- [ ] **Step 2: Create TimeframeSyncBanner**

```typescript
"use client";

import { useTradingContext } from "@/contexts/TradingContext";

export function TimeframeSyncBanner() {
  const { scanTimeframe, selectedTimeframe, isTimeframeSynced, setSelectedTimeframe } = useTradingContext();

  if (isTimeframeSynced) return null;

  return (
    <div className="flex items-center gap-2 px-4 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded text-xs text-amber-400">
      <span>Scan: {scanTimeframe} | Chart: {selectedTimeframe} — Results may not match chart view</span>
      <button
        onClick={() => setSelectedTimeframe(scanTimeframe)}
        className="ml-2 px-2 py-0.5 bg-amber-500/20 rounded hover:bg-amber-500/30 transition"
      >
        Sync to {scanTimeframe}
      </button>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/components/PortfolioSummaryBar.tsx frontend/components/TimeframeSyncBanner.tsx
git commit -m "feat(ui): add PortfolioSummaryBar and TimeframeSyncBanner"
```

---

## Chunk 2: Page Migration to TradingContext

### Task 4: Migrate /analysis to TradingContext

**Files:**
- Modify: `frontend/app/analysis/page.tsx`

- [ ] **Step 1: Replace local state with context**

1. Import `useTradingContext`
2. Remove local `selectedSymbol`, `botStatus`, `sealedOrders` state
3. Remove their fetch useEffects (context handles polling)
4. Use context values: `const { selectedSymbol, setSelectedSymbol, botStatus, activePositions, sealedOrders, selectedTimeframe, setSelectedTimeframe, scanTimeframe, setScanTimeframe } = useTradingContext();`
5. Remove local `BotStatus` interface (use from bot-types.ts)
6. Add `<PortfolioSummaryBar />` at top of page
7. Add `<TimeframeSyncBanner />` before chart in Chart tab

- [ ] **Step 2: Verify page renders without errors**

Run: `cd frontend && npx next build 2>&1 | tail -20`

- [ ] **Step 3: Commit**

```bash
git add frontend/app/analysis/page.tsx
git commit -m "refactor(analysis): migrate to TradingContext, remove duplicate state"
```

---

### Task 5: Migrate /bot to TradingContext

**Files:**
- Modify: `frontend/app/bot/page.tsx` (or the main bot page component)

- [ ] **Step 1: Add context usage**

1. Import `useTradingContext`
2. Use shared `botStatus`, `activePositions` from context
3. Remove duplicate bot status polling if present
4. Keep bot-specific state (config, manual order form) local
5. Add "View Chart" button on each position card:
```typescript
<button onClick={() => navigateToChart(pos.symbol)} className="text-cyan-400 hover:text-cyan-300 text-xs">
  View Chart
</button>
```

- [ ] **Step 2: Commit**

```bash
git add frontend/app/bot/page.tsx
git commit -m "refactor(bot): use TradingContext, add chart navigation"
```

---

### Task 6: Migrate /signals to TradingContext

**Files:**
- Modify: `frontend/app/signals/page.tsx`

- [ ] **Step 1: Add context usage + signal click navigation**

1. Import `useTradingContext`
2. Use shared `selectedSymbol`, `botStatus`
3. Add click handler on signal rows:
```typescript
onClick={() => navigateToChart(signal.symbol, signal.timeframe)}
```
4. Style clickable signals with cursor-pointer + hover effect

- [ ] **Step 2: Commit**

```bash
git add frontend/app/signals/page.tsx
git commit -m "refactor(signals): use TradingContext, add signal→chart navigation"
```

---

## Chunk 3: Swarm Dashboard Rebuild

### Task 7: Swarm ActivityFeed component

**Files:**
- Create: `frontend/components/swarm/ActivityFeed.tsx`

- [ ] **Step 1: Create real-time activity feed**

Uses `useSwarmContext()` (existing WebSocket) to display events:

```typescript
"use client";

import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";
import { useEffect, useState } from "react";

interface ActivityEvent {
  id: string;
  type: string;
  message: string;
  timestamp: Date;
  severity: "info" | "warn" | "error" | "success";
}

export function ActivityFeed() {
  const { signals, wsStatus } = useSwarmContext();
  const [events, setEvents] = useState<ActivityEvent[]>([]);

  // Convert incoming signals to activity events
  useEffect(() => {
    if (!signals.length) return;
    const latest = signals[0];
    const event: ActivityEvent = {
      id: `sig-${latest.id}`,
      type: latest.status === "approved" ? "signal.approved" : "signal.rejected",
      message: `${latest.symbol} ${latest.direction} — ${latest.status} (${(latest.confidence * 100).toFixed(0)}%)`,
      timestamp: new Date(latest.created_at || Date.now()),
      severity: latest.status === "approved" ? "success" : "info",
    };
    setEvents(prev => [event, ...prev].slice(0, 50));
  }, [signals]);

  const severityColors = {
    info: "text-slate-400",
    warn: "text-amber-400",
    error: "text-[#ff3366]",
    success: "text-[#00ff88]",
  };

  return (
    <div className="space-y-1 max-h-[400px] overflow-y-auto">
      {wsStatus !== "connected" && (
        <div className="text-xs text-amber-400 px-2 py-1 bg-amber-500/10 rounded">
          WebSocket: {wsStatus} — using cached data
        </div>
      )}
      {events.length === 0 && (
        <div className="text-xs text-slate-500 p-4 text-center">No activity yet</div>
      )}
      {events.map(e => (
        <div key={e.id} className="flex items-start gap-2 px-2 py-1.5 text-xs hover:bg-white/[0.02] rounded">
          <span className="text-slate-600 shrink-0">{e.timestamp.toLocaleTimeString()}</span>
          <span className={severityColors[e.severity]}>{e.message}</span>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/components/swarm/ActivityFeed.tsx
git commit -m "feat(swarm): add real-time ActivityFeed from WebSocket signals"
```

---

### Task 8: AgentStatusCard + ConsensusViewer

**Files:**
- Create: `frontend/components/swarm/AgentStatusCard.tsx`
- Create: `frontend/components/swarm/ConsensusViewer.tsx`

- [ ] **Step 1: Create AgentStatusCard**

```typescript
"use client";

interface AgentStatusCardProps {
  name: string;
  role: string;
  status: "active" | "idle" | "error";
  signalCount: number;
  accuracy: number;
  lastActive: string;
}

export function AgentStatusCard({ name, role, status, signalCount, accuracy, lastActive }: AgentStatusCardProps) {
  const statusColors = {
    active: "bg-[#00ff88]/10 text-[#00ff88]",
    idle: "bg-slate-500/10 text-slate-400",
    error: "bg-[#ff3366]/10 text-[#ff3366]",
  };

  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.02] p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-semibold text-white">{name}</span>
        <span className={`px-2 py-0.5 rounded text-xs font-medium ${statusColors[status]}`}>
          {status}
        </span>
      </div>
      <div className="text-xs text-slate-500 mb-3">{role}</div>
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div>
          <div className="text-slate-500">Signals</div>
          <div className="text-white">{signalCount}</div>
        </div>
        <div>
          <div className="text-slate-500">Accuracy</div>
          <div className="text-white">{accuracy}%</div>
        </div>
        <div>
          <div className="text-slate-500">Last</div>
          <div className="text-white">{lastActive}</div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create ConsensusViewer**

```typescript
"use client";

interface Vote {
  agent: string;
  vote: "approve" | "reject" | "abstain";
  confidence: number;
}

interface ConsensusViewerProps {
  signalId: number;
  symbol: string;
  direction: string;
  votes: Vote[];
  weightedConfidence: number;
  approved: boolean;
}

export function ConsensusViewer({ symbol, direction, votes, weightedConfidence, approved }: ConsensusViewerProps) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-sm font-semibold text-white">{symbol} {direction}</span>
        <span className={`px-2 py-0.5 rounded text-xs font-bold ${
          approved ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"
        }`}>
          {approved ? "APPROVED" : "REJECTED"}
        </span>
        <span className="text-xs text-slate-400 ml-auto">{(weightedConfidence * 100).toFixed(0)}%</span>
      </div>
      <div className="space-y-1">
        {votes.map(v => (
          <div key={v.agent} className="flex items-center gap-2 text-xs">
            <span className="text-slate-400 w-32">{v.agent}</span>
            <span className={v.vote === "approve" ? "text-[#00ff88]" : v.vote === "reject" ? "text-[#ff3366]" : "text-slate-500"}>
              {v.vote.toUpperCase()}
            </span>
            <div className="flex-1 h-1 bg-white/5 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${v.vote === "approve" ? "bg-[#00ff88]" : v.vote === "reject" ? "bg-[#ff3366]" : "bg-slate-500"}`}
                style={{ width: `${v.confidence * 100}%` }}
              />
            </div>
            <span className="text-slate-500 w-10 text-right">{(v.confidence * 100).toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/components/swarm/AgentStatusCard.tsx frontend/components/swarm/ConsensusViewer.tsx
git commit -m "feat(swarm): add AgentStatusCard and ConsensusViewer components"
```

---

### Task 9: Rebuild SwarmDashboard page

**Files:**
- Modify: `frontend/app/swarm/page.tsx`

- [ ] **Step 1: Read the current swarm page**
- [ ] **Step 2: Rebuild with new components**

Integrate: ActivityFeed, AgentStatusCard, ConsensusViewer, PortfolioSummaryBar
Layout: 2-column — left: agent cards + consensus, right: activity feed
Keep existing AdminGuard or make plan-gated (Pro+)
Fetch agent status from `/api/swarm?action=status`

- [ ] **Step 3: Commit**

```bash
git add frontend/app/swarm/page.tsx
git commit -m "feat(swarm): rebuild dashboard with ActivityFeed, AgentStatus, ConsensusViewer"
```

---

## Chunk 4: Cross-Page Navigation + Proxy + Final

### Task 10: Add consensus proxy to swarm route

**Files:**
- Modify: `frontend/app/api/swarm/route.ts`

- [ ] **Step 1: Add consensus action with plan-gate**

```typescript
case "consensus": {
  const signalId = request.nextUrl.searchParams.get("signal_id");
  if (!signalId) return NextResponse.json({ error: "signal_id required" }, { status: 400 });
  // Premium-only data
  path = `/orchestrator/consensus/${signalId}`;
  break;
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/app/api/swarm/route.ts
git commit -m "feat(proxy): add consensus action to swarm API route"
```

---

### Task 11: URL param sync on analysis page

**Files:**
- Modify: `frontend/app/analysis/page.tsx`

- [ ] **Step 1: Read URL params on mount**

```typescript
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

// Inside component:
const searchParams = useSearchParams();
useEffect(() => {
  const urlSymbol = searchParams.get("symbol");
  const urlTf = searchParams.get("tf");
  const urlTab = searchParams.get("tab");
  if (urlSymbol) setSelectedSymbol(urlSymbol);
  if (urlTf) setSelectedTimeframe(urlTf);
  if (urlTab) setActiveTab(urlTab);
}, []);
```

Wrap page export in Suspense:
```typescript
export default function AnalysisPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AnalysisContent />
    </Suspense>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/app/analysis/page.tsx
git commit -m "feat(analysis): add URL param sync with Suspense boundary"
```

---

### Task 12: Build verification + push

- [ ] **Step 1: Verify frontend builds**

Run: `cd frontend && npx next build 2>&1 | tail -30`

- [ ] **Step 2: Verify AI engine tests**

Run: `cd ai-engine && python -m pytest tests/test_order_seal.py tests/test_reconciliation.py tests/test_signal_team.py -v 2>&1 | tail -5`

- [ ] **Step 3: Push**

```bash
git push origin main
```

---

## Dependency Graph

```
Task 1 (TradingContext) → Task 2 (root layout)
                               ↓
                    ┌──────────┼──────────┐
                    ↓          ↓          ↓
              Task 3 (UI)  Task 4-6   Task 7-9
              (components) (page      (swarm
                            migrations) rebuild)
                    ↓          ↓          ↓
                    └──────────┼──────────┘
                               ↓
                         Task 10-11
                         (proxy + URL)
                               ↓
                         Task 12 (verify)
```

**Parallelizable:** Tasks 4,5,6 can run in parallel. Tasks 7,8 can run in parallel. Task 3 is independent after Task 1.
