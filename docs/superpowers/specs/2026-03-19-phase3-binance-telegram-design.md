# Phase 3: Binance Demo Account + Telegram Bot Integration

**Date:** 2026-03-19
**Status:** Approved (Rev 2 — C1/C2/C3 resolved)
**Author:** Claude + User consensus
**Phase:** 3 of 5

---

## Problem

1. No frontend toggle for demo/live mode — users can't switch between testnet and production
2. No visual indicator that the system is running in demo mode
3. Telegram bot works standalone but doesn't send alerts for sealed orders, reconciliation fixes, or agent failures
4. No Telegram connection status shown on frontend

## Solution

1. Demo/Live toggle on /bot settings with config propagation to AI Engine
2. DemoModeBanner visible across all trading pages
3. Telegram alert handlers for seal, reconciliation, and agent failure events
4. Telegram status badge on bot dashboard

---

## 1. Demo/Live Mode Toggle

### Frontend Toggle
Add to `/bot` settings section:

```
┌─ Trading Mode ──────────────────────┐
│ ◉ DEMO (Testnet)  ○ LIVE           │
│ ⚡ No real funds at risk             │
│                                      │
│ [Switch to LIVE requires API keys]  │
└──────────────────────────────────────┘
```

### Config Propagation
Toggle sends `POST /api/bot?action=config`:
```json
{ "binance_testnet": false }
```

AI Engine's `config.py` already has `binance_testnet: bool = True` — the bot restart applies the new setting.

### Safety Gate (C2 FIX: server-side admin check)
Switching to LIVE requires:
1. **Frontend**: Admin role check + confirmation modal
2. **Server-side (CRITICAL)**: `setups.py` config endpoint must verify admin role before applying `binance_testnet=false`. Add guard:
```python
# In /bot/config PATCH handler:
if "binance_testnet" in new_config and new_config["binance_testnet"] is False:
    # Require admin — reject if not admin
    if not is_admin_request(request):
        return JSONResponse({"error": "Admin required for LIVE mode"}, status_code=403)
```
3. AI Engine validates `BINANCE_TRADE_API_KEY` and `BINANCE_TRADE_API_SECRET` are set on restart

### W3 FIX: isDemo fallback
`isDemo` should be `undefined` (banner hidden) when bot is stopped, not default to `true`:
```typescript
const isDemo = botStatus?.config?.binance_testnet; // undefined when no status
// Banner only shows when isDemo === true, hidden when undefined
```

---

## 2. DemoModeBanner

### Component
Shown on all trading pages when `isDemo = true`:

```
┌──────────────────────────────────────────────────────────┐
│ ⚡ DEMO MODE — Binance Testnet. No real funds at risk.   │
└──────────────────────────────────────────────────────────┘
```

- Yellow/amber styling, compact, dismissible per session
- Position: below PortfolioSummaryBar, above page content

### Data Source
`TradingContext.isDemo` derived from `botStatus.config?.binance_testnet ?? true`

---

## 3. Telegram Alert Handlers

### Current State
`telegram_bot.py` (886 lines) handles 12 commands via long-polling. No event-driven alerts.

### New: Message Bus Listeners
Register event handlers in the bot's startup:

```python
# In telegram_bot startup, after message_bus is available:
message_bus.subscribe("order.sealed", self._on_order_sealed)
message_bus.subscribe("reconciliation.fix_applied", self._on_reconciliation_fix)
message_bus.subscribe("signal.all_agents_failed", self._on_agents_failed)
message_bus.subscribe("signal.approved", self._on_signal_approved)
```

### Alert Formats

**order.sealed:**
```
🔒 Position Sealed
Symbol: BTCUSDT LONG
Entry: $42,500.00
SL: $41,800.00 (-1.65%)
TP1: $43,200.00 (+1.65%)
TP2: $44,100.00 (+3.76%)
Sealed by: consensus
```

**reconciliation.fix_applied:**
```
⚠️ Reconciliation Fix
Symbol: BTCUSDT
Action: MISSING_ORDER_PLACED
Detail: SL re-placed at $41,800
```

**signal.all_agents_failed:**
```
🚨 Agent Failure Alert
Symbol: BTCUSDT
Failed agents: AlphaScout, RiskSentinel
Reason: No analysis available — check AI Engine logs
```

**signal.approved:**
```
✅ Signal Approved
Symbol: BTCUSDT LONG
Confidence: 78%
Entry: $42,500 | SL: $41,800 | TP1: $43,200
R:R: 2.15
```

### Implementation (C1 FIX: no class — use module-level functions)

`telegram_bot.py` is function-based, NOT a class. Alert handlers are module-level async functions calling the existing `_send(chat_id, text)` helper:

```python
async def _on_order_sealed(event):
    if not settings.telegram_chat_id:
        return
    data = event.payload if hasattr(event, 'payload') else event
    text = f"🔒 <b>Position Sealed</b>\n..."
    await _send(settings.telegram_chat_id, text)
```

Subscriptions registered in `start_telegram_bot()` (C3 FIX):
```python
def start_telegram_bot(message_bus=None):
    # ... existing polling task creation ...
    # Register alert handlers if message_bus available
    if message_bus:
        message_bus.subscribe("order.sealed", _on_order_sealed)
        message_bus.subscribe("reconciliation.fix_applied", _on_reconciliation_fix)
        message_bus.subscribe("signal.all_agents_failed", _on_agents_failed)
        message_bus.subscribe("signal.approved", _on_signal_approved)
```

W1 FIX: Add topic constants to message_bus.py:
```python
TOPIC_ORDER_SEALED = "order.sealed"
TOPIC_RECONCILIATION_FIX = "reconciliation.fix_applied"
TOPIC_AGENTS_FAILED = "signal.all_agents_failed"
```

W2 FIX: Reconciliation burst batching — use 5-second accumulation buffer:
```python
_reconciliation_buffer = []
_reconciliation_flush_task = None

async def _on_reconciliation_fix(event):
    _reconciliation_buffer.append(event)
    if not _reconciliation_flush_task:
        _reconciliation_flush_task = asyncio.create_task(_flush_reconciliation_buffer())

async def _flush_reconciliation_buffer():
    await asyncio.sleep(5)  # 5-second accumulation window
    count = len(_reconciliation_buffer)
    text = f"⚠️ Reconciliation: {count} fix(es) applied"
    await _send(settings.telegram_chat_id, text)
    _reconciliation_buffer.clear()
    _reconciliation_flush_task = None
```

---

## 4. Telegram Status Badge

### On /bot Dashboard
Show Telegram connection status:

```
Telegram: Connected ✅ | @ukeytr
```

or

```
Telegram: Not configured ⚠️
```

### Data Source
`botStatus.telegram_connected` — add to bot status response. AI Engine checks if `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are set.

---

## 5. File Changes

### New Files
- `frontend/components/DemoModeBanner.tsx` — demo mode indicator

### Modified Files
- `frontend/contexts/TradingContext.tsx` — add `isDemo` derived state
- `frontend/app/bot/` — demo toggle UI + Telegram status badge
- `ai-engine/src/services/telegram_bot.py` — add event alert handlers
- `ai-engine/src/api/endpoints/setups.py` — add `telegram_connected` to bot status response

### Protected
- `backend/**` — TelegramSignalService already functional, no changes
- `ai-engine/src/config.py` — already has `binance_testnet` toggle

---

## 6. Edge Cases

- **No Telegram token**: Badge shows "Not configured", alerts silently skipped
- **Telegram rate limit**: Bot already handles message splitting (>4096 chars). Alerts are short — no issue
- **LIVE mode without API keys**: AI Engine rejects start, frontend shows error
- **Demo → Live switch mid-trade**: Confirmation warns "existing demo positions will remain on testnet"
- **Multiple alert burst**: Reconciliation may fire many fixes in one cycle — batch into single message with count
