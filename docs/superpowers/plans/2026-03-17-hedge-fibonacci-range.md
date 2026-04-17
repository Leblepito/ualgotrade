# Hedge Bot Fibonacci Range Setup — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade hedge bot TP logic from fixed % to Fibonacci OTE levels. TP1=EQ(0.5), TP2=opposite OTE(0.705/0.295). TP1 hit → SL breakeven.

**Architecture:** Single file change (`hedge_bot.py`). Add tp2 fields to dataclass, Fib price calculation in `_open_hedge`, TP1 fill detection in `_reconcile_positions`. No dependency on EWSMCBot WS callbacks — self-contained.

**Tech Stack:** Python 3.14, Binance Futures Algo API

**Spec:** `docs/superpowers/specs/2026-03-17-hedge-range-fibonacci-design.md`

---

## Task 1: HedgePosition + HedgeBotConfig field additions

**Files:**
- Modify: `ai-engine/src/services/hedge_bot.py:31-63`

- [ ] **Step 1: Add fields to HedgePosition dataclass**

At line 31, update `HedgePosition`:
```python
class HedgePosition:
    trade_id: str
    symbol: str
    direction: str
    position_side: str
    entry_price: float
    quantity: float
    stop_loss: float
    take_profit: float       # TP1 (EQ level)
    take_profit_2: float = 0.0  # TP2 (opposite OTE)
    entry_time: float = 0.0
    status: str = "open"    # open, tp1_hit, closed
    pnl: float = 0.0
    sl_order_id: int = 0
    tp_order_id: int = 0
    tp2_order_id: int = 0   # TP2 order ID
    _original_qty: float = 0.0  # For TP1 fill detection
```

- [ ] **Step 2: Add Fibonacci config to HedgeBotConfig**

```python
class HedgeBotConfig:
    def __init__(self):
        # ... existing fields ...
        self.fib_ote_level = 0.705      # Fibonacci OTE (0.618-0.786 range)
        self.tp1_qty_pct = 60.0         # TP1 closes 60%
        self.tp2_qty_pct = 40.0         # TP2 closes 40%
```

- [ ] **Step 3: Verify syntax**

```bash
python -m py_compile ai-engine/src/services/hedge_bot.py
```

- [ ] **Step 4: Commit**

```bash
git commit -m "feat: add Fibonacci fields to HedgePosition + HedgeBotConfig"
```

---

## Task 2: Fibonacci TP calculation in _open_hedge

**Files:**
- Modify: `ai-engine/src/services/hedge_bot.py:393-495`

- [ ] **Step 1: Replace fixed % SL/TP with Fibonacci range levels**

In `_open_hedge()`, replace the SL/TP calculation block (lines ~408-418):

```python
# Current (REMOVE):
# if direction == "LONG":
#     sl = price * (1 - self.config.hedge_sl_pct / 100)
#     tp = price * (1 + self.config.hedge_tp_pct / 100)

# New — Fibonacci range levels:
sr = self._sr_cache.get(symbol)
if not sr:
    logger.warning("No S/R cache for %s — skipping hedge", symbol)
    return

support = sr["support"]
resistance = sr["resistance"]
range_size = resistance - support
eq = support + range_size * 0.5
atr = sr["atr"]

if direction == "LONG":
    sl = support - atr * 0.5
    tp1 = eq                                              # 0.5 level
    tp2 = support + range_size * self.config.fib_ote_level  # 0.705 level
    side = "BUY"
    position_side = "LONG"
else:
    sl = resistance + atr * 0.5
    tp1 = eq                                                          # 0.5 level
    tp2 = support + range_size * (1 - self.config.fib_ote_level)      # 0.295 level
    side = "SELL"
    position_side = "SHORT"
```

- [ ] **Step 2: Place 2 TP orders instead of 1**

Replace the single TP placement with split TP1 (60%) + TP2 (40%):

```python
# Calculate split quantities
tp1_qty = self._trading_client.round_quantity(fill_qty * self.config.tp1_qty_pct / 100, info)
tp2_qty = self._trading_client.round_quantity(fill_qty - tp1_qty, info)

# Create hedge position with both TPs
hedge = HedgePosition(
    trade_id=trade_id, symbol=symbol,
    direction=direction, position_side=position_side,
    entry_price=fill_price, quantity=fill_qty,
    stop_loss=self._trading_client.round_price(sl, info),
    take_profit=self._trading_client.round_price(tp1, info),
    take_profit_2=self._trading_client.round_price(tp2, info),
    entry_time=time.time(),
    _original_qty=fill_qty,
)

# Place SL (full qty)
sl_side = "SELL" if direction == "LONG" else "BUY"
try:
    sl_order = await self._trading_client.create_stop_loss_order(
        symbol=symbol, side=sl_side, quantity=fill_qty,
        stop_price=hedge.stop_loss, position_side=position_side,
    )
    hedge.sl_order_id = sl_order.get("algoId", sl_order.get("orderId", 0))
except Exception as e:
    logger.error("Hedge SL failed %s: %s", symbol, e)

# Place TP1 (60% qty at EQ)
try:
    tp1_order = await self._trading_client.create_take_profit_order(
        symbol=symbol, side=sl_side, quantity=tp1_qty,
        stop_price=hedge.take_profit, position_side=position_side,
    )
    hedge.tp_order_id = tp1_order.get("algoId", tp1_order.get("orderId", 0))
except Exception as e:
    logger.error("Hedge TP1 failed %s: %s", symbol, e)

# Place TP2 (40% qty at opposite OTE)
if tp2_qty > 0:
    try:
        tp2_order = await self._trading_client.create_take_profit_order(
            symbol=symbol, side=sl_side, quantity=tp2_qty,
            stop_price=hedge.take_profit_2, position_side=position_side,
        )
        hedge.tp2_order_id = tp2_order.get("algoId", tp2_order.get("orderId", 0))
    except Exception as e:
        logger.error("Hedge TP2 failed %s: %s", symbol, e)
```

- [ ] **Step 3: Update log message**

```python
logger.info(
    "HEDGE OPENED: %s %s qty=%.6f entry=$%.4f SL=$%.4f TP1=$%.4f(EQ) TP2=$%.4f(OTE)",
    direction, symbol, fill_qty, fill_price, hedge.stop_loss, hedge.take_profit, hedge.take_profit_2,
)
```

- [ ] **Step 4: Verify syntax + tests**

```bash
python -m py_compile ai-engine/src/services/hedge_bot.py
cd ai-engine && python -m pytest tests/ --tb=short
```
Expected: 70/70 PASS

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: Fibonacci TP1(EQ) + TP2(OTE) in hedge bot _open_hedge"
```

---

## Task 3: TP1 fill detection + SL breakeven in _reconcile_positions

**Files:**
- Modify: `ai-engine/src/services/hedge_bot.py:519-557`

- [ ] **Step 1: Add TP1 fill detection to _reconcile_positions**

After the stale position check (line ~536), add qty-based TP1 detection:

```python
async def _reconcile_positions(self):
    """Check Binance positions. Detect TP1 fill → move SL to breakeven."""
    if not self._trading_client:
        return

    try:
        positions = await self._trading_client.get_positions()
        live_map = {}
        for p in positions:
            ps = p.get("position_side", p.get("positionSide", ""))
            live_map[(p["symbol"], ps)] = p

        stale = []
        for h in self.active_hedges:
            if h.status not in ("open", "tp1_hit"):
                continue
            key = (h.symbol, h.position_side)
            pos = live_map.get(key)

            if not pos:
                # Position gone — mark closed
                stale.append(h)
                continue

            pos_qty = abs(float(pos.get("position_amt", 0)))
            if pos_qty == 0:
                stale.append(h)
                continue

            # TP1 fill detection: qty dropped >40% from original
            if h.status == "open" and h._original_qty > 0:
                if pos_qty < h._original_qty * 0.55:
                    # TP1 filled — move SL to breakeven
                    h.status = "tp1_hit"
                    logger.info("[hedge] %s %s TP1 hit — moving SL to breakeven", h.direction, h.symbol)

                    # Cancel old SL
                    if h.sl_order_id:
                        try:
                            await self._trading_client.cancel_order(h.symbol, h.sl_order_id)
                        except Exception:
                            pass

                    # Place new SL at breakeven
                    try:
                        info = await self._trading_client.get_exchange_info(h.symbol)
                        be_price = h.entry_price * (1.001 if h.direction == "LONG" else 0.999)
                        be_price = self._trading_client.round_price(be_price, info)
                        sl_side = "SELL" if h.direction == "LONG" else "BUY"
                        remaining_qty = self._trading_client.round_quantity(pos_qty, info)

                        sl_order = await self._trading_client.create_stop_loss_order(
                            symbol=h.symbol, side=sl_side, quantity=remaining_qty,
                            stop_price=be_price, position_side=h.position_side,
                        )
                        h.sl_order_id = sl_order.get("algoId", sl_order.get("orderId", 0))
                        h.stop_loss = be_price
                        logger.info("[hedge] %s SL moved to breakeven $%.4f", h.symbol, be_price)
                    except Exception as e:
                        logger.error("[hedge] Failed to move SL to BE for %s: %s", h.symbol, e)

            # Sync quantity
            h.quantity = pos_qty

        # Close stale hedges
        for h in stale:
            h.status = "closed"
            try:
                klines = await self._fetch_klines(h.symbol, "1m", 1)
                if klines:
                    current_price = float(klines[-1][4])
                    if h.direction == "LONG":
                        h.pnl = (current_price - h.entry_price) * h.quantity
                    else:
                        h.pnl = (h.entry_price - current_price) * h.quantity
                    self.total_pnl += h.pnl
            except Exception:
                pass
            self.active_hedges.remove(h)
            self.closed_hedges.append(h)
            logger.info("[hedge] Closed: %s %s pnl=%.4f", h.direction, h.symbol, h.pnl)

    except Exception as e:
        logger.warning("Hedge reconciliation failed: %s", e)
```

- [ ] **Step 2: Verify syntax + tests**

```bash
python -m py_compile ai-engine/src/services/hedge_bot.py
cd ai-engine && python -m pytest tests/ --tb=short
```
Expected: 70/70 PASS

- [ ] **Step 3: Commit**

```bash
git commit -m "feat: hedge bot TP1 fill detection + SL breakeven in reconcile"
```

---

## Task 4: Telegram alert for hedge trades

**Files:**
- Modify: `ai-engine/src/services/hedge_bot.py`

- [ ] **Step 1: Add Telegram alert after hedge open**

After `self.active_hedges.append(hedge)`:

```python
try:
    from src.services.telegram_notifier import send_alert
    _range_pct = sr.get("range_pct", 0)
    await send_alert(
        f"🛡️ <b>HEDGE {direction} {symbol}</b>\n"
        f"━━━━━━━━━━━━━━━━━━━\n"
        f"<b>Strategy:</b> <code>Fibonacci Range</code>\n"
        f"<b>Range:</b> <code>${support:,.4f} - ${resistance:,.4f} ({_range_pct}%)</code>\n"
        f"Entry: <code>${fill_price:,.4f}</code>\n"
        f"Size: <code>{fill_qty:.4f} (${fill_qty * fill_price:,.2f})</code>\n"
        f"━━━━━━━━━━━━━━━━━━━\n"
        f"SL: <code>${hedge.stop_loss:,.4f}</code> (S/R - ATR×0.5)\n"
        f"TP1: <code>${hedge.take_profit:,.4f}</code> (EQ 0.5) — 60%\n"
        f"TP2: <code>${hedge.take_profit_2:,.4f}</code> (OTE {self.config.fib_ote_level}) — 40%\n"
        f"━━━━━━━━━━━━━━━━━━━\n"
        f"Orders: <code>1 SL + 2 TP = 3</code>"
    )
except Exception:
    pass
```

- [ ] **Step 2: Verify syntax + tests**

```bash
python -m py_compile ai-engine/src/services/hedge_bot.py
cd ai-engine && python -m pytest tests/ --tb=short
```

- [ ] **Step 3: Commit + push + deploy**

```bash
git commit -m "feat: complete hedge bot Fibonacci range setup with Telegram alerts"
git push origin main
railway up
```

---

## Verification

1. **Tests:** 70/70 PASS
2. **Start hedge bot:** `POST /setups/hedge/bot/start`
3. **Check logs:** hedge scan running, S/R calculated
4. **When entry triggers:** Telegram alert with Fib levels (EQ, OTE)
5. **When TP1 fills:** SL moved to breakeven (check logs)
6. **Reconcile:** positions vs orders consistent
