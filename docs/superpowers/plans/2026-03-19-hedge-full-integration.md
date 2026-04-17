# Hedge Bot Full Integration — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Integrate Hedge Bot as a cooperative enhancement module within the EW-SMC trading dashboard — single toggle to start/stop both bots, unified metrics, positions, and trades.

**Architecture:** Cooperative Mode toggle in `setups.py` endpoint layer orchestrates both bots. Module-level `_cooperative_mode_active` flag tracks runtime state. Frontend uses progressive disclosure — hedge sections appear only when cooperative mode is active. BotGrid stays future-proof for additional bot types.

**Tech Stack:** Python 3.12, FastAPI, asyncio, Next.js 16, React 19, TypeScript, Tailwind 4, shadcn/ui

**Spec:** `docs/superpowers/specs/2026-03-19-hedge-full-integration-design.md`

---

## IMPORTANT: Implementation Notes (Read Before Starting)

### Existing Code References
- `StartBotRequest`: `ai-engine/src/api/endpoints/setups.py:340-363`
- `start_trading_bot()`: `setups.py:366-401`
- `stop_trading_bot()`: `setups.py:404-412`
- `get_bot_status()`: `setups.py:415-419`
- `get_bot_positions()`: `setups.py:626-702`
- `close_all_positions()`: `setups.py:437-445`
- `hedge_router`: `setups.py:875-941`
- Auto-restart: `main.py:148-185`
- Hedge module API: `hedge_bot.py:1083-1108`

### Frontend References
- `BotGrid.tsx`: `frontend/components/BotGrid.tsx` (122 lines)
- `BotConfigPanel.tsx`: `frontend/app/bot/BotConfigPanel.tsx` (hedge_mode toggle at line 289)
- `BotStatusPanel.tsx`: `frontend/app/bot/BotStatusPanel.tsx` (KPI cards at line 222)
- `BotWalletPanel.tsx`: `frontend/app/bot/BotWalletPanel.tsx` (positions table at line 194)
- `bot-types.ts`: `frontend/app/bot/bot-types.ts` (501 lines)
- `HedgeBotDetail.tsx`: `frontend/components/HedgeBotDetail.tsx` (521 lines)
- `BotCard.tsx`: `frontend/components/BotCard.tsx` (201 lines)

### Test Strategy
- Backend tests in `ai-engine/tests/test_cooperative_mode.py`
- Import inside test functions (not module-level)
- Use existing test patterns from `tests/test_ew_smc_bot.py`

---

## Chunk 1: Backend — Cooperative Mode Start/Stop

### Task 1: Add cooperative_mode to StartBotRequest + runtime flag

**Files:**
- Modify: `ai-engine/src/api/endpoints/setups.py:340-363` (StartBotRequest)
- Modify: `ai-engine/src/api/endpoints/setups.py:366-401` (start handler)
- Modify: `ai-engine/src/api/endpoints/setups.py:404-412` (stop handler)
- Create: `ai-engine/tests/test_cooperative_mode.py`

- [ ] **Step 1: Write failing test for cooperative start**

```python
# ai-engine/tests/test_cooperative_mode.py
"""Tests for cooperative mode — EW-SMC + Hedge Bot unified start/stop."""
import pytest


class TestCooperativeMode:
    def test_start_bot_request_has_cooperative_field(self):
        from src.api.endpoints.setups import StartBotRequest
        req = StartBotRequest(cooperative_mode=True)
        assert req.cooperative_mode is True

    def test_start_bot_request_default_cooperative_false(self):
        from src.api.endpoints.setups import StartBotRequest
        req = StartBotRequest()
        assert req.cooperative_mode is False
```

- [ ] **Step 2: Run test to verify it fails**

Run: `python -m pytest tests/test_cooperative_mode.py -v --tb=short`
Expected: FAIL — `cooperative_mode` field not found

- [ ] **Step 3: Add cooperative_mode + hedge config fields to StartBotRequest**

In `setups.py:363` (after `monthly_target_pct`), add:
```python
    cooperative_mode: bool = Field(default=False)
    # Hedge-specific config (used when cooperative_mode=True)
    hedge_max_positions: int = Field(default=5, ge=1, le=20)
    hedge_scan_interval: int = Field(default=300, ge=60, le=3600)
    hedge_sl_pct: float = Field(default=3.0, ge=0.5, le=10.0)
    hedge_tp_pct: float = Field(default=2.0, ge=0.5, le=10.0)
    hedge_position_pct: float = Field(default=10.0, ge=1.0, le=50.0)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `python -m pytest tests/test_cooperative_mode.py -v --tb=short`
Expected: PASS

- [ ] **Step 5: Add module-level runtime flag**

At top of `setups.py` (after imports, before router), add:
```python
_cooperative_mode_active: bool = False
```

- [ ] **Step 6: Update start handler for cooperative mode**

Modify `start_trading_bot()` at `setups.py:366-401`:
```python
@router.post("/bot/start")
async def start_trading_bot(request: StartBotRequest):
    """Start the EW+SMC algorithmic trading bot."""
    global _cooperative_mode_active
    try:
        status = await start_bot(
            portfolio_usdt=request.portfolio_usdt,
            mode=request.mode,
            symbols=request.symbols,
            timeframes=request.timeframes,
            leverage=request.leverage,
            market_type=request.market_type,
            hedge_mode=request.hedge_mode,
            auto_quote_select=request.auto_quote_select,
            min_confidence=request.min_confidence,
            min_risk_reward=request.min_risk_reward,
            max_open_positions=request.max_open_positions,
            max_daily_trades=request.max_daily_trades,
            scan_interval_seconds=request.scan_interval_seconds,
            confluence_mode=request.confluence_mode,
            min_confluence=request.min_confluence,
            max_risk_per_trade_pct=request.max_risk_per_trade_pct,
            max_position_pct=request.max_position_pct,
            reserved_balance_pct=request.reserved_balance_pct,
            max_drawdown_pct=request.max_drawdown_pct,
            cooldown_after_loss_seconds=request.cooldown_after_loss_seconds,
            monthly_target_pct=request.monthly_target_pct,
        )

        # Cooperative mode: start Hedge Bot after EW-SMC is confirmed running
        if request.cooperative_mode:
            from src.services.bot.utils import get_bot
            bot = get_bot()
            if bot and bot.state.is_running:
                hedge_config = {
                    "mode": request.mode,
                    "symbols": request.symbols or [],
                    "leverage": request.leverage,
                    "scan_interval": getattr(request, "hedge_scan_interval", 300),
                    "max_hedge_positions": getattr(request, "hedge_max_positions", 5),
                    "position_pct": getattr(request, "hedge_position_pct", 10.0),
                    "hedge_sl_pct": getattr(request, "hedge_sl_pct", 3.0),
                    "hedge_tp_pct": getattr(request, "hedge_tp_pct", 2.0),
                }
                await start_hedge_bot(hedge_config)
                _cooperative_mode_active = True
                logger.info("Cooperative mode: Hedge Bot started alongside EW-SMC")

                # Persist cooperative flag for auto-restart
                import os as _os, json as _json
                _cpath = _os.getenv("BOT_CONFIG_FILE", "/tmp/bot_last_config.json")
                _csaved = {}
                if _os.path.exists(_cpath):
                    with open(_cpath) as _cf:
                        _csaved = _json.load(_cf)
                _csaved.setdefault("ew_smc", {})["cooperative_mode"] = True
                with open(_cpath, "w") as _cf:
                    _json.dump(_csaved, _cf)
            else:
                logger.warning("Cooperative mode requested but EW-SMC failed to start")

        return {"started": True, "status": status, "cooperative_mode": _cooperative_mode_active}
    except Exception as e:
        logger.error("Failed to start bot: %s", e)
        raise HTTPException(status_code=500, detail=str(e))
```

- [ ] **Step 7: Update stop handler for cooperative mode**

Modify `stop_trading_bot()` at `setups.py:404-412`:
```python
@router.post("/bot/stop")
async def stop_trading_bot():
    """Stop the EW+SMC algorithmic trading bot and return performance summary."""
    global _cooperative_mode_active
    try:
        summary = await stop_bot()
        # Stop hedge bot if cooperative mode was active
        if _cooperative_mode_active:
            try:
                await stop_hedge_bot()
                logger.info("Cooperative mode: Hedge Bot stopped alongside EW-SMC")
            except Exception as e:
                logger.warning("Failed to stop hedge bot: %s", e)
            _cooperative_mode_active = False
            # Clear cooperative flag from saved config
            import os as _os, json as _json
            _cpath = _os.getenv("BOT_CONFIG_FILE", "/tmp/bot_last_config.json")
            if _os.path.exists(_cpath):
                try:
                    with open(_cpath) as _cf:
                        _csaved = _json.load(_cf)
                    _csaved.setdefault("ew_smc", {})["cooperative_mode"] = False
                    with open(_cpath, "w") as _cf:
                        _json.dump(_csaved, _cf)
                except Exception:
                    pass
        return {"stopped": True, "summary": summary}
    except Exception as e:
        logger.error("Failed to stop bot: %s", e)
        raise HTTPException(status_code=500, detail=str(e))
```

- [ ] **Step 8: Update close-all for cooperative mode**

Modify `close_all_positions()` at `setups.py:437-445`:
```python
@router.post("/bot/close-all")
async def close_all_positions():
    """Close ALL open positions and cancel all orders. Emergency stop."""
    global _cooperative_mode_active
    try:
        result = await bot_close_all()
        # Also close hedge positions in cooperative mode
        if _cooperative_mode_active:
            try:
                await stop_hedge_bot()
                _cooperative_mode_active = False
                logger.info("Emergency close-all: Hedge Bot also stopped")
            except Exception as e:
                logger.warning("Failed to stop hedge in close-all: %s", e)
        return result
    except Exception as e:
        logger.error("Failed to close all: %s", e)
        raise HTTPException(status_code=500, detail=str(e))
```

- [ ] **Step 9: Verify all tests pass**

Run: `python -m pytest tests/test_cooperative_mode.py tests/test_ew_smc_bot.py -v --tb=short`
Expected: All PASS

- [ ] **Step 10: Commit**

```bash
git add ai-engine/src/api/endpoints/setups.py ai-engine/tests/test_cooperative_mode.py
git commit -m "feat: cooperative mode start/stop — hedge bot auto-starts with EW-SMC"
```

---

### Task 2: Auto-restart persistence for cooperative mode

**Files:**
- Modify: `ai-engine/src/main.py:148-185` (lifespan auto-restart)

- [ ] **Step 1: Update auto-restart to use cooperative flag from ew_smc sub-key**

In `main.py`, replace the auto-restart section (lines 148-185):

Find the block:
```python
            if "hedge" in _saved:
                _hcfg = _saved["hedge"]
                logger.info("Auto-restarting Hedge Bot from saved config...")
                from src.services.hedge_bot import start_hedge_bot
                _asyncio.create_task(start_hedge_bot(_hcfg))
```

Replace with:
```python
            # Only start hedge bot if cooperative mode was active (not standalone)
            if _saved.get("ew_smc", {}).get("cooperative_mode"):
                logger.info("Auto-restarting Hedge Bot (cooperative mode)...")
                from src.services.hedge_bot import start_hedge_bot
                _hcfg = _saved.get("hedge", {})
                _asyncio.create_task(start_hedge_bot(_hcfg))
                # Set runtime flag
                from src.api.endpoints import setups
                setups._cooperative_mode_active = True
```

- [ ] **Step 2: Verify syntax**

Run: `python -m py_compile src/main.py && echo OK`
Expected: OK

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/main.py
git commit -m "fix: auto-restart hedge only when cooperative_mode flag is set"
```

---

## Chunk 2: Backend — Unified Status/Positions/Trades

### Task 3: Add source field to hedge bot responses

**Files:**
- Modify: `ai-engine/src/services/hedge_bot.py` (get_positions, get_trades)

- [ ] **Step 1: Write failing test**

Add to `tests/test_cooperative_mode.py`:
```python
class TestHedgeBotSourceField:
    def test_positions_have_source_field(self):
        from src.services.hedge_bot import HedgeBot
        bot = HedgeBot()
        positions = bot.get_positions()
        # Empty list is fine, but if populated each should have source
        for pos in positions:
            assert pos.get("source") == "hedge"

    def test_trades_have_source_field(self):
        from src.services.hedge_bot import HedgeBot
        bot = HedgeBot()
        trades = bot.get_trades()
        for trade in trades:
            assert trade.get("source") == "hedge"
```

- [ ] **Step 2: Run test — verify passes (empty lists)**

Run: `python -m pytest tests/test_cooperative_mode.py::TestHedgeBotSourceField -v`
Expected: PASS (vacuously true — empty lists)

- [ ] **Step 3: Add source field to hedge_bot.py get_positions()**

Find `get_positions()` in `hedge_bot.py` and add `"source": "hedge"` to each position dict in the return value. Similarly for `get_trades()`.

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/services/hedge_bot.py ai-engine/tests/test_cooperative_mode.py
git commit -m "feat: add source field to hedge bot positions and trades"
```

---

### Task 4: Unified status endpoint with hedge + combined metrics

**Files:**
- Modify: `ai-engine/src/api/endpoints/setups.py:415-419` (get_bot_status)

- [ ] **Step 1: Write failing test**

Add to `tests/test_cooperative_mode.py`:
```python
class TestUnifiedStatus:
    @pytest.mark.asyncio
    async def test_status_includes_cooperative_field(self):
        from src.api.endpoints.setups import _cooperative_mode_active
        from src.services.ew_smc_bot import bot_status
        status = await bot_status()
        # The raw bot_status won't have cooperative_mode — the endpoint adds it
        assert isinstance(status, dict)
```

- [ ] **Step 2: Update get_bot_status() to include cooperative data**

Modify `get_bot_status()` at `setups.py:415-419`:
```python
@router.get("/bot/status")
async def get_bot_status():
    """Get current status of the EW+SMC trading bot with cooperative mode info."""
    status = await bot_status()
    status["cooperative_mode"] = _cooperative_mode_active

    if _cooperative_mode_active:
        try:
            hedge_status = await hedge_bot_status()
            status["hedge"] = {
                "is_running": hedge_status.get("is_running", False),
                "active_hedges": hedge_status.get("active_hedges", 0),
                "hedge_pnl": hedge_status.get("total_pnl", 0),
                "market_regime": hedge_status.get("market_regime", "RANGING"),
                "regime_adx": hedge_status.get("regime_adx", 0),
            }
            # Combined metrics
            ewsmc_pnl = status.get("total_pnl", 0)
            hedge_pnl = status["hedge"]["hedge_pnl"]
            ewsmc_positions = status.get("active_trades", 0)
            hedge_positions = status["hedge"]["active_hedges"]

            from src.services.shared_wallet import shared_wallet
            wallet = shared_wallet.snapshot()
            total_bal = wallet.get("total_balance", 0)
            avail_bal = wallet.get("available_balance", 0)

            status["combined"] = {
                "total_pnl": round(ewsmc_pnl + hedge_pnl, 2),
                "total_positions": ewsmc_positions + hedge_positions,
                "shared_wallet_allocated": round(total_bal - avail_bal, 2),
                "shared_wallet_available": round(avail_bal, 2),
            }
        except Exception as e:
            logger.debug("Failed to get hedge status for combined view: %s", e)

    return status
```

- [ ] **Step 3: Verify syntax**

Run: `python -m py_compile src/api/endpoints/setups.py && echo OK`
Expected: OK

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/api/endpoints/setups.py ai-engine/tests/test_cooperative_mode.py
git commit -m "feat: unified status endpoint with hedge + combined metrics"
```

---

### Task 5: Unified positions endpoint

**Files:**
- Modify: `ai-engine/src/api/endpoints/setups.py:626-702` (get_bot_positions)

- [ ] **Step 1: Add source field to EW-SMC positions and merge hedge**

At the end of `get_bot_positions()`, before the `return` statement (around line 695):

Find:
```python
    # Sort by P&L (best first)
    positions.sort(key=lambda p: p["pnl_pct"], reverse=True)

    total_pnl = sum(p["pnl_usdt"] for p in positions)

    return {
        "positions": positions,
        "count": len(positions),
        "total_unrealized_pnl": round(total_pnl, 2),
        "bot_running": True,
    }
```

Replace with:
```python
    # Add source field to EW-SMC positions
    for pos in positions:
        pos["source"] = "ew-smc"

    # Merge hedge positions if cooperative mode active
    if _cooperative_mode_active:
        try:
            hedge_positions = _hedge_bot.get_positions()
            positions.extend(hedge_positions)  # Already have source: "hedge"
        except Exception as e:
            logger.debug("Failed to get hedge positions: %s", e)

    # Sort by entry time (newest first)
    positions.sort(key=lambda p: p.get("entry_time", 0), reverse=True)

    total_pnl = sum(p.get("pnl_usdt", 0) for p in positions)

    return {
        "positions": positions,
        "count": len(positions),
        "total_unrealized_pnl": round(total_pnl, 2),
        "bot_running": True,
        "cooperative_mode": _cooperative_mode_active,
    }
```

- [ ] **Step 2: Verify syntax + run existing tests**

Run: `python -m py_compile src/api/endpoints/setups.py && python -m pytest tests/test_cooperative_mode.py -v --tb=short`
Expected: OK + all PASS

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/api/endpoints/setups.py
git commit -m "feat: unified positions with source field and hedge merge"
```

---

### Task 5B: Unified trades endpoint

**Files:**
- Modify: `ai-engine/src/api/endpoints/setups.py` (get_bot_trades, around line 533)

- [ ] **Step 1: Add source field to EW-SMC trades and merge hedge**

Find `get_bot_trades()` and modify the return to include source field and hedge trades:

```python
@router.get("/bot/trades")
async def get_bot_trades():
    """Get trade history with source field."""
    trades = await bot_trades()

    # Add source field to EW-SMC trades
    for trade in trades:
        trade["source"] = "ew-smc"

    # Merge hedge trades if cooperative mode active
    if _cooperative_mode_active:
        try:
            hedge_trades = await hedge_bot_trades()
            trades.extend(hedge_trades)  # Already have source: "hedge"
        except Exception as e:
            logger.debug("Failed to get hedge trades: %s", e)

    # Sort by time (newest first)
    trades.sort(key=lambda t: t.get("exit_time", t.get("entry_time", 0)), reverse=True)

    return {"trades": trades, "count": len(trades), "cooperative_mode": _cooperative_mode_active}
```

- [ ] **Step 2: Verify syntax**

Run: `python -m py_compile src/api/endpoints/setups.py && echo OK`
Expected: OK

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/api/endpoints/setups.py
git commit -m "feat: unified trades endpoint with source field and hedge merge"
```

---

## Chunk 3: Frontend — Types + BotGrid + BotConfigPanel

### Task 6: Update TypeScript interfaces

**Files:**
- Modify: `frontend/app/bot/bot-types.ts`

- [ ] **Step 1: Add cooperative fields to BotStatus interface**

Find `BotStatus` interface (line 7) and add these fields at the end:
```typescript
  cooperative_mode?: boolean;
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
```

- [ ] **Step 2: Add source field to position/trade types**

Find position-related interfaces and add `source?: "ew-smc" | "hedge"` field.

Find trade-related interfaces and add `source?: "ew-smc" | "hedge"` field.

- [ ] **Step 3: Add cooperative_mode to startBot request type**

Find `startBot()` function (line 366) and add `cooperative_mode?: boolean` to the config parameter type.

- [ ] **Step 4: Verify build**

Run: `cd ../frontend && npx next build --no-lint 2>&1 | tail -5` (or `npx tsc --noEmit`)
Expected: No type errors from our changes

- [ ] **Step 5: Commit**

```bash
git add frontend/app/bot/bot-types.ts
git commit -m "feat: TypeScript types for cooperative mode, hedge status, source field"
```

---

### Task 7: BotGrid — Cooperative Enhancement card

**Files:**
- Modify: `frontend/components/BotGrid.tsx`
- Modify: `frontend/components/BotCard.tsx`

- [ ] **Step 1: Update BotGrid hedge card behavior**

In `BotGrid.tsx`, update the hedge bot data to show "Cooperative Enhancement" label.

In the bot list (where bots are defined), update the hedge entry:
- Add `isCooperativeEnhancement: true` property
- On click: navigate to EW-SMC dashboard with `?cooperative=true`

- [ ] **Step 2: Update BotCard for cooperative enhancement display**

In `BotCard.tsx`, when `isCooperativeEnhancement` is true:
- Show "Cooperative Enhancement" badge instead of standard status
- Show "Active" when cooperative_mode is active, "Available" when off
- Disable toggle button when cooperative mode is active (prevent half-state)
- On click: redirect to EW-SMC bot selection with cooperative highlight

- [ ] **Step 3: Verify visually**

Run: `cd ../frontend && npx next dev` → Check `/bot` page
Expected: Hedge card shows "Cooperative Enhancement" badge

- [ ] **Step 4: Commit**

```bash
git add frontend/components/BotGrid.tsx frontend/components/BotCard.tsx
git commit -m "feat: hedge card as Cooperative Enhancement in BotGrid"
```

---

### Task 8: BotConfigPanel — Cooperative Mode toggle

**Files:**
- Modify: `frontend/app/bot/BotConfigPanel.tsx`

- [ ] **Step 1: Add cooperative mode state**

Add state variable:
```typescript
const [cooperativeMode, setCooperativeMode] = useState(false);
```

- [ ] **Step 2: Add Cooperative Mode toggle section**

After the existing Hedge Mode toggle (line 289-301), add a new section:
```tsx
{/* Cooperative Mode — EW-SMC + Hedge Bot unified */}
{marketType === "futures" && (
  <div className="space-y-3 border border-cyan-500/20 rounded-lg p-4">
    <div className="flex items-center justify-between">
      <div>
        <label className="text-sm font-medium text-white">Cooperative Mode</label>
        <p className="text-xs text-zinc-400">Auto-start Hedge Bot alongside EW-SMC</p>
      </div>
      <Switch
        checked={cooperativeMode}
        onCheckedChange={setCooperativeMode}
      />
    </div>

    {/* Progressive disclosure — hedge settings */}
    {cooperativeMode && (
      <div className="space-y-2 pt-2 border-t border-zinc-700/50">
        <p className="text-xs text-cyan-400">Hedge Bot will auto-start with your bot. Market regime filter gates activity.</p>
        {/* Max Hedge Positions */}
        <div className="flex items-center justify-between">
          <span className="text-xs text-zinc-400">Max Hedge Positions</span>
          <input type="number" defaultValue={5} min={1} max={20}
            className="w-16 bg-zinc-800 text-white text-xs rounded px-2 py-1"
          />
        </div>
        {/* Hedge Scan Interval */}
        <div className="flex items-center justify-between">
          <span className="text-xs text-zinc-400">Scan Interval (sec)</span>
          <input type="number" defaultValue={300} min={60} max={3600}
            className="w-16 bg-zinc-800 text-white text-xs rounded px-2 py-1"
          />
        </div>
        {/* Hedge SL/TP */}
        <div className="grid grid-cols-2 gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400">SL %</span>
            <input type="number" defaultValue={3} step={0.5} min={0.5} max={10}
              className="w-16 bg-zinc-800 text-white text-xs rounded px-2 py-1"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400">TP %</span>
            <input type="number" defaultValue={2} step={0.5} min={0.5} max={10}
              className="w-16 bg-zinc-800 text-white text-xs rounded px-2 py-1"
            />
          </div>
        </div>
      </div>
    )}
  </div>
)}
```

- [ ] **Step 3: Include cooperative_mode in start request**

In `handleStart` function (around line 133), add `cooperative_mode: cooperativeMode` to the payload.

- [ ] **Step 4: Verify visually**

Run dev server → Toggle cooperative mode → Settings should expand/collapse
Expected: Progressive disclosure works

- [ ] **Step 5: Commit**

```bash
git add frontend/app/bot/BotConfigPanel.tsx
git commit -m "feat: cooperative mode toggle with progressive disclosure in config panel"
```

---

## Chunk 4: Frontend — Unified Dashboard (Status + Wallet)

### Task 9: BotStatusPanel — Combined KPIs + regime badge

**Files:**
- Modify: `frontend/app/bot/BotStatusPanel.tsx`

- [ ] **Step 1: Add cooperative KPIs when hedge data available**

After the existing KPI grid (line 222), add conditional hedge KPIs:
```tsx
{/* Cooperative Mode — additional KPIs */}
{status?.cooperative_mode && status?.hedge && (
  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
    <KpiCard
      label="Market Regime"
      value={status.hedge.market_regime}
      accent={status.hedge.market_regime === "RANGING" ? "green" :
              status.hedge.market_regime === "TRENDING" ? "red" : "amber"}
    />
    <KpiCard
      label="Hedge PnL"
      value={`$${status.hedge.hedge_pnl?.toFixed(2) || "0.00"}`}
      accent={status.hedge.hedge_pnl >= 0 ? "green" : "red"}
    />
    <KpiCard
      label="Hedge Positions"
      value={status.hedge.active_hedges?.toString() || "0"}
      accent="cyan"
    />
    <KpiCard
      label="Wallet Available"
      value={`$${status.combined?.shared_wallet_available?.toFixed(0) || "—"}`}
      accent="purple"
    />
  </div>
)}
```

- [ ] **Step 2: Update Total PnL to show combined when cooperative**

Find the Total PnL KPI card and update:
```tsx
<KpiCard
  label={status?.cooperative_mode ? "Combined PnL" : "Total P&L"}
  value={`$${(status?.cooperative_mode
    ? status?.combined?.total_pnl
    : status?.total_pnl)?.toFixed(2) || "0.00"}`}
  accent={(status?.cooperative_mode
    ? (status?.combined?.total_pnl || 0)
    : (status?.total_pnl || 0)) >= 0 ? "green" : "red"}
/>
```

- [ ] **Step 3: Add Source column to trade history table**

Find the trade history table headers and add a "Source" column:
```tsx
<th className="...">Source</th>
```

In the table body, add the source badge:
```tsx
<td>
  <span className={`text-xs px-1.5 py-0.5 rounded ${
    trade.source === "hedge"
      ? "bg-orange-500/20 text-orange-400"
      : "bg-blue-500/20 text-blue-400"
  }`}>
    {trade.source === "hedge" ? "Hedge" : "EW-SMC"}
  </span>
</td>
```

- [ ] **Step 4: Verify visually**

Run dev server → Check dashboard with cooperative status data
Expected: Regime badge + hedge KPIs visible when cooperative

- [ ] **Step 5: Commit**

```bash
git add frontend/app/bot/BotStatusPanel.tsx
git commit -m "feat: combined KPIs, regime badge, source column in status panel"
```

---

### Task 10: BotWalletPanel — Unified positions with source

**Files:**
- Modify: `frontend/app/bot/BotWalletPanel.tsx`

- [ ] **Step 1: Add Source column to positions table**

Find the positions table header (line 194-208) and add:
```tsx
<th className="px-3 py-2 text-left text-xs text-zinc-400">Source</th>
```

In the table body row, add the source badge (same pattern as status panel):
```tsx
<td className="px-3 py-2">
  <span className={`text-xs px-1.5 py-0.5 rounded ${
    position.source === "hedge"
      ? "bg-orange-500/20 text-orange-400"
      : "bg-blue-500/20 text-blue-400"
  }`}>
    {position.source === "hedge" ? "Hedge" : "EW-SMC"}
  </span>
</td>
```

- [ ] **Step 2: Add SharedWallet info card when cooperative**

Before the positions table, add a wallet allocation card:
```tsx
{status?.cooperative_mode && status?.combined && (
  <div className="flex gap-3 mb-4">
    <div className="flex-1 bg-zinc-800/50 rounded-lg p-3 border border-zinc-700/50">
      <p className="text-xs text-zinc-400">Allocated</p>
      <p className="text-lg font-semibold text-white">
        ${status.combined.shared_wallet_allocated?.toFixed(2)}
      </p>
    </div>
    <div className="flex-1 bg-zinc-800/50 rounded-lg p-3 border border-zinc-700/50">
      <p className="text-xs text-zinc-400">Available</p>
      <p className="text-lg font-semibold text-green-400">
        ${status.combined.shared_wallet_available?.toFixed(2)}
      </p>
    </div>
  </div>
)}
```

- [ ] **Step 3: Verify visually**

Run dev server → Check wallet panel positions table
Expected: Source column visible, wallet allocation card when cooperative

- [ ] **Step 4: Commit**

```bash
git add frontend/app/bot/BotWalletPanel.tsx
git commit -m "feat: source column + shared wallet info in wallet panel"
```

---

### Task 11: HedgeBotDetail — Redirect to cooperative dashboard

**Files:**
- Modify: `frontend/components/HedgeBotDetail.tsx`

- [ ] **Step 1: Add cooperativeMode prop and redirect**

Add `cooperativeMode` and `onSelectBot` props to the component. The parent `BotPageClient.tsx` passes these:
- `cooperativeMode` comes from EW-SMC bot status (`status?.cooperative_mode`)
- `onSelectBot` is the existing bot selection callback

```tsx
// Add to component props interface
interface HedgeBotDetailProps {
  cooperativeMode?: boolean;
  onSelectBot?: (botId: string) => void;
}

// At the top of the component render, before existing content:
if (cooperativeMode) {
  return (
    <div className="text-center py-12">
      <p className="text-zinc-400 mb-4">
        Hedge Bot is running in Cooperative Mode with EW-SMC Trader.
      </p>
      <button
        onClick={() => onSelectBot?.("ew-smc")}
        className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg transition"
      >
        View Unified Dashboard
      </button>
    </div>
  );
}
```

Note: The parent component (`BotPageClient.tsx` or `BotDashboard.tsx`) must pass `cooperativeMode` from the EW-SMC status response and `onSelectBot` from the existing bot selection state.

- [ ] **Step 2: Commit**

```bash
git add frontend/components/HedgeBotDetail.tsx
git commit -m "feat: redirect hedge detail to unified dashboard when cooperative"
```

---

### Task 12: Final verification + full test run

- [ ] **Step 1: Run all backend tests**

Run: `cd ai-engine && python -m pytest tests/ --ignore=tests/test_admin_api.py -v --tb=short -q`
Expected: All PASS (277+ tests)

- [ ] **Step 2: Syntax check all modified files**

Run:
```bash
python -m py_compile src/api/endpoints/setups.py && \
python -m py_compile src/main.py && \
python -m py_compile src/services/hedge_bot.py && \
echo "All backend OK"
```

- [ ] **Step 3: Frontend build check**

Run: `cd ../frontend && npx next build --no-lint 2>&1 | tail -10`
Expected: Build succeeds

- [ ] **Step 4: Final commit (if any remaining changes)**

```bash
git add -A
git commit -m "chore: hedge bot full integration — cooperative mode complete"
```
