# Manual Trading from Web UI — Design Spec

## Goal

Enable manual position opening, closing (full + partial), and automatic SL/TP placement from u2algo.com/bot dashboard, with orders forwarded directly to Binance demo account.

## Architecture

Three new backend endpoints + frontend UI additions to existing BotDashboard. No new services — uses existing `BinanceTradingClient` and `_bot_instance` from `ew_smc_bot.py`. Manual positions are managed by the same verify loop as bot-generated ones.

---

## Backend: 3 New Endpoints

All endpoints in `ai-engine/src/api/endpoints/setups.py`, using existing `_bot_instance._trading_client`.

### 1. `POST /bot/manual-order`

**Request:**
```json
{
  "symbol": "BTCUSDT",
  "direction": "LONG",
  "amount_usdt": 500,
  "entry_price": null,
  "stop_loss": null,
  "take_profit": null
}
```

**Flow:**
1. Validate bot is running and trading client exists
2. Resolve symbol via `_resolve_best_pair()` (USDT vs USDC by volume)
3. Set leverage + margin type via `set_leverage()` / `set_margin_type()` (futures only)
4. Get exchange info, calculate quantity = `amount_usdt / entry_price`
5. If `entry_price` is null → place MARKET order via `create_market_order()`
6. If `entry_price` is set → place LIMIT order via `create_limit_order()` — **note: limit orders return immediately as "NEW", not "FILLED". Add to `pending_orders` and let `_check_pending_orders()` handle fill detection.**
7. On MARKET fill → create `ActiveTrade` with `setup_type="manual"`, add to `active_trades`
8. If SL/TP not provided → call `_reanalyze_position()` for EW+SMC based SL/TP
9. **If `_reanalyze_position()` returns False (no setup found) → apply fallback: LONG SL=entry×0.97, TP1=entry×1.04 / SHORT SL=entry×1.03, TP1=entry×0.96. Set these on the trade object BEFORE calling `_replace_orders_for_trade()`.**
10. If SL/TP provided by user → use user values directly, skip analysis
11. Place SL/TP orders via `_replace_orders_for_trade()` (uses symbol lock, atomic cancel+place)
12. Save state, persist to DB, send Telegram alert

**Response:**
```json
{
  "ok": true,
  "trade_id": "MANUAL_1_BTCUSDT_1710...",
  "symbol": "BTCUSDT",
  "direction": "LONG",
  "entry_price": 84500.0,
  "quantity": 0.0059,
  "stop_loss": 82000.0,
  "take_profit_1": 87000.0,
  "sl_auto": true,
  "tp_auto": true
}
```

### 2. `POST /bot/close-position`

**Request:**
```json
{
  "symbol": "BTCUSDT",
  "position_side": "LONG"
}
```

**Flow:**
1. Find matching trade in `active_trades` by symbol + position_side
2. Cancel all SL/TP orders via `cancel_all_symbol_orders()` (or `cancel_orders_for_position_side()` in hedge mode)
3. Place market close order (opposite side: LONG→SELL, SHORT→BUY)
4. Calculate PnL, update trade status to "closed"
5. Remove from `active_trades`, add to `closed_trades`
6. Persist to DB, save state, send Telegram alert

**Response:**
```json
{
  "ok": true,
  "symbol": "BTCUSDT",
  "exit_price": 85200.0,
  "pnl_usdt": 42.50,
  "pnl_pct": 0.83
}
```

### 3. `POST /bot/close-partial`

**Request:**
```json
{
  "symbol": "BTCUSDT",
  "position_side": "LONG",
  "percent": 50
}
```

**Flow:**
1. Find matching trade, calculate close qty = `trade.quantity × percent / 100`
2. Place market close order for partial qty
3. Update `trade.quantity` to remaining
4. Re-place SL/TP orders via `_replace_orders_for_trade()` with new quantity
5. Save state

**Response:**
```json
{
  "ok": true,
  "symbol": "BTCUSDT",
  "closed_quantity": 0.003,
  "remaining_quantity": 0.003,
  "percent": 50
}
```

---

## Frontend: BotDashboard.tsx Changes

### New Order Form (Positions tab top)

Collapsible panel with:
- **Symbol:** dropdown from bot config symbols
- **Direction:** LONG / SHORT toggle buttons (green/red)
- **Amount (USDT):** number input
- **Entry Price:** optional — placeholder "Market Price"
- **Stop Loss:** optional — placeholder "Auto (bot)"
- **Take Profit:** optional — placeholder "Auto (bot)"
- **Submit:** "Open Position" button with loading state

### Position Actions (new column in positions table)

- **"Close" button** (red, small) on each position row → confirmation modal → full close
- **"..." dropdown** next to Close → partial close: 25%, 50%, 75% options
- Loading state during order execution
- Success/error feedback inline

### API Proxy

Add 3 new cases to `frontend/app/api/bot/route.ts`:
- `action=manual-order` → POST to `/setups/bot/manual-order`
- `action=close-position` → POST to `/setups/bot/close-position`
- `action=close-partial` → POST to `/setups/bot/close-partial`

---

## Auto SL/TP Logic for Manual Orders

When SL/TP not provided:
1. `_reanalyze_position()` fetches 200 candles for the symbol on 1h timeframe
2. Runs `scan_elliott_smc_setups()` to find matching direction setup
3. If found → uses setup's SL/TP levels (scaled to actual entry price)
4. If not found → fallback percentages: SL ±3%, TP ±4%
5. SL/TP orders placed via existing `_replace_orders_for_trade()` (atomic: cancel all → place new)

After placement, position is fully managed by the bot:
- Verify loop checks SL/TP every 15s
- Trailing profit moves SL to breakeven at +5%
- Timeframe re-analysis updates SL/TP periodically

---

## Error Handling

- Insufficient balance → 400 with message
- Symbol not available → 400 with message
- Order rejected by Binance → 400 with Binance error
- No active trade found (close) → 404
- Bot not running → 400 "Bot must be running"
- Trading client not initialized → 500

---

## Files to Modify

| File | Change |
|------|--------|
| `ai-engine/src/api/endpoints/setups.py` | Add 3 POST endpoints |
| `ai-engine/src/services/ew_smc_bot.py` | Add `manual_open_trade()`, `close_trade()`, `close_partial()` methods |
| `frontend/app/api/bot/route.ts` | Add 3 proxy cases |
| `frontend/app/bot/BotDashboard.tsx` | New Order form + Close/Partial buttons |
