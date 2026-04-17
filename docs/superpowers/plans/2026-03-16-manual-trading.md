# Manual Trading from Web UI — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable manual position open/close/partial-close from u2algo.com/bot with auto SL/TP, forwarding orders to Binance.

**Architecture:** 3 new methods on `EWSMCBot` class + 3 FastAPI endpoints + frontend API proxy + React UI. Reuses existing `BinanceTradingClient`, `_replace_orders_for_trade()`, `_reanalyze_position()`. Manual trades join `active_trades` and are managed by verify loop.

**Tech Stack:** Python 3.11 (FastAPI), TypeScript (Next.js 14), React

**Spec:** `docs/superpowers/specs/2026-03-16-manual-trading-design.md`

---

## File Map

| File | Change | Responsibility |
|------|--------|---------------|
| `ai-engine/src/services/ew_smc_bot.py` | Add 3 methods | `manual_open_trade()`, `close_trade()`, `close_partial()` |
| `ai-engine/src/api/endpoints/setups.py` | Add 3 endpoints | POST `/bot/manual-order`, `/bot/close-position`, `/bot/close-partial` |
| `frontend/app/api/bot/route.ts` | Add 3 proxy cases | Forward to backend |
| `frontend/app/bot/BotDashboard.tsx` | Add UI | New Order form + Close/Partial buttons |

---

## Chunk 1: Backend — Bot Methods

### Task 1: `manual_open_trade()` on EWSMCBot

**Files:**
- Modify: `ai-engine/src/services/ew_smc_bot.py`

- [ ] **Step 1: Add manual_open_trade method**

Add after `_execute_trade()` method (around line 3100). This method handles both market and limit orders, auto SL/TP via analysis or fallback.

```python
async def manual_open_trade(
    self, symbol: str, direction: str, amount_usdt: float,
    entry_price: float | None = None,
    stop_loss: float | None = None,
    take_profit: float | None = None,
) -> dict:
    """Open a manual trade from the web UI.

    - entry_price=None → MARKET order (immediate fill)
    - entry_price set → LIMIT order (added to pending_orders)
    - stop_loss/take_profit=None → bot auto-calculates via EW+SMC analysis
    """
    if not self._trading_client:
        raise Exception("Trading client not initialized")
    if not self.state.is_running:
        raise Exception("Bot must be running")

    # Resolve symbol (USDT vs USDC by volume)
    symbol = await self._resolve_best_pair(symbol)

    # Set leverage + margin type for futures
    if self._trading_client.market_type == "futures" and self.config.leverage >= 1:
        try:
            await self._trading_client.set_margin_type(symbol, "ISOLATED")
        except Exception:
            pass  # Already set
        await self._trading_client.set_leverage(symbol, self.config.leverage)

    info = await self._trading_client.get_exchange_info(symbol)
    side = "BUY" if direction.upper() == "LONG" else "SELL"
    pos_side = direction.upper() if (self.config.hedge_mode and self.config.market_type == "futures") else ""

    # Calculate quantity
    if entry_price is None:
        ticker = await self._trading_client.get_mark_price(symbol)
        if ticker <= 0:
            raise Exception(f"Cannot get price for {symbol}")
        calc_price = ticker
    else:
        calc_price = entry_price

    effective_usdt = amount_usdt * max(1, self.config.leverage)
    qty = self._trading_client.round_quantity(effective_usdt / calc_price, info)
    if qty <= 0:
        raise Exception(f"Quantity too small for {symbol}")

    self._trade_counter += 1
    trade_id = f"MANUAL_{self._trade_counter}_{symbol}_{int(time.time())}"

    # ── LIMIT ORDER → pending ──
    if entry_price is not None:
        rounded_price = self._trading_client.round_price(entry_price, info)
        order = await self._trading_client.create_limit_order(
            symbol=symbol, side=side, quantity=qty,
            price=rounded_price, position_side=pos_side or None,
        )
        order_id = order.get("orderId", 0)

        pending = PendingOrder(
            order_id=order_id, symbol=symbol, direction=direction.upper(),
            entry_price=rounded_price, stop_loss=stop_loss or 0,
            take_profit_1=take_profit or 0, take_profit_2=0, take_profit_3=0,
            position_size_usdt=amount_usdt, quantity=qty,
            setup_type="manual", confidence=1.0, score=100,
            timeframe="1h", created_at=time.time(),
            position_side=pos_side,
        )
        self.state.pending_orders.append(pending)
        self.save_state()
        logger.info("MANUAL LIMIT order: %s %s %s qty=%.6f price=%.4f",
                     trade_id, direction, symbol, qty, rounded_price)
        return {
            "ok": True, "trade_id": trade_id, "symbol": symbol,
            "direction": direction.upper(), "order_type": "LIMIT",
            "entry_price": rounded_price, "quantity": qty,
            "status": "PENDING",
        }

    # ── MARKET ORDER → immediate fill ──
    order = await self._trading_client.create_market_order(
        symbol=symbol, side=side, quantity=qty,
        position_side=pos_side or None,
    )
    order_status = order.get("status", "")
    if order_status not in ("FILLED", "PARTIALLY_FILLED"):
        raise Exception(f"Market order not filled: {order_status}")

    # Extract fill price
    fills = order.get("fills", [])
    if fills:
        total_qty = sum(float(f["qty"]) for f in fills)
        total_cost = sum(float(f["price"]) * float(f["qty"]) for f in fills)
        actual_price = total_cost / total_qty if total_qty else calc_price
        actual_qty = total_qty
    else:
        actual_price = float(order.get("avgPrice", 0)) or calc_price
        actual_qty = float(order.get("executedQty", 0)) or qty

    trade = ActiveTrade(
        trade_id=trade_id, symbol=symbol, direction=direction.upper(),
        entry_price=actual_price, stop_loss=stop_loss or 0,
        take_profit_1=take_profit or 0, take_profit_2=0, take_profit_3=0,
        position_size_usdt=round(amount_usdt, 2),
        setup_type="manual", confidence=1.0, score=100,
        entry_time=time.time(), status="open",
        order_id=order.get("orderId", 0), quantity=actual_qty,
        position_side=pos_side, timeframe="1h",
    )
    trade.entries = [TradeEntry(
        timeframe="1h", entry_price=actual_price,
        quantity=actual_qty, stop_loss=stop_loss or 0,
        take_profit=take_profit or 0, entry_time=time.time(),
    )]

    self.state.active_trades.append(trade)
    self.state.daily_trades += 1
    self.save_state()

    # ── Auto SL/TP ──
    sl_auto = stop_loss is None
    tp_auto = take_profit is None
    sl_side = "SELL" if direction.upper() == "LONG" else "BUY"
    _pos_side = pos_side or None

    if sl_auto or tp_auto:
        # Try EW+SMC analysis first
        analysis_ok = await self._reanalyze_position(
            trade, actual_qty, sl_side, _pos_side, info, time.time(),
        )
        # If analysis didn't set SL/TP, use fallback percentages
        if not analysis_ok or trade.stop_loss <= 0:
            if direction.upper() == "LONG":
                trade.stop_loss = trade.stop_loss or actual_price * 0.97
                trade.take_profit_1 = trade.take_profit_1 or actual_price * 1.04
            else:
                trade.stop_loss = trade.stop_loss or actual_price * 1.03
                trade.take_profit_1 = trade.take_profit_1 or actual_price * 0.96
        # If user provided one but not the other, keep user's value
        if not sl_auto:
            trade.stop_loss = stop_loss
        if not tp_auto:
            trade.take_profit_1 = take_profit
    else:
        trade.stop_loss = stop_loss
        trade.take_profit_1 = take_profit

    # Place SL/TP orders
    await self._replace_orders_for_trade(
        trade, actual_qty, sl_side, _pos_side, info, time.time(),
    )

    # Persist to DB
    try:
        await self._save_trade_to_db(trade)
    except Exception as e:
        logger.warning("DB persist failed for manual %s: %s", symbol, e)

    # Telegram alert
    try:
        de = "📈" if direction.upper() == "LONG" else "📉"
        await send_alert(
            f"{de} <b>MANUAL {direction.upper()} {symbol}</b>\n"
            f"Entry: <code>${actual_price:,.4f}</code>\n"
            f"Size: <code>{actual_qty:.4f} (${amount_usdt:,.2f})</code>\n"
            f"SL: <code>${trade.stop_loss:,.4f}</code> {'(auto)' if sl_auto else ''}\n"
            f"TP: <code>${trade.take_profit_1:,.4f}</code> {'(auto)' if tp_auto else ''}"
        )
    except Exception:
        pass

    self.save_state()
    return {
        "ok": True, "trade_id": trade_id, "symbol": symbol,
        "direction": direction.upper(), "order_type": "MARKET",
        "entry_price": actual_price, "quantity": actual_qty,
        "stop_loss": trade.stop_loss, "take_profit_1": trade.take_profit_1,
        "sl_auto": sl_auto, "tp_auto": tp_auto,
    }
```

- [ ] **Step 2: Verify syntax**

Run: `python -m py_compile ai-engine/src/services/ew_smc_bot.py`

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/services/ew_smc_bot.py
git commit -m "feat: add manual_open_trade() to EWSMCBot"
```

---

### Task 2: `close_trade()` and `close_partial()` on EWSMCBot

**Files:**
- Modify: `ai-engine/src/services/ew_smc_bot.py`

- [ ] **Step 1: Add close_trade method**

Add after `manual_open_trade()`:

```python
async def close_trade(self, symbol: str, position_side: str = "") -> dict:
    """Close an entire position via market order. Cancel all SL/TP."""
    if not self._trading_client:
        raise Exception("Trading client not initialized")

    # Find matching trade
    trade = next(
        (t for t in self.state.active_trades
         if t.symbol == symbol and t.status in ("open", "tp1_hit", "tp2_hit")
         and (not position_side or t.position_side == position_side)),
        None,
    )
    if not trade:
        raise Exception(f"No open position for {symbol}")

    info = await self._trading_client.get_exchange_info(symbol)
    close_side = "SELL" if trade.direction == "LONG" else "BUY"
    pos_side = trade.position_side or None
    qty = self._trading_client.round_quantity(trade.quantity, info)

    # Cancel all SL/TP orders first
    try:
        if pos_side and self.config.hedge_mode:
            await self._trading_client.cancel_orders_for_position_side(symbol, pos_side)
        else:
            await self._trading_client.cancel_all_symbol_orders(symbol)
    except Exception as e:
        logger.warning("Cancel orders failed for %s: %s", symbol, e)

    # Place market close order
    order = await self._trading_client.create_market_order(
        symbol=symbol, side=close_side, quantity=qty,
        position_side=pos_side,
    )

    fill_price = float(order.get("avgPrice", 0))
    if not fill_price:
        fills = order.get("fills", [])
        if fills:
            total_cost = sum(float(f["price"]) * float(f["qty"]) for f in fills)
            total_qty = sum(float(f["qty"]) for f in fills)
            fill_price = total_cost / total_qty if total_qty else trade.entry_price
        else:
            fill_price = trade.entry_price

    # Update trade
    trade.exit_price = fill_price
    trade.exit_time = time.time()
    trade.status = "closed"
    self._calculate_pnl(trade)

    self.state.active_trades.remove(trade)
    self.state.closed_trades.append(trade)
    self._update_portfolio(trade)
    self.save_state()

    # Telegram
    try:
        pnl_icon = "🟢" if trade.pnl_usdt >= 0 else "🔴"
        await send_alert(
            f"{pnl_icon} <b>MANUAL CLOSE {trade.direction} {symbol}</b>\n"
            f"Entry: <code>${trade.entry_price:,.4f}</code> → Exit: <code>${fill_price:,.4f}</code>\n"
            f"P&L: <code>${trade.pnl_usdt:+,.2f} ({trade.pnl_pct:+.2f}%)</code>"
        )
    except Exception:
        pass

    return {
        "ok": True, "symbol": symbol,
        "exit_price": fill_price,
        "pnl_usdt": round(trade.pnl_usdt, 2),
        "pnl_pct": round(trade.pnl_pct, 2),
    }
```

- [ ] **Step 2: Add close_partial method**

```python
async def close_partial(self, symbol: str, percent: int, position_side: str = "") -> dict:
    """Close a percentage of a position. Update SL/TP for remaining qty."""
    if not self._trading_client:
        raise Exception("Trading client not initialized")
    if percent not in (25, 50, 75):
        raise Exception("Percent must be 25, 50, or 75")

    trade = next(
        (t for t in self.state.active_trades
         if t.symbol == symbol and t.status in ("open", "tp1_hit", "tp2_hit")
         and (not position_side or t.position_side == position_side)),
        None,
    )
    if not trade:
        raise Exception(f"No open position for {symbol}")

    info = await self._trading_client.get_exchange_info(symbol)
    close_side = "SELL" if trade.direction == "LONG" else "BUY"
    pos_side = trade.position_side or None

    close_qty = self._trading_client.round_quantity(trade.quantity * percent / 100, info)
    if close_qty <= 0:
        raise Exception("Close quantity too small")

    # Place partial close market order
    order = await self._trading_client.create_market_order(
        symbol=symbol, side=close_side, quantity=close_qty,
        position_side=pos_side,
    )

    if order.get("status") not in ("FILLED", "PARTIALLY_FILLED"):
        raise Exception(f"Partial close not filled: {order.get('status')}")

    filled_qty = float(order.get("executedQty", close_qty))
    trade.quantity -= filled_qty
    remaining_qty = self._trading_client.round_quantity(trade.quantity, info)

    # Update SL/TP orders for remaining quantity
    if remaining_qty > 0:
        sl_side = close_side  # Same side for SL/TP
        await self._replace_orders_for_trade(
            trade, remaining_qty, sl_side, pos_side, info, time.time(),
        )
    else:
        trade.status = "closed"
        trade.exit_time = time.time()

    self.save_state()

    try:
        await send_alert(
            f"📊 <b>PARTIAL CLOSE {trade.direction} {symbol} ({percent}%)</b>\n"
            f"Closed: <code>{filled_qty:.4f}</code> | Remaining: <code>{remaining_qty:.4f}</code>"
        )
    except Exception:
        pass

    return {
        "ok": True, "symbol": symbol,
        "closed_quantity": filled_qty,
        "remaining_quantity": remaining_qty,
        "percent": percent,
    }
```

- [ ] **Step 3: Verify syntax**

Run: `python -m py_compile ai-engine/src/services/ew_smc_bot.py`

- [ ] **Step 4: Commit**

```bash
git add ai-engine/src/services/ew_smc_bot.py
git commit -m "feat: add close_trade() and close_partial() to EWSMCBot"
```

---

## Chunk 2: Backend — API Endpoints

### Task 3: Three new POST endpoints in setups.py

**Files:**
- Modify: `ai-engine/src/api/endpoints/setups.py`

Add after the existing `close-all` endpoint (around line 356).

- [ ] **Step 1: Add ManualOrderRequest model and 3 endpoints**

```python
class ManualOrderRequest(BaseModel):
    """Request to open a manual trade."""
    symbol: str
    direction: str = Field(pattern="^(LONG|SHORT)$")
    amount_usdt: float = Field(ge=10, le=100000)
    entry_price: float | None = None
    stop_loss: float | None = None
    take_profit: float | None = None


class ClosePositionRequest(BaseModel):
    """Request to close a position."""
    symbol: str
    position_side: str = ""


class ClosePartialRequest(BaseModel):
    """Request to partially close a position."""
    symbol: str
    position_side: str = ""
    percent: int = Field(ge=25, le=75)


@router.post("/bot/manual-order")
async def manual_order(req: ManualOrderRequest):
    """Open a manual trade — market or limit, with optional auto SL/TP."""
    from src.services.ew_smc_bot import _bot_instance

    if not _bot_instance:
        raise HTTPException(status_code=400, detail="Bot not initialized")

    try:
        result = await _bot_instance.manual_open_trade(
            symbol=req.symbol,
            direction=req.direction,
            amount_usdt=req.amount_usdt,
            entry_price=req.entry_price,
            stop_loss=req.stop_loss,
            take_profit=req.take_profit,
        )
        return result
    except Exception as e:
        logger.error("Manual order failed: %s", e)
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/bot/close-position")
async def close_position(req: ClosePositionRequest):
    """Close an entire position via market order."""
    from src.services.ew_smc_bot import _bot_instance

    if not _bot_instance:
        raise HTTPException(status_code=400, detail="Bot not initialized")

    try:
        result = await _bot_instance.close_trade(
            symbol=req.symbol,
            position_side=req.position_side,
        )
        return result
    except Exception as e:
        logger.error("Close position failed: %s", e)
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/bot/close-partial")
async def close_partial(req: ClosePartialRequest):
    """Partially close a position by percentage."""
    from src.services.ew_smc_bot import _bot_instance

    if not _bot_instance:
        raise HTTPException(status_code=400, detail="Bot not initialized")

    try:
        result = await _bot_instance.close_partial(
            symbol=req.symbol,
            percent=req.percent,
            position_side=req.position_side,
        )
        return result
    except Exception as e:
        logger.error("Close partial failed: %s", e)
        raise HTTPException(status_code=400, detail=str(e))
```

- [ ] **Step 2: Verify syntax**

Run: `python -m py_compile ai-engine/src/api/endpoints/setups.py`

- [ ] **Step 3: Commit**

```bash
git add ai-engine/src/api/endpoints/setups.py
git commit -m "feat: add manual-order, close-position, close-partial endpoints"
```

---

## Chunk 3: Frontend — API Proxy + UI

### Task 4: Add 3 proxy cases to route.ts

**Files:**
- Modify: `frontend/app/api/bot/route.ts`

- [ ] **Step 1: Add cases to POST handler switch**

In the `POST` handler's switch statement (around line 205), add before the `default` case:

```typescript
    case "manual-order":
      path = `${postBotPrefix}/manual-order`;
      break;
    case "close-position":
      path = `${postBotPrefix}/close-position`;
      break;
    case "close-partial":
      path = `${postBotPrefix}/close-partial`;
      break;
```

- [ ] **Step 2: Commit**

```bash
git add frontend/app/api/bot/route.ts
git commit -m "feat: add manual trading proxy routes"
```

---

### Task 5: New Order Form + Close Buttons in BotDashboard.tsx

**Files:**
- Modify: `frontend/app/bot/BotDashboard.tsx`

- [ ] **Step 1: Add state variables for manual order form**

After existing state declarations (around line 620):

```typescript
// Manual order form
const [showOrderForm, setShowOrderForm] = useState(false);
const [orderSymbol, setOrderSymbol] = useState("BTCUSDT");
const [orderDirection, setOrderDirection] = useState<"LONG" | "SHORT">("LONG");
const [orderAmount, setOrderAmount] = useState("");
const [orderEntry, setOrderEntry] = useState("");
const [orderSL, setOrderSL] = useState("");
const [orderTP, setOrderTP] = useState("");
const [orderSubmitting, setOrderSubmitting] = useState(false);
const [orderResult, setOrderResult] = useState<string | null>(null);
// Close position
const [closingSymbol, setClosingSymbol] = useState<string | null>(null);
const [closeConfirm, setCloseConfirm] = useState<{ symbol: string; side: string } | null>(null);
```

- [ ] **Step 2: Add submitManualOrder function**

```typescript
const submitManualOrder = async () => {
  setOrderSubmitting(true);
  setOrderResult(null);
  try {
    const body: Record<string, unknown> = {
      symbol: orderSymbol,
      direction: orderDirection,
      amount_usdt: parseFloat(orderAmount),
    };
    if (orderEntry) body.entry_price = parseFloat(orderEntry);
    if (orderSL) body.stop_loss = parseFloat(orderSL);
    if (orderTP) body.take_profit = parseFloat(orderTP);

    const res = await fetch("/api/bot?action=manual-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (data.ok) {
      setOrderResult(`✅ ${data.direction} ${data.symbol} @ $${data.entry_price?.toFixed(2)} qty=${data.quantity}`);
      setOrderAmount(""); setOrderEntry(""); setOrderSL(""); setOrderTP("");
      refresh();
    } else {
      setOrderResult(`❌ ${data.detail || data.error || "Failed"}`);
    }
  } catch (e) {
    setOrderResult(`❌ ${e}`);
  } finally {
    setOrderSubmitting(false);
  }
};

const closePosition = async (symbol: string, positionSide: string) => {
  setClosingSymbol(symbol);
  try {
    const res = await fetch("/api/bot?action=close-position", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol, position_side: positionSide }),
    });
    const data = await res.json();
    if (data.ok) {
      setOrderResult(`✅ Closed ${symbol} — P&L: $${data.pnl_usdt?.toFixed(2)}`);
    } else {
      setOrderResult(`❌ ${data.detail || "Failed"}`);
    }
    refresh();
  } catch (e) {
    setOrderResult(`❌ ${e}`);
  } finally {
    setClosingSymbol(null);
    setCloseConfirm(null);
  }
};

const closePartial = async (symbol: string, positionSide: string, percent: number) => {
  setClosingSymbol(symbol);
  try {
    const res = await fetch("/api/bot?action=close-partial", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol, position_side: positionSide, percent }),
    });
    const data = await res.json();
    if (data.ok) {
      setOrderResult(`✅ Closed ${percent}% of ${symbol} — remaining: ${data.remaining_quantity}`);
    } else {
      setOrderResult(`❌ ${data.detail || "Failed"}`);
    }
    refresh();
  } catch (e) {
    setOrderResult(`❌ ${e}`);
  } finally {
    setClosingSymbol(null);
  }
};
```

- [ ] **Step 3: Add New Order form UI to positions tab**

At the top of `tab === "positions"` block, before Asset Balances:

```tsx
{/* New Order Form */}
<div className="bg-[#0d1117] rounded-xl border border-[#00f0ff]/15 overflow-hidden">
  <button
    onClick={() => setShowOrderForm(!showOrderForm)}
    className="w-full px-4 py-3 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
  >
    <h2 className="text-sm font-bold text-[#00f0ff] font-display">New Order</h2>
    <span className="text-[10px] text-slate-500">{showOrderForm ? "▼" : "▶"}</span>
  </button>

  {showOrderForm && (
    <div className="px-4 pb-4 space-y-3 border-t border-white/[0.04]">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
        {/* Symbol */}
        <div>
          <label className="text-[9px] text-slate-600 uppercase tracking-widest">Symbol</label>
          <select
            value={orderSymbol}
            onChange={(e) => setOrderSymbol(e.target.value)}
            className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-xs font-mono-nums text-white"
          >
            {(status?.symbols || ["BTCUSDT", "ETHUSDT", "SOLUSDT"]).map((s) => (
              <option key={s} value={s}>{s.replace("USDT", "")}</option>
            ))}
          </select>
        </div>

        {/* Direction */}
        <div>
          <label className="text-[9px] text-slate-600 uppercase tracking-widest">Direction</label>
          <div className="flex gap-1 mt-1">
            <button
              onClick={() => setOrderDirection("LONG")}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors ${
                orderDirection === "LONG" ? "bg-[#00ff88]/20 text-[#00ff88] border border-[#00ff88]/30" : "bg-white/[0.04] text-slate-500 border border-white/[0.08]"
              }`}
            >LONG</button>
            <button
              onClick={() => setOrderDirection("SHORT")}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors ${
                orderDirection === "SHORT" ? "bg-[#ff3366]/20 text-[#ff3366] border border-[#ff3366]/30" : "bg-white/[0.04] text-slate-500 border border-white/[0.08]"
              }`}
            >SHORT</button>
          </div>
        </div>

        {/* Amount USDT */}
        <div>
          <label className="text-[9px] text-slate-600 uppercase tracking-widest">Amount (USDT)</label>
          <input
            type="number" value={orderAmount} onChange={(e) => setOrderAmount(e.target.value)}
            placeholder="500" min="10"
            className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-xs font-mono-nums text-white placeholder:text-slate-700"
          />
        </div>

        {/* Entry Price */}
        <div>
          <label className="text-[9px] text-slate-600 uppercase tracking-widest">Entry Price</label>
          <input
            type="number" value={orderEntry} onChange={(e) => setOrderEntry(e.target.value)}
            placeholder="Market Price"
            className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-xs font-mono-nums text-white placeholder:text-slate-700"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {/* Stop Loss */}
        <div>
          <label className="text-[9px] text-slate-600 uppercase tracking-widest">Stop Loss</label>
          <input
            type="number" value={orderSL} onChange={(e) => setOrderSL(e.target.value)}
            placeholder="Auto (bot)"
            className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-xs font-mono-nums text-white placeholder:text-slate-700"
          />
        </div>

        {/* Take Profit */}
        <div>
          <label className="text-[9px] text-slate-600 uppercase tracking-widest">Take Profit</label>
          <input
            type="number" value={orderTP} onChange={(e) => setOrderTP(e.target.value)}
            placeholder="Auto (bot)"
            className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-xs font-mono-nums text-white placeholder:text-slate-700"
          />
        </div>

        {/* Submit */}
        <div className="flex items-end">
          <button
            onClick={submitManualOrder}
            disabled={orderSubmitting || !orderAmount}
            className={`w-full py-2 rounded-lg text-xs font-bold transition-all ${
              orderDirection === "LONG"
                ? "bg-[#00ff88]/20 text-[#00ff88] hover:bg-[#00ff88]/30 border border-[#00ff88]/30"
                : "bg-[#ff3366]/20 text-[#ff3366] hover:bg-[#ff3366]/30 border border-[#ff3366]/30"
            } disabled:opacity-30`}
          >
            {orderSubmitting ? "Placing..." : `Open ${orderDirection}`}
          </button>
        </div>
      </div>

      {orderResult && (
        <div className={`text-xs px-3 py-2 rounded-lg ${orderResult.startsWith("✅") ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>
          {orderResult}
        </div>
      )}
    </div>
  )}
</div>
```

- [ ] **Step 4: Add Actions column to positions tables**

In the overview positions table header (around line 1014), add after the Lev column:
```tsx
<th className="px-4 py-2.5 text-right">Actions</th>
```

In each position row (overview table), add after the leverage cell:
```tsx
<td className="px-4 py-2.5 text-right">
  <div className="flex items-center justify-end gap-1">
    <button
      onClick={() => setCloseConfirm({ symbol: p.symbol, side: p.side })}
      disabled={closingSymbol === p.symbol}
      className="text-[9px] font-bold px-2 py-1 rounded bg-[#ff3366]/10 text-[#ff3366] hover:bg-[#ff3366]/20 transition-colors disabled:opacity-30"
    >
      {closingSymbol === p.symbol ? "..." : "Close"}
    </button>
    <div className="relative group">
      <button className="text-[9px] text-slate-500 hover:text-white px-1 py-1">⋯</button>
      <div className="hidden group-hover:block absolute right-0 top-full z-10 bg-[#1a1f2e] border border-white/[0.08] rounded-lg shadow-xl py-1 min-w-[100px]">
        {[25, 50, 75].map((pct) => (
          <button key={pct} onClick={() => closePartial(p.symbol, p.side, pct)}
            className="block w-full text-left px-3 py-1.5 text-[10px] text-slate-400 hover:text-white hover:bg-white/[0.04]">
            Close {pct}%
          </button>
        ))}
      </div>
    </div>
  </div>
</td>
```

Do the same for the full positions table (Positions tab).

- [ ] **Step 5: Add close confirmation modal**

At the end of the component, before the final closing tags:

```tsx
{/* Close Confirmation Modal */}
{closeConfirm && (
  <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center" onClick={() => setCloseConfirm(null)}>
    <div className="bg-[#0d1117] border border-white/[0.08] rounded-xl p-6 max-w-sm mx-4" onClick={(e) => e.stopPropagation()}>
      <h3 className="text-sm font-bold mb-3">Close Position</h3>
      <p className="text-xs text-slate-400 mb-4">
        Close entire <span className="text-white font-bold">{closeConfirm.symbol}</span>{" "}
        <span className={closeConfirm.side === "LONG" ? "text-[#00ff88]" : "text-[#ff3366]"}>{closeConfirm.side}</span> position?
      </p>
      <div className="flex gap-2">
        <button onClick={() => setCloseConfirm(null)} className="flex-1 py-2 rounded-lg text-xs bg-white/[0.04] text-slate-400 hover:bg-white/[0.08]">Cancel</button>
        <button onClick={() => closePosition(closeConfirm.symbol, closeConfirm.side)}
          className="flex-1 py-2 rounded-lg text-xs font-bold bg-[#ff3366]/20 text-[#ff3366] hover:bg-[#ff3366]/30">
          Close Position
        </button>
      </div>
    </div>
  </div>
)}
```

- [ ] **Step 6: Commit**

```bash
git add frontend/app/bot/BotDashboard.tsx
git commit -m "feat: add manual order form + close/partial buttons to dashboard"
```

---

## Verification

1. **Syntax check:**
   ```bash
   python -m py_compile ai-engine/src/services/ew_smc_bot.py
   python -m py_compile ai-engine/src/api/endpoints/setups.py
   ```

2. **Manual test flow:**
   - Start bot → go to `/bot` → Positions tab
   - Click "New Order" → fill BTCUSDT LONG $100 → submit
   - Verify: position appears, SL/TP auto-set, Telegram alert sent
   - Click "Close" on position → confirm → verify closed
   - Open new position → click "..." → "Close 50%" → verify partial close + SL/TP updated
   - Open with manual SL/TP values → verify user values used (not auto)
   - Open with entry price (limit) → verify pending order created
