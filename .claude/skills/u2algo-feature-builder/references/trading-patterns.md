# u2Algo Trading Patterns & Formulas Reference

Quick-reference for indicator math, risk formulas, exchange integration, and order flow patterns used across u2Algo.

---

## 1. Technical Indicator Formulas

### RSI (Relative Strength Index)
```python
# Wilder smoothing (exponential)
gain_avg = prev_gain_avg * (period - 1) / period + current_gain / period
loss_avg = prev_loss_avg * (period - 1) / period + current_loss / period
rs = gain_avg / loss_avg
rsi = 100 - (100 / (1 + rs))

# Thresholds: overbought > 70, oversold < 30
# Divergence: price makes new high but RSI doesn't (bearish divergence)
# Implementation: ai-engine/src/indicators/rsi.py
```

### EMA (Exponential Moving Average)
```python
k = 2 / (period + 1)  # smoothing factor
ema = close * k + prev_ema * (1 - k)

# Golden Cross: EMA(50) crosses above EMA(200) → bullish
# Death Cross: EMA(50) crosses below EMA(200) → bearish
```

### SMA (Simple Moving Average)
```python
sma = sum(close[-period:]) / period
```

### Bollinger Bands
```python
middle = SMA(close, 20)
std = stdev(close, 20)
upper = middle + 2 * std
lower = middle - 2 * std

# Bandwidth: (upper - lower) / middle → squeeze when narrow
# %B: (close - lower) / (upper - lower) → 0=lower, 1=upper
# Implementation: ai-engine/src/indicators/bollinger.py
```

### ATR (Average True Range)
```python
true_range = max(high - low, abs(high - prev_close), abs(low - prev_close))
atr = EMA(true_range, 14)  # or Wilder smoothing

# Used for: dynamic SL/TP placement, volatility-adjusted position sizing
# SL = entry - 1.5 * ATR, TP = entry + 2.0 * ATR (example)
```

### MACD
```python
macd_line = EMA(close, 12) - EMA(close, 26)
signal_line = EMA(macd_line, 9)
histogram = macd_line - signal_line

# Buy: MACD crosses above signal (histogram turns positive)
# Sell: MACD crosses below signal (histogram turns negative)
```

### Stochastic Oscillator
```python
k_percent = 100 * (close - lowest_low(14)) / (highest_high(14) - lowest_low(14))
d_percent = SMA(k_percent, 3)

# Overbought > 80, Oversold < 20
```

### VWAP (Volume Weighted Average Price)
```python
vwap = cumsum(typical_price * volume) / cumsum(volume)
# typical_price = (high + low + close) / 3
```

### Elliott Wave Structure
```
Impulse (5 waves): 1-2-3-4-5
  - Wave 2 retraces 50-61.8% of Wave 1
  - Wave 3 is usually longest (never shortest)
  - Wave 4 never overlaps Wave 1 price territory
  - Wave 5 often diverges from Wave 3 on RSI

Correction (3 waves): A-B-C
  - Wave B retraces 38.2-78.6% of Wave A
  - Wave C = Wave A (or 1.618 * Wave A)

Implementation: ai-engine/src/indicators/elliott_wave.py
```

### Smart Money Concepts (SMC)
```
Order Block: Last bearish candle before bullish move (demand) or vice versa (supply)
Fair Value Gap (FVG): Gap between candle 1 high and candle 3 low (3-candle pattern)
Liquidity Sweep: Price takes out previous high/low then reverses
Market Structure Break (MSB): Break of higher low (bearish) or lower high (bullish)
Break of Structure (BOS): Continuation signal in trend direction

Implementation: ai-engine/src/indicators/smc.py
```

### Fibonacci Levels
```
Retracement: 23.6%, 38.2%, 50%, 61.8%, 78.6%
Extension: 127.2%, 161.8%, 200%, 261.8%

# Range detection (from hedge-range-fibonacci spec):
# Identify swing high + swing low
# Plot retracement from swing high to swing low
# Key entry zones: 38.2% and 61.8% retracement
# TP targets: 127.2% and 161.8% extension
```

---

## 2. Risk Management Formulas

### Position Sizing (Fixed Fractional)
```python
# Core formula - ALWAYS use this
position_size = (account_balance * risk_percent) / abs(entry_price - stop_loss)

# Example: $10,000 account, 2% risk, entry=50000, SL=49000
# position_size = (10000 * 0.02) / abs(50000 - 49000) = 200 / 1000 = 0.2 BTC
```

### Half-Kelly Criterion (from AI Swarm v2 spec)
```python
# Kelly: f* = (bp - q) / b
# where b = avg_win/avg_loss, p = win_rate, q = 1 - p
# Half-Kelly for safety: f = f* / 2

win_rate = wins / total_trades
avg_win = sum(winning_pnl) / wins
avg_loss = abs(sum(losing_pnl) / losses)
b = avg_win / avg_loss

kelly = (b * win_rate - (1 - win_rate)) / b
half_kelly = max(0, kelly / 2)  # never negative
position_pct = min(half_kelly, 0.02)  # cap at 2%
```

### Risk Limits (HARD RULES)
```python
MAX_RISK_PER_TRADE = 0.02      # 2% of account
MAX_EXPOSURE_PER_ASSET = 0.25  # 25% of portfolio
MAX_DAILY_TRADES = 10          # hard limit
KILL_SWITCH_DRAWDOWN = 0.15    # 15% triggers kill switch
TP1_FILL_RATIO = 0.60          # close 60% at TP1
SL_TO_BREAKEVEN_AFTER_TP1 = True  # ALWAYS move SL to entry after TP1
```

### Expectancy
```python
expectancy = (win_rate * avg_win) - ((1 - win_rate) * avg_loss)
# Must be positive for a viable strategy
```

### Performance Metrics
```python
# Sharpe Ratio: (avg_return - risk_free_rate) / std_return
sharpe = (mean(returns) - 0) / std(returns) * sqrt(252)  # annualized

# Sortino Ratio: only penalizes downside deviation
sortino = (mean(returns) - 0) / std(negative_returns) * sqrt(252)

# Max Drawdown
rolling_max = cummax(equity_curve)
drawdown = (equity_curve - rolling_max) / rolling_max
max_drawdown = min(drawdown)
```

---

## 3. Order Flow Architecture

### Signal-to-Execution Pipeline
```
AI Swarm Agents (consensus vote)
    ↓ signal.approved = True
TradeExecutionService
    ↓ validate risk limits
OrderManager
    ↓ determine order type + size
BinanceAdapter.place_order()
    ↓ exchange response
PositionTracker.update()
    ↓ persist state
JSON file + PostgreSQL
```

### Bot Module Chain
```
orchestrator.py → Main loop (scan interval: 60s)
    ↓
scanner.py → Market analysis, signal generation
    ↓
executor.py → Signal validation, risk check
    ↓
order_placer.py → Exchange order placement (place_once pattern)
    ↓
reconciler.py → REST fallback every 60s, state consistency
    ↓
position_manager.py → Track open positions, SL/TP management
    ↓
lifecycle.py → Bot start/stop/pause lifecycle
    ↓
notifier.py → Telegram/Discord alerts on fills, errors
    ↓
state.py → Persistence (JSON + DB)
```

### Order Types (Binance Futures)
```python
# Market Entry
order_type = "MARKET"

# Stop Loss
order_type = "STOP_MARKET"
params = {"stopPrice": sl_price, "closePosition": False, "reduceOnly": True}

# Take Profit
order_type = "TAKE_PROFIT_MARKET"
params = {"stopPrice": tp_price, "closePosition": False, "reduceOnly": True}

# Limit Entry
order_type = "LIMIT"
params = {"price": limit_price, "timeInForce": "GTC"}
```

---

## 4. Hedge Mode Patterns

### Position Keying (CRITICAL)
```python
# CORRECT: key by (symbol, positionSide) tuple
live_pos_map = {}
key = (symbol, "LONG")   # or (symbol, "SHORT")
live_pos_map[key] = position_data

# WRONG: key by symbol only (breaks hedge mode)
# live_pos_map[symbol] = position_data  # BUG!
```

### positionSide-Aware Operations
```python
# Opening positions
await client.new_order(symbol=sym, side="BUY", positionSide="LONG", ...)
await client.new_order(symbol=sym, side="SELL", positionSide="SHORT", ...)

# Closing positions
await client.new_order(symbol=sym, side="SELL", positionSide="LONG", reduceOnly=True, ...)
await client.new_order(symbol=sym, side="BUY", positionSide="SHORT", reduceOnly=True, ...)

# Cancel orders for specific side only
await client.cancel_order(symbol=sym, orderId=order_id)
# NEVER cancel all orders without checking positionSide first
```

### Hedge Cooldown
```python
HEDGE_COOLDOWN = 300  # 5 minutes between hedges on same symbol
MAX_HEDGE_POSITIONS = 3  # max concurrent hedge positions
```

---

## 5. Exchange Integration Patterns

### Binance Precision Rules
```python
# LOT_SIZE: quantity must be multiple of stepSize
quantity = round_step_size(quantity, step_size)

# PRICE_FILTER: price must be multiple of tickSize
price = round_tick_size(price, tick_size)

# MIN_NOTIONAL: quantity * price >= minNotional (usually 5 USDT)
if quantity * price < min_notional:
    quantity = min_notional / price

# Get exchange info for filters
exchange_info = await client.exchange_information(symbol)
```

### Rate Limits
```python
# Binance Futures rate limits:
# - 1200 requests/minute (weight-based)
# - 10 orders/second
# - 100,000 orders/day

# Implementation: exponential backoff on 429/418 errors
backoff = min(2 ** retry_count, 60)  # max 60s
await asyncio.sleep(backoff)
MAX_RETRIES = 5
```

### WebSocket Patterns
```python
# Book ticker (real-time price): <10ms latency target
# User data stream: <200ms fill detection target
# Mark price: 1s interval for unrealized PnL

# Listen key refresh: every 30 minutes
# Auto-reconnect: on disconnect, restore subscriptions + state
# State recovery: read last known state from JSON + DB on reconnect
```

---

## 6. AI Swarm Consensus Voting

### Agent Weights
```python
AGENT_WEIGHTS = {
    "alpha_scout": 0.20,       # Sentiment analysis
    "technical_analyst": 0.35, # Technical indicators
    "risk_sentinel": 0.30,     # Risk management (VETO power)
    "quant_lab": 0.15,         # Optimization (nightly only)
}

# Consensus: weighted vote > 0.6 threshold → signal approved
# Risk Sentinel VETO: if risk_sentinel votes REJECT → signal rejected regardless
```

### Signal-to-Outcome Feedback Loop
```python
# After trade closes:
# 1. Map signal → trade outcome (win/loss/breakeven)
# 2. Update agent accuracy scores
# 3. Adjust weights proportionally to accuracy
# 4. Store in agent_memory table with TTL
```
