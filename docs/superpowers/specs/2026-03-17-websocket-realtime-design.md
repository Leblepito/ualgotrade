# WebSocket Real-Time Architecture — Design Spec

## Goal

Replace REST polling with WebSocket streams for price reading and order/position tracking. Reduce latency from 3s to <200ms for order fills and real-time for price data.

## Current State

- Reconcile loop: REST every 3s (get_positions + get_open_orders + get_open_algo_orders)
- Price reading: REST per scan cycle (30s)
- TP1 fill detection: REST polling every 3s
- `binance_user_stream.py` exists with User Data Stream but callbacks only log, don't act

## New Architecture

### 3 WebSocket Streams + 1 REST Fallback

#### Stream 1: User Data Stream (existing, enhance callbacks)
- **Events:** `ORDER_TRADE_UPDATE`, `ACCOUNT_UPDATE`
- **Latency:** <200ms (network only)
- **Purpose:** Instant TP/SL fill detection, position changes
- **Action on TP1 fill:** Cancel old SL → place new SL at breakeven

#### Stream 2: Book Ticker (NEW)
- **Stream:** `!bookTicker` (all symbols)
- **Latency:** Real-time, every bid/ask change (<10ms)
- **Purpose:** Current price for entry decisions, hedge bot range checks
- **Data:** `{symbol, bestBidPrice, bestAskPrice, bestBidQty, bestAskQty}`

#### Stream 3: Mark Price @1s (NEW)
- **Stream:** `!markPrice@arr@1s` (all symbols, 1s interval)
- **Latency:** 1 second
- **Purpose:** Mark price for PnL display, liquidation price, funding rate
- **Data:** `{symbol, markPrice, indexPrice, fundingRate, nextFundingTime}`

#### REST Reconcile (existing, slow down to 60s)
- **Interval:** Every 60s (was 3s)
- **Purpose:** Catch anything WS missed, verify consistency
- **Failover:** If WS disconnects, REST takes over at 3s until reconnect

## Implementation Details

### binance_user_stream.py Changes

Add two new WS connections alongside existing User Data Stream:

```python
class BinanceMarketStream:
    """Public market data via WebSocket — no API key needed."""

    def __init__(self, testnet: bool = True):
        self.prices: dict[str, dict] = {}  # symbol → {bid, ask, mark, funding}
        self._on_price_update: list[Callable] = []

    async def start(self, symbols: list[str]):
        # Connect to book ticker + mark price streams
        # wss://fstream.binance.com/ws/!bookTicker
        # wss://fstream.binance.com/ws/!markPrice@arr@1s

    def get_price(self, symbol: str) -> float:
        """Get latest best bid price (fastest available)."""
        return self.prices.get(symbol, {}).get("bid", 0)

    def get_mark_price(self, symbol: str) -> float:
        return self.prices.get(symbol, {}).get("mark", 0)

    def get_funding_rate(self, symbol: str) -> float:
        return self.prices.get(symbol, {}).get("funding", 0)
```

### Orchestrator Changes

#### Enhanced User Data Stream callbacks:

```python
async def _on_ws_order_update(self, symbol, order):
    if order.status == "FILLED":
        trade = find_trade(symbol)
        if is_tp1_order(order, trade):
            # TP1 filled — move SL to breakeven IMMEDIATELY
            await cancel_sl(trade)
            await place_sl_at_breakeven(trade)
            trade.status = "tp1_hit"
        elif is_sl_order(order, trade):
            # SL filled — close trade
            close_trade(trade)
        elif is_tp2_order(order, trade):
            # TP2 filled — fully closed
            close_trade(trade)
```

#### REST reconcile slowed to 60s:

```python
async def _verify_sl_tp_loop(self):
    while self.state.is_running:
        # ... same logic but every 60s as safety net
        await asyncio.sleep(60)
```

### Hedge Bot Changes

Replace REST price fetching in `_check_symbol()`:

```python
async def _check_symbol(self, symbol):
    # OLD: klines = await self._fetch_klines(symbol)
    # NEW: price = self._market_stream.get_price(symbol)
    price = self._market_stream.get_price(symbol)
    if price <= 0:
        return  # No price yet

    # Use cached S/R levels (still calculated from klines every scan cycle)
    sr = self._sr_cache.get(symbol)
    if not sr:
        return

    # Check entry signals with real-time price
    if price <= sr["support"] * 1.005:
        await self._open_hedge(symbol, "LONG", price, ...)
```

## Connection Management

```python
# Startup order:
1. Start User Data Stream (needs API key)
2. Start Market Stream (public, no key needed)
3. Start REST reconcile loop (60s fallback)

# Disconnect handling:
- WS disconnect → auto-reconnect in 5s
- During disconnect → REST reconcile speeds up to 3s
- On reconnect → REST slows back to 60s
```

## Rate Limits

| Resource | Limit | Our Usage |
|----------|-------|-----------|
| WS connections per IP | 300 | 3 (user data + book ticker + mark price) |
| WS subscriptions per connection | 1024 | <50 |
| WS incoming messages | 10/s per connection | 0 (we only receive) |
| REST weight/minute | 2400 | ~40 (60s reconcile + order placement) |

## Files to Modify

| File | Change |
|------|--------|
| `binance_user_stream.py` | Add `BinanceMarketStream` class with book ticker + mark price |
| `bot/orchestrator.py` | Enhance WS callbacks for TP1/SL fill handling, REST → 60s |
| `hedge_bot.py` | Use market stream for price instead of REST klines |

## Migration Strategy

1. Add BinanceMarketStream alongside existing code
2. Wire callbacks in orchestrator
3. Slow REST reconcile to 60s
4. Test: verify TP1 fill → SL breakeven works via WS
5. Deploy
