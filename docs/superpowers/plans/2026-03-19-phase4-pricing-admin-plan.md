# Phase 4: Pricing + Admin Real Data — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace all mock/hardcoded data in /pricing and /admin with real data sources. Add revenue metrics. Wire agent dashboard to supervisor.

**Architecture:** Plan config extracted to shared module. Admin dashboard uses existing audit-log API. Agent dashboard wired to swarm API. MRR calculated from subscription table (excluding admin_grant). Marketing buttons deferred to Phase 5.

**Tech Stack:** Next.js 16, React 19, TypeScript, .NET 9 (AdminController)

**Spec:** `docs/superpowers/specs/2026-03-19-phase4-pricing-admin-design.md`

---

## Chunk 1: Plan Config + Pricing Page

### Task 1: Create plan-config.ts + update pricing page

**Files:**
- Create: `frontend/lib/plan-config.ts`
- Modify: `frontend/app/pricing/page.tsx`

- [ ] **Step 1: Create plan-config.ts**

```typescript
/**
 * Centralized plan definitions — single source of truth for frontend display.
 *
 * IMPORTANT: Prices must match Stripe product configuration.
 * Stripe price IDs are in environment vars: NEXT_PUBLIC_PRO_PRICE_ID, NEXT_PUBLIC_PREMIUM_PRICE_ID
 * If prices change in Stripe, update this file accordingly.
 */
export const PLANS = {
  free: {
    code: "free",
    name: "Free",
    price: 0,
    period: "forever",
    subtitle: "Start exploring",
    features: [
      "Basic S/R indicators",
      "1h delayed signals",
      "Community access",
      "Education hub access",
    ],
    limits: { backtestsPerDay: 0, alertsMax: 3, botsMax: 0, signalDelay: "1h" },
  },
  pro: {
    code: "pro",
    name: "Pro",
    price: 39.99,
    period: "month",
    subtitle: "For active traders",
    features: [
      "All indicators (EW + SMC)",
      "5min signal delay",
      "50 backtests/day",
      "1 trading bot",
      "20 alerts",
      "Priority support",
    ],
    limits: { backtestsPerDay: 50, alertsMax: 20, botsMax: 1, signalDelay: "5m" },
  },
  premium: {
    code: "premium",
    name: "Premium",
    price: 59.99,
    period: "month",
    subtitle: "Full power",
    features: [
      "Real-time signals",
      "Unlimited backtests",
      "3 trading bots",
      "Unlimited alerts",
      "Agent consensus viewer",
      "VIP support",
    ],
    limits: { backtestsPerDay: -1, alertsMax: -1, botsMax: 3, signalDelay: "realtime" },
  },
} as const;

export type PlanCode = keyof typeof PLANS;
export type PlanConfig = typeof PLANS[PlanCode];
```

- [ ] **Step 2: Update pricing page to import from plan-config**

Read `frontend/app/pricing/page.tsx`. Find hardcoded plan arrays (lines ~26-64). Replace with imports from `@/lib/plan-config`. Keep payment method logic and UI unchanged.

- [ ] **Step 3: Commit**

```bash
git add frontend/lib/plan-config.ts frontend/app/pricing/page.tsx
git commit -m "feat(pricing): extract plan config to shared module"
```

---

## Chunk 2: Admin Dashboard — Real Activity Feed + MRR

### Task 2: Real activity feed from audit-log

**Files:**
- Modify: `frontend/app/admin/page.tsx`

- [ ] **Step 1: Read the file, find mock activity data**
- [ ] **Step 2: Replace mock with real audit-log fetch**

Remove hardcoded activity entries. Add:

```typescript
const [activity, setActivity] = useState<any[]>([]);

useEffect(() => {
  const fetchActivity = async () => {
    try {
      const res = await fetch("/api/admin/audit-log?size=20");
      if (res.ok) {
        const data = await res.json();
        setActivity(Array.isArray(data) ? data : data.entries ?? []);
      }
    } catch { /* silent */ }
  };
  fetchActivity();
  const iv = setInterval(fetchActivity, 30_000);
  return () => clearInterval(iv);
}, []);
```

Map each audit entry to the existing activity card UI (icon, color, message, timestamp).

- [ ] **Step 3: Commit**

```bash
git add frontend/app/admin/page.tsx
git commit -m "feat(admin): replace mock activity feed with real audit-log data"
```

---

### Task 3: MRR revenue card in admin dashboard

**Files:**
- Modify: `backend/src/FinancePlatform.API/Controllers/AdminController.cs`
- Modify: `frontend/app/admin/page.tsx`

- [ ] **Step 1: Read AdminController.cs, find GetStats method**
- [ ] **Step 2: Add revenue metrics to stats response**

In the stats SQL query, add:
```sql
COUNT(*) FILTER (WHERE s.plan_code='pro' AND s.provider != 'admin_grant' AND s.status='active') as pro_paid,
COUNT(*) FILTER (WHERE s.plan_code='premium' AND s.provider != 'admin_grant' AND s.status='active') as premium_paid
```

Add to response object:
```csharp
Revenue = new {
    Mrr = (proPaid * 39.99m) + (premiumPaid * 59.99m),
    ProPaid = proPaid,
    PremiumPaid = premiumPaid,
    Note = "Approximate — excludes admin_grant. Stripe is source of truth."
}
```

- [ ] **Step 3: Add MRR card to frontend admin dashboard**

After existing stat cards, add:
```typescript
<StatCard
  title="Monthly Revenue (MRR)"
  value={`$${stats.revenue?.mrr?.toLocaleString() ?? "0"}`}
  description={`${stats.revenue?.proPaid ?? 0} Pro + ${stats.revenue?.premiumPaid ?? 0} Premium`}
/>
```

- [ ] **Step 4: Commit**

```bash
git add backend/src/FinancePlatform.API/Controllers/AdminController.cs frontend/app/admin/page.tsx
git commit -m "feat(admin): add real MRR revenue metrics to dashboard"
```

---

## Chunk 3: Agent Dashboard + Marketing Placeholders

### Task 4: Wire agent dashboard to swarm API

**Files:**
- Modify: `frontend/app/admin/agents/AgentDashboard.tsx`

- [ ] **Step 1: Read the file, find INITIAL_AGENTS/INITIAL_TASKS/INITIAL_ACTIVITY mocks**
- [ ] **Step 2: Replace mock agents with swarm API fetch**

Remove all INITIAL_* constants and setInterval simulations. Add:

```typescript
const [agents, setAgents] = useState<any[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchAgents = async () => {
    try {
      const res = await fetch("/api/swarm?action=status");
      if (res.ok) {
        const data = await res.json();
        // W4 FIX: data is { agents: [...], ... } envelope
        const agentList = Array.isArray(data.agents) ? data.agents : [];
        setAgents(agentList.map((a: any) => ({
          id: a.name || a.agent_name,
          name: a.name || a.agent_name,
          role: a.role || "Agent",
          status: a.status || "idle",
          signalCount: a.signals_today || 0,
          accuracy: a.accuracy_7d || 0,
          lastActive: a.last_heartbeat || "unknown",
        })));
      }
    } catch { /* silent */ }
    setLoading(false);
  };
  fetchAgents();
  const iv = setInterval(fetchAgents, 10_000);
  return () => clearInterval(iv);
}, []);
```

- [ ] **Step 3: Remove simulated chat, replace with info message**

Replace setTimeout chat simulation with:
```typescript
<div className="text-xs text-slate-500 p-4 text-center">
  Agent communication available via Office Supervisor (ws://localhost:3334)
</div>
```

- [ ] **Step 4: Keep task board but show real-time state or "No active tasks"**
- [ ] **Step 5: Commit**

```bash
git add frontend/app/admin/agents/AgentDashboard.tsx
git commit -m "feat(admin): wire agent dashboard to real swarm API, remove mocks"
```

---

### Task 5: Marketing dashboard — Phase 5 placeholders

**Files:**
- Modify: `frontend/app/admin/marketing/MarketingDashboard.tsx`

- [ ] **Step 1: Read the file**
- [ ] **Step 2: Disable action buttons with "Phase 5" labels**

For all 4 action buttons, add `disabled` and show placeholder text:
```typescript
<button disabled className="opacity-50 cursor-not-allowed ...">
  Run Weekly Cycle (Phase 5)
</button>
```

Remove calls to non-existent `/api/marketing` endpoints so they don't generate 404 errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/app/admin/marketing/MarketingDashboard.tsx
git commit -m "feat(admin): marketing buttons → Phase 5 placeholders, remove broken API calls"
```

---

## Chunk 4: Verify + Push

### Task 6: Cumulative verification + push

- [ ] **Step 1: Run AI engine tests**

```bash
cd ai-engine && python -m pytest tests/test_order_seal.py tests/test_reconciliation.py tests/test_signal_team.py -v 2>&1 | tail -5
```

- [ ] **Step 2: Verify all imports**

```bash
cd ai-engine && python -c "from src.services.order_seal import OrderSealGuard; from src.services.reconciliation import ReconciliationService; from src.agents.signal_team import SignalTeamCoordinator; print('OK')"
```

- [ ] **Step 3: Push**

```bash
git push origin main
```

---

## Dependency Graph

```
Task 1 (plan-config + pricing) ─────────────────────┐
Task 2 (real activity feed) ─────────────────────────┤
Task 3 (MRR revenue) ───────────────────────────────┤──→ Task 6 (verify)
Task 4 (agent dashboard) ───────────────────────────┤
Task 5 (marketing placeholders) ────────────────────┘
```

**All tasks are independent** — can run in parallel.
