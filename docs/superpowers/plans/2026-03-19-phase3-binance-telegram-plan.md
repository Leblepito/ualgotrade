# Phase 3: Binance Demo + Telegram — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add demo/live mode toggle, DemoModeBanner, Telegram alert handlers for seal/reconciliation events, and Telegram status badge.

**Architecture:** Frontend toggle → AI Engine config update → DemoModeBanner from TradingContext. Telegram alerts via message_bus.subscribe() in start_telegram_bot(). No backend .NET changes.

**Tech Stack:** Python 3.12 (FastAPI, asyncio), Next.js 16, React 19, TypeScript

**Spec:** `docs/superpowers/specs/2026-03-19-phase3-binance-telegram-design.md`

---

## Chunk 1: Telegram Alert Handlers

### Task 1: Add topic constants to message_bus.py

**Files:**
- Modify: `ai-engine/src/services/message_bus.py`

- [ ] **Step 1: Read the file, find existing TOPIC_* constants**
- [ ] **Step 2: Add new constants**

```python
TOPIC_ORDER_SEALED = "order.sealed"
TOPIC_RECONCILIATION_FIX = "reconciliation.fix_applied"
TOPIC_AGENTS_FAILED = "signal.all_agents_failed"
```

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/services/message_bus.py
git commit -m "feat(bus): add topic constants for seal/reconciliation/agent events"
```

---

### Task 2: Add alert handlers to telegram_bot.py

**Files:**
- Modify: `ai-engine/src/services/telegram_bot.py`

- [ ] **Step 1: Read the file — find start_telegram_bot() and _send() function**
- [ ] **Step 2: Add alert handler functions (module-level, NOT class methods)**

After existing helper functions, add:

```python
async def _on_order_sealed(event):
    """Alert when orders are sealed after consensus."""
    if not settings.telegram_chat_id:
        return
    data = event.payload if hasattr(event, 'payload') else (event if isinstance(event, dict) else {})
    symbol = data.get("symbol", "?")
    sl = data.get("sl", 0)
    tp1 = data.get("tp1", 0)
    tp2 = data.get("tp2", 0)
    text = (
        f"🔒 <b>Position Sealed</b>\n"
        f"Symbol: {symbol}\n"
        f"SL: ${sl:,.2f} | TP1: ${tp1:,.2f} | TP2: ${tp2:,.2f}\n"
        f"Sealed by: consensus"
    )
    try:
        await _send(settings.telegram_chat_id, text)
    except Exception as e:
        logger.warning(f"Telegram seal alert failed: {e}")


async def _on_signal_approved(event):
    """Alert when a signal is approved by consensus."""
    if not settings.telegram_chat_id:
        return
    data = event.payload if hasattr(event, 'payload') else (event if isinstance(event, dict) else {})
    symbol = data.get("symbol", "?")
    direction = data.get("direction", "?")
    confidence = data.get("confidence", 0)
    text = (
        f"✅ <b>Signal Approved</b>\n"
        f"Symbol: {symbol} {direction}\n"
        f"Confidence: {confidence:.0%}"
    )
    try:
        await _send(settings.telegram_chat_id, text)
    except Exception as e:
        logger.warning(f"Telegram signal alert failed: {e}")


_reconciliation_buffer: list = []
_reconciliation_flush_task = None


async def _on_reconciliation_fix(event):
    """Buffer reconciliation fixes and flush as batch after 5 seconds."""
    global _reconciliation_flush_task
    _reconciliation_buffer.append(event)
    if _reconciliation_flush_task is None:
        _reconciliation_flush_task = asyncio.create_task(_flush_reconciliation_buffer())


async def _flush_reconciliation_buffer():
    """Send batched reconciliation fixes after 5-second window."""
    global _reconciliation_flush_task
    await asyncio.sleep(5)
    if not settings.telegram_chat_id or not _reconciliation_buffer:
        _reconciliation_buffer.clear()
        _reconciliation_flush_task = None
        return
    count = len(_reconciliation_buffer)
    text = f"⚠️ <b>Reconciliation</b>\n{count} fix(es) applied in last cycle"
    try:
        await _send(settings.telegram_chat_id, text)
    except Exception as e:
        logger.warning(f"Telegram reconciliation alert failed: {e}")
    _reconciliation_buffer.clear()
    _reconciliation_flush_task = None


async def _on_agents_failed(event):
    """Alert when all agents fail for a symbol."""
    if not settings.telegram_chat_id:
        return
    data = event.payload if hasattr(event, 'payload') else (event if isinstance(event, dict) else {})
    symbol = data.get("symbol", "?")
    failed = data.get("failed_agents", [])
    text = (
        f"🚨 <b>Agent Failure</b>\n"
        f"Symbol: {symbol}\n"
        f"Failed: {', '.join(failed) if failed else 'unknown'}\n"
        f"Check AI Engine logs"
    )
    try:
        await _send(settings.telegram_chat_id, text)
    except Exception as e:
        logger.warning(f"Telegram agent failure alert failed: {e}")
```

- [ ] **Step 3: Modify start_telegram_bot() to accept message_bus and subscribe**

Find `start_telegram_bot()` and add `message_bus=None` parameter:

```python
def start_telegram_bot(message_bus=None):
    # ... existing code ...
    # Register alert handlers
    if message_bus:
        message_bus.subscribe("order.sealed", _on_order_sealed)
        message_bus.subscribe("reconciliation.fix_applied", _on_reconciliation_fix)
        message_bus.subscribe("signal.all_agents_failed", _on_agents_failed)
        message_bus.subscribe("signal.approved", _on_signal_approved)
        logger.info("Telegram alert handlers registered on message bus")
```

- [ ] **Step 4: Update start_telegram_bot() call in main.py to pass message_bus**

Find where `start_telegram_bot()` is called in `ai-engine/src/main.py` and pass the message bus instance.

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/telegram_bot.py ai-engine/src/main.py
git commit -m "feat(telegram): add seal/reconciliation/agent alert handlers via message bus"
```

---

## Chunk 2: Frontend — DemoModeBanner + Toggle + Telegram Badge

### Task 3: Create DemoModeBanner + add isDemo to TradingContext

**Files:**
- Create: `frontend/components/DemoModeBanner.tsx`
- Modify: `frontend/contexts/TradingContext.tsx`

- [ ] **Step 1: Add isDemo to TradingContext**

In TradingContext.tsx, add to the interface and provider:

```typescript
// In TradingContextValue interface:
isDemo: boolean | undefined;

// In TradingProvider:
const isDemo = botStatus?.config?.binance_testnet;

// Add to value memo:
isDemo,
```

- [ ] **Step 2: Create DemoModeBanner**

```typescript
"use client";

import { useTradingContext } from "@/contexts/TradingContext";
import { useState } from "react";

export function DemoModeBanner() {
  const { isDemo } = useTradingContext();
  const [dismissed, setDismissed] = useState(false);

  if (isDemo !== true || dismissed) return null;

  return (
    <div className="flex items-center justify-between px-4 py-1.5 bg-amber-500/10 border-b border-amber-500/20 text-xs text-amber-400">
      <span>⚡ DEMO MODE — Binance Testnet. No real funds at risk.</span>
      <button onClick={() => setDismissed(true)} className="text-amber-600 hover:text-amber-400 ml-2">✕</button>
    </div>
  );
}
```

- [ ] **Step 3: Add DemoModeBanner to root layout or trading pages**

Import in layout.tsx or add to PortfolioSummaryBar area:

```typescript
import { DemoModeBanner } from "@/components/DemoModeBanner";
// Add above PortfolioSummaryBar or as first child in TradingProvider
```

- [ ] **Step 4: Commit**

```bash
git add frontend/components/DemoModeBanner.tsx frontend/contexts/TradingContext.tsx frontend/app/layout.tsx
git commit -m "feat(ui): add DemoModeBanner and isDemo state to TradingContext"
```

---

### Task 4: Demo/Live toggle on /bot page

**Files:**
- Modify: `frontend/app/bot/` (main bot page or settings component)

- [ ] **Step 1: Read the bot page — find settings/config section**
- [ ] **Step 2: Add Demo/Live toggle**

```typescript
const { isDemo, botStatus } = useTradingContext();

<div className="rounded-lg border border-white/10 p-3">
  <h3 className="text-sm font-semibold text-white mb-2">Trading Mode</h3>
  <div className="flex gap-2">
    <button
      className={`px-3 py-1.5 rounded text-xs ${isDemo ? "bg-amber-500/20 text-amber-400 border border-amber-500/30" : "bg-white/5 text-slate-400"}`}
      onClick={() => handleModeSwitch(true)}
    >
      DEMO (Testnet)
    </button>
    <button
      className={`px-3 py-1.5 rounded text-xs ${!isDemo ? "bg-red-500/20 text-red-400 border border-red-500/30" : "bg-white/5 text-slate-400"}`}
      onClick={() => handleModeSwitch(false)}
    >
      LIVE
    </button>
  </div>
</div>
```

handleModeSwitch for LIVE shows confirmation modal + calls `POST /api/bot?action=config` with `{ binance_testnet: false }`.

- [ ] **Step 3: Add Telegram status badge**

```typescript
const telegramConnected = botStatus?.telegram_connected;

<div className="text-xs text-slate-400">
  Telegram: {telegramConnected
    ? <span className="text-[#00ff88]">Connected ✅</span>
    : <span className="text-slate-500">Not configured</span>
  }
</div>
```

- [ ] **Step 4: Commit**

```bash
git add frontend/app/bot/
git commit -m "feat(bot): add demo/live toggle and Telegram status badge"
```

---

### Task 5: Add telegram_connected to bot status response

**Files:**
- Modify: `ai-engine/src/services/bot/orchestrator_core.py`

- [ ] **Step 1: Read get_status() method, find where status dict is built**
- [ ] **Step 2: Add telegram_connected field**

```python
# In get_status() response dict:
"telegram_connected": bool(settings.telegram_bot_token and settings.telegram_chat_id),
```

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/services/bot/orchestrator_core.py
git commit -m "feat(status): add telegram_connected to bot status response"
```

---

## Chunk 3: Admin Guard + Verification

### Task 6: Add admin guard for LIVE mode switch

**Files:**
- Modify: `ai-engine/src/api/endpoints/setups.py`

- [ ] **Step 1: Find the /bot/config PATCH endpoint**
- [ ] **Step 2: Add admin check before applying binance_testnet=false**

```python
# At top of config handler, after parsing new_config:
if "binance_testnet" in new_config and new_config.get("binance_testnet") is False:
    # Only admin can switch to LIVE
    # Check admin header or token (adapt to existing auth pattern)
    admin_header = request.headers.get("X-Admin-Token", "")
    if not admin_header:
        return JSONResponse({"error": "Admin authorization required for LIVE mode"}, status_code=403)
```

Adapt to whatever auth pattern exists in setups.py.

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/api/endpoints/setups.py
git commit -m "feat(security): add admin guard for LIVE mode switch"
```

---

### Task 7: Verify + push

- [ ] **Step 1: Run tests**

```bash
cd ai-engine && python -m pytest tests/test_order_seal.py tests/test_reconciliation.py tests/test_signal_team.py -v 2>&1 | tail -5
```

- [ ] **Step 2: Verify imports**

```bash
cd ai-engine && python -c "from src.services.telegram_bot import start_telegram_bot; print('OK')"
```

- [ ] **Step 3: Push**

```bash
git push origin main
```

---

## Dependency Graph

```
Task 1 (bus constants) → Task 2 (telegram handlers)
                                   ↓
Task 3 (DemoModeBanner + context) ──┤
Task 4 (bot toggle + badge) ────────┤──→ Task 7 (verify)
Task 5 (telegram_connected) ────────┤
Task 6 (admin guard) ──────────────┘
```

**Parallelizable:** Tasks 1+3 can start in parallel. Tasks 4+5+6 can run in parallel after 1+3.
