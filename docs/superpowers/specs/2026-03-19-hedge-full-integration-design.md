# Hedge Bot Full Integration — Design Spec

> **Date:** 2026-03-19
> **Status:** Approved
> **Depends on:** Cooperative Autonomy (3 phases complete), Bug fixes (trailing SL, STOP_LIMIT, 7 WARN)

## Problem

Hedge Bot code is fully implemented with Cooperative Autonomy (MessageBus events, SharedWallet, PortfolioRiskManager, market regime filter, wave-aware hedging), but it is **dormant by default**. There is no unified start mechanism, no cooperative mode toggle in the UI, and the frontend dashboard shows EW-SMC and Hedge as two unrelated bots. The trader must manually start each bot via separate API calls and switch between separate dashboards to monitor them.

## Goals

1. Cooperative Mode: single toggle to start/stop both bots as one unified trading system
2. Unified Dashboard: combined metrics, positions, and trades from both bots in one view
3. Progressive Disclosure: hedge-specific UI appears only when cooperative mode is active
4. Future-proof: BotGrid stays ready for additional bot types (DCA, Grid, etc.)

## Non-Goals

- Changing Hedge Bot internal logic (regime filter, SR calc, wave-aware) — already working
- Removing standalone hedge API endpoints — backward compatibility
- Building a separate hedge dashboard — unified is the approach
- Mobile app (separate project, follows after this)

---

## Architecture

### Design Decision: Cooperative Mode (Option C)

**Why not independent bots (Option B)?**
Hedge Bot depends on EW-SMC for wave context, position awareness, and preemptive triggers. Running Hedge alone = wave-blind basic range bot with no synergy.

**Why not always-together (Option A)?**
Some users may want EW-SMC only. Forcing hedge adds complexity and risk when unnecessary.

**Cooperative Mode** = EW-SMC is primary, Hedge is an enhancement module activated by toggle.

### Design Decision: Unified Dashboard (Option C)

**Why not split view?** Information overload. Traders need focus.
**Why not minimal toggle?** Hides hedge positions — real money at risk needs visibility.
**Unified + progressive disclosure** = clean when cooperative is off, rich when it's on.

### Design Decision: BotGrid stays (Option C)

Future bot types (DCA, Grid) need the grid. Hedge card becomes "Cooperative Enhancement" — clicking it opens EW-SMC dashboard with cooperative mode highlighted.

---

## Backend Changes

### 1. Cooperative Mode in StartBotRequest

**File:** `ai-engine/src/api/endpoints/setups.py`

Add to `StartBotRequest`:
```python
cooperative_mode: bool = False
```

**Runtime cooperative flag:**
- Module-level `_cooperative_mode_active: bool = False` in `setups.py`
- Set to `True` on cooperative start, `False` on stop
- This flag is read by the stop handler to know whether to stop hedge bot

**Start handler changes:**
- When `cooperative_mode=True`: `await start_bot(...)` first, confirm `is_running == True`, THEN `asyncio.create_task(start_hedge_bot(...))` (sequential, not concurrent — avoid half-started state)
- Hedge Bot config derived from EW-SMC: same symbols, leverage, market_type
- Hedge-specific defaults: `scan_interval=300`, `max_hedge_positions=5`, `position_pct=10.0`
- Save cooperative flag inside `ew_smc` sub-key: `_saved["ew_smc"]["cooperative_mode"] = True`
- Note: `start_bot()` function signature does NOT change; cooperative orchestration lives entirely at the endpoint layer

**Stop handler changes:**
- When `_cooperative_mode_active`: stop both bots + close hedge positions
- Emergency `close-all` endpoint must also call `stop_hedge_bot()` and close hedge positions when cooperative is active
- Individual hedge stop still available via `/setups/hedge/bot/stop`

### 2. Unified Status Endpoint

**File:** `ai-engine/src/api/endpoints/setups.py`

`GET /setups/bot/status` response changes:
```python
{
    # existing EW-SMC fields...
    "cooperative_mode": True,
    "hedge": {
        "is_running": True,
        "active_hedges": 2,
        "hedge_pnl": 45.20,
        "market_regime": "RANGING",
        "regime_adx": 18.5
    },
    "combined": {
        "total_pnl": 234.50,        # EW-SMC + Hedge
        "total_positions": 5,        # EW-SMC + Hedge
        "shared_wallet_allocated": 2500.0,  # computed: total_balance - available_balance
        "shared_wallet_available": 7500.0   # from SharedWalletService.available_balance
    }
}
```

### 3. Unified Positions Endpoint

**File:** `ai-engine/src/api/endpoints/setups.py`

`GET /setups/bot/positions` response changes:
- Each position gets `"source": "ew-smc" | "hedge"` field
- Hedge positions included when cooperative mode active
- Sort by entry_time (newest first)

### 4. Unified Trades Endpoint

`GET /setups/bot/trades` same pattern:
- Each trade gets `"source"` field
- Combined trade history from both bots
- Sortable/filterable by source

### 5. Auto-Restart Persistence

**File:** `ai-engine/src/main.py`

Lifespan startup reads cooperative flag from the `ew_smc` sub-key (not top-level):
```python
if _saved.get("ew_smc", {}).get("cooperative_mode"):
    # Start EW-SMC first (await success)
    # Then start Hedge Bot
    # Do NOT start hedge from the separate "hedge" key — only cooperative flag triggers it
```

**Source of truth for `market_regime` enum:** `ai-engine/src/indicators/market_regime.py` defines the canonical values: `"TRENDING"`, `"RANGING"`, `"TRANSITION"`. Frontend TypeScript literal type must match these exactly.

---

## Frontend Changes

### 1. BotGrid Updates

**File:** `frontend/components/BotGrid.tsx`

- EW-SMC card: unchanged (primary bot)
- Hedge card label: "Cooperative Enhancement" badge
- Hedge card click: navigates to EW-SMC dashboard, sets `?cooperative=true` query param
- Hedge card status: shows "Active" when cooperative mode is on, "Enhancement Available" when off
- **Hedge card toggle button**: disabled/hidden when cooperative mode is active (prevents half-cooperative state). Independent toggle only works when cooperative mode is OFF
- Grid ready for future bot cards

### 2. BotConfigPanel — Cooperative Toggle

**File:** `frontend/app/bot/BotConfigPanel.tsx`

New section in config panel:
- **Cooperative Mode** switch (shadcn Switch component)
- When toggled ON:
  - Hedge-specific settings section expands (progressive disclosure)
  - Settings: Max hedge positions, SR touch threshold, Scan interval, Hedge SL%, Hedge TP%
  - "Hedge Bot will auto-start with your bot" info text
- When toggled OFF:
  - Hedge settings section collapses
  - Hedge Bot stops if running

Start button behavior:
- `cooperative_mode` included in start request payload
- Config save includes cooperative settings

### 3. BotStatusPanel — Combined Metrics

**File:** `frontend/app/bot/BotStatusPanel.tsx`

KPI cards changes when cooperative mode active:
- **Total PnL** → combined (EW-SMC + Hedge)
- **Active Positions** → combined count
- **New KPI: Market Regime** badge (TRENDING/RANGING/TRANSITION) with color
- **New KPI: Hedge PnL** (separate hedge contribution)
- **New KPI: Hedge Positions** count

Trade history table:
- New "Source" column with color-coded badge (blue=EW-SMC, orange=Hedge)
- Filter dropdown: All / EW-SMC / Hedge

### 4. BotWalletPanel — Unified Positions

**File:** `frontend/app/bot/BotWalletPanel.tsx`

Positions table changes:
- New "Source" column (color-coded badge)
- Hedge positions shown alongside EW-SMC positions
- SharedWallet info card: allocated vs available balance
- All existing functionality (close position, SL/TP display) works for both sources

### 5. bot-types.ts — Type Updates

**File:** `frontend/app/bot/bot-types.ts`

```typescript
interface BotStatus {
    // existing fields...
    cooperative_mode: boolean;
    hedge?: {
        is_running: boolean;
        active_hedges: number;
        hedge_pnl: number;
        market_regime: "TRENDING" | "RANGING" | "TRANSITION";
        regime_adx: number;
    };
    combined?: {
        total_pnl: number;
        total_positions: number;
        shared_wallet_allocated: number;
        shared_wallet_available: number;
    };
}

interface BotPosition {
    // existing fields...
    source: "ew-smc" | "hedge";
}

interface BotTrade {
    // existing fields...
    source: "ew-smc" | "hedge";
}
```

### 6. API Proxy Route

**File:** `frontend/app/api/bot/route.ts`

No changes needed — existing proxy routes already forward to ai-engine. New fields in response are automatically passed through.

---

## Data Flow

```
User toggles Cooperative Mode ON
    → BotConfigPanel sends cooperative_mode=true to start request
    → Backend starts EW-SMC Bot
    → Backend auto-starts Hedge Bot (derived config)
    → Both bots subscribe to MessageBus events
    → Status endpoint returns combined metrics
    → Dashboard shows unified view

Market enters RANGING regime
    → Hedge Bot's regime filter activates
    → Hedge Bot opens positions at S/R levels
    → Positions appear in unified dashboard (source: "hedge")
    → SharedWallet updates allocated balance
    → Dashboard KPIs update in real-time (30s poll)

User toggles Cooperative Mode OFF
    → Backend stops Hedge Bot
    → EW-SMC continues independently
    → Hedge sections hide from dashboard
    → Only EW-SMC positions/trades visible
```

---

## Testing Strategy

### Backend Tests
- `test_cooperative_start`: start with cooperative_mode=True → both bots running
- `test_cooperative_stop`: stop → both bots stopped
- `test_cooperative_status`: status returns combined metrics
- `test_cooperative_positions`: positions from both bots with source field
- `test_independent_start`: cooperative_mode=False → only EW-SMC starts
- `test_auto_restart_cooperative`: saved config with cooperative → both restart

### Frontend Tests (if Playwright available)
- Toggle cooperative mode → hedge settings expand
- Start with cooperative → dashboard shows hedge KPIs
- Position table shows source column
- Trade history filterable by source

---

## Files Changed

### Backend (ai-engine/)
| File | Change |
|------|--------|
| `src/api/endpoints/setups.py` | cooperative_mode in StartBotRequest, runtime flag, unified status/positions/trades, close-all hedge support |
| `src/main.py` | Auto-restart cooperative from `ew_smc.cooperative_mode` sub-key |
| `src/services/hedge_bot.py` | Add `source: "hedge"` to `get_positions()` and `get_trades()` return values |

### Frontend (frontend/)
| File | Change |
|------|--------|
| `components/BotGrid.tsx` | Hedge card → "Cooperative Enhancement", disable toggle when cooperative active |
| `app/bot/BotConfigPanel.tsx` | Cooperative Mode toggle + hedge settings |
| `app/bot/BotStatusPanel.tsx` | Combined KPIs + regime badge + source column |
| `app/bot/BotWalletPanel.tsx` | Unified positions + SharedWallet info |
| `app/bot/bot-types.ts` | Updated TypeScript interfaces |
| `components/HedgeBotDetail.tsx` | Redirect to EW-SMC dashboard |

### Estimated Scope
- Backend: ~120 lines changed across 3 files
- Frontend: ~250 lines changed across 6 files
- Tests: ~80 lines new
- Total: ~450 lines
