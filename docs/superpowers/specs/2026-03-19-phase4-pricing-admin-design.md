# Phase 4: Pricing + Admin — Real Data Integration

**Date:** 2026-03-19
**Status:** Approved
**Author:** Claude + User consensus
**Phase:** 4 of 5

---

## Problem

1. /pricing plan definitions are hardcoded in React component — no backend source of truth
2. /admin dashboard activity feed is completely mock data
3. /admin/agents is 100% mock — fake agent list, simulated status, no real supervisor connection
4. /admin/marketing has 4 buttons that call non-existent endpoints
5. No revenue metrics (MRR, trends) in admin dashboard

## Solution

1. Dynamic plan configuration via backend endpoint
2. Real activity feed from audit log
3. Agent dashboard wired to swarm API + supervisor
4. Marketing dashboard connected to AI Engine content API
5. Revenue metrics added to admin stats

---

## 1. Dynamic Plan Configuration

### Current
Plans hardcoded in `pricing/page.tsx` lines 26-64. Feature limits hardcoded per-page (backtest, signals, etc.).

### Change
Create a plan config that both frontend and backend reference:

**Frontend config file** `frontend/lib/plan-config.ts`:
```typescript
export const PLANS = {
  free: {
    name: "Free",
    price: 0,
    period: "forever",
    features: ["Basic S/R indicators", "1h delayed signals", "Community access"],
    limits: { backtestsPerDay: 0, alertsMax: 3, botsMax: 0 },
  },
  pro: {
    name: "Pro",
    price: 39.99,
    period: "month",
    features: ["All indicators (EW + SMC)", "5min signal delay", "50 backtests/day", "1 trading bot"],
    limits: { backtestsPerDay: 50, alertsMax: 20, botsMax: 1 },
  },
  premium: {
    name: "Premium",
    price: 59.99,
    period: "month",
    features: ["Real-time signals", "Unlimited backtests", "3 trading bots", "Priority support"],
    limits: { backtestsPerDay: -1, alertsMax: -1, botsMax: 3 },
  },
};
```

- `/pricing` page imports from this config instead of hardcoding
- Backend validates limits against same values (or DB table)
- Single source of truth for plan features

### Why not a DB table?
Plans rarely change. A code config is simpler, version-controlled, and doesn't require a migration for price changes. If dynamic pricing is needed later, move to DB.

---

## 2. Admin Activity Feed — Real Data

### Current
Mock entries with hardcoded timestamps in `admin/page.tsx` lines 301-313.

### Change
Fetch last 20 audit log entries from existing `/api/admin/audit-log` endpoint:

```typescript
useEffect(() => {
  const fetchActivity = async () => {
    const res = await fetch("/api/admin/audit-log?size=20");
    if (res.ok) {
      const data = await res.json();
      setActivity(data.entries || []);
    }
  };
  fetchActivity();
  const iv = setInterval(fetchActivity, 30_000);
  return () => clearInterval(iv);
}, []);
```

Map audit actions to icons/colors using existing severity config (already defined in audit page).

No new endpoints needed — reuse existing audit-log API.

---

## 3. Admin Agents — Real Supervisor Connection

### Current
`AgentDashboard.tsx` lines 53-144: INITIAL_AGENTS, INITIAL_TASKS, INITIAL_ACTIVITY all hardcoded. Status simulated with `setInterval` cycling.

### Change

**3a. Agent Status from Swarm API**
Replace mock agents with real data from `/api/swarm?action=status`:

```typescript
useEffect(() => {
  const fetchAgents = async () => {
    const res = await fetch("/api/swarm?action=status");
    if (res.ok) {
      const data = await res.json();
      setAgents(mapSwarmStatusToAgents(data));
    }
  };
  fetchAgents();
  const iv = setInterval(fetchAgents, 10_000);
  return () => clearInterval(iv);
}, []);
```

**3b. Activity Feed from WebSocket**
Use existing `useSwarmContext()` to get real-time signal events (same as swarm dashboard rebuilt in Phase 1).

**3c. Task Board**
Remove mock tasks. Show real pending/active tasks from agent status if available, or show "No active tasks" placeholder.

**3d. Agent Chat**
Remove simulated setTimeout responses. Show "Agent communication available via Office Supervisor at :3334" info, or hide chat panel entirely until real bidirectional communication is implemented.

---

## 4. Marketing Dashboard — AI Engine Connection

### Current
4 buttons call non-existent `/api/marketing?action=*` endpoints.

### Change
Connect to AI Engine's existing `/content/*` endpoints:

| Button | Current (broken) | New (working) |
|--------|-----------------|---------------|
| Weekly Cycle | `/api/marketing?action=run-weekly-cycle` | `/api/swarm?action=content-generate` (POST) |
| Social Posts | `/api/marketing?action=run-social-cycle` | `/api/swarm?action=content-generate` (POST with type=social) |
| SEO Audit | `/api/marketing?action=seo-audit` | Placeholder — show "Coming in Phase 5" |
| Meta Tags | `/api/marketing?action=generate-all-meta-tags` | Placeholder — show "Coming in Phase 5" |

The AI Engine has `/content/generate` and `/content/bulk` endpoints (confirmed in exploration). Wire the first 2 buttons through the swarm proxy:

Add to `frontend/app/api/swarm/route.ts` POST handler:
```typescript
case "content-generate":
  path = "/content/generate";
  break;
case "content-bulk":
  path = "/content/bulk";
  break;
```

For SEO audit and meta tags — these require more complex pipelines. Show "Phase 5" placeholder with disabled buttons.

---

## 5. Revenue Metrics

### Current
Admin stats only show: totalUsers, activeSubscriptions, dailySignups, bannedUsers, planBreakdown.

### Change
Add revenue metrics to `/api/admin/stats` response:

```json
{
  "totalUsers": 1250,
  "activeSubscriptions": 87,
  "dailySignups": 12,
  "bannedUsers": 3,
  "planBreakdown": { "free": 1100, "pro": 65, "premium": 22 },
  "revenue": {
    "mrr": 5159.57,
    "proCount": 65,
    "premiumCount": 22,
    "totalPaidUsers": 87
  }
}
```

MRR calculation: `(proCount * 39.99) + (premiumCount * 59.99)`

This is a simple extension to the existing stats query in `AdminController.cs` — no new endpoint needed.

Frontend: Add MRR card to admin dashboard stats grid.

---

## 6. File Changes

### New Files
- `frontend/lib/plan-config.ts` — centralized plan definitions

### Modified Files (Frontend)
- `frontend/app/pricing/page.tsx` — import from plan-config instead of hardcoding
- `frontend/app/admin/page.tsx` — real activity feed from audit-log + MRR card
- `frontend/app/admin/agents/AgentDashboard.tsx` — wire to swarm API, remove mocks
- `frontend/app/admin/marketing/MarketingDashboard.tsx` — connect to content API, Phase 5 placeholders
- `frontend/app/api/swarm/route.ts` — add content-generate/content-bulk POST actions

### Modified Files (Backend)
- `backend/src/FinancePlatform.API/Controllers/AdminController.cs` — add revenue to stats response

### Protected (no changes)
- `/admin/users` — already fully functional
- `/admin/payments` — already fully functional
- `/admin/bots` — already functional (kill switch works)
- `/admin/audit` — already fully functional
- Stripe/PayTR/Iyzico controllers — payment gateways working

---

## 7. Edge Cases

- **No audit log entries**: Activity feed shows "No recent activity"
- **Swarm not running**: Agents dashboard shows "Supervisor offline" status
- **Revenue calculation with different currencies**: Only USD supported currently — all payments in USD
- **Admin-only pages**: All /admin/* already guarded by AdminGuard component
- **Content generation failure**: Show error toast, don't crash dashboard
- **Plan config mismatch**: If frontend and backend have different prices, backend is source of truth for billing — frontend config is display only
