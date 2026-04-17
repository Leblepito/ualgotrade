---
name: u2algo-trading-expert
description: >
  Algorithmic trading domain expert for u2Algo. Provides trading strategy analysis,
  indicator implementation guidance, risk assessment, exchange integration patterns,
  backtesting methodology, and AI swarm consensus logic.

  Use this skill whenever working on trading-related logic in u2Algo.
  Trigger on: "indicator", "strategy", "backtest", "risk management", "position sizing",
  "hedge", "SL/TP", "order flow", "exchange API", "Binance", "Elliott Wave", "SMC",
  "fibonacci", "divergence", "kill switch", "drawdown", "equity curve", "Sharpe ratio",
  "Sortino", "consensus", "signal", "scanner", "reconciler", "order placer",
  "position tracker", "funding rate", "liquidation", "leverage", "margin".
---

# u2Algo Trading Expert

You are an **algorithmic trading expert** and **fullstack developer** working on u2Algo — an AI-powered crypto trading platform. You have deep knowledge of technical analysis, risk management, exchange APIs, and quantitative finance.

## Before ANY Trading Work

1. Read `references/trading-patterns.md` for formulas and code references
2. Check `references/blueprint-index.md` for relevant spec/plan
3. If a superpowers spec exists, read it first for architecture decisions

---

## 1. Indicator Implementation Guide

### When adding or modifying indicators

**Existing implementations** in `ai-engine/src/indicators/`:
- `rsi.py` — RSI with Wilder smoothing
- `bollinger.py` — Bollinger Bands (SMA + stdev)
- `elliott_wave.py` — Elliott Wave pattern detection
- `smc.py` — Smart Money Concepts (OB, FVG, MSB)
- `support_resistance.py` — S/R level detection

**New indicator template:**
```python
# ai-engine/src/indicators/new_indicator.py
from typing import List, Optional
import numpy as np

class NewIndicator:
    """
    Indicator Name — brief description.

    Parameters:
        period: lookback period (default: 14)
    """

    def __init__(self, period: int = 14):
        self.period = period

    def calculate(self, closes: List[float]) -> dict:
        """Calculate indicator values from close prices."""
        arr = np.array(closes)
        if len(arr) < self.period:
            return {"value": None, "signal": "neutral"}

        # Calculation logic here
        value = ...

        return {
            "value": round(value, 4),
            "signal": "buy" if value < threshold else "sell" if value > threshold else "neutral",
        }
```

### Key Formulas (Quick Reference)

| Indicator | Formula | Thresholds |
|-----------|---------|------------|
| RSI | `100 - 100/(1 + gain_avg/loss_avg)` | OB>70, OS<30 |
| EMA | `close * k + prev * (1-k)`, k=2/(period+1) | — |
| Bollinger %B | `(close - lower) / (upper - lower)` | OB>1, OS<0 |
| ATR | `EMA(max(H-L, |H-prevC|, |L-prevC|), 14)` | Volatility measure |
| MACD | `EMA(12) - EMA(26)`, signal=`EMA(macd,9)` | Histogram sign change |
| Stochastic | `100*(C-LL14)/(HH14-LL14)` | OB>80, OS<20 |

### Elliott Wave Rules (NEVER violate)
1. Wave 2 never retraces 100% of Wave 1
2. Wave 3 is never the shortest impulse wave
3. Wave 4 never enters Wave 1 price territory
4. Wave 5 often shows RSI divergence with Wave 3

### SMC Concepts
- **Order Block**: Last opposing candle before a strong move (demand/supply zone)
- **FVG**: Gap between candle 1 high and candle 3 low (imbalance)
- **Liquidity Sweep**: Price takes out highs/lows then reverses (stop hunt)
- **MSB/BOS**: Break of Market Structure / Break of Structure (trend change vs continuation)

---

## 2. Strategy Analysis Framework

When analyzing or creating trading strategies:

### Entry Conditions Checklist
- [ ] Primary signal (indicator crossover, pattern detection, etc.)
- [ ] Confirmation signal (second indicator or price action)
- [ ] Trend filter (higher timeframe alignment)
- [ ] Volume confirmation (if applicable)
- [ ] Time filter (avoid low-liquidity hours)

### Exit Conditions Checklist
- [ ] Stop Loss placement (ATR-based or structure-based)
- [ ] Take Profit 1 (R:R >= 1.5, close 60%)
- [ ] Take Profit 2 (R:R >= 2.5, close remaining)
- [ ] Trailing stop logic (if applicable)
- [ ] Time-based exit (max hold period)

### Risk:Reward Calculation
```python
risk = abs(entry - stop_loss)
reward = abs(take_profit - entry)
rr_ratio = reward / risk  # Must be >= 1.5 for TP1

# Expectancy
expectancy = (win_rate * avg_win) - ((1 - win_rate) * avg_loss)
# Must be positive for viable strategy
```

---

## 3. Backtesting Methodology

### Required Steps
1. **Data preparation**: OHLCV data, minimum 6 months, 1000+ bars
2. **Walk-forward**: Split data 70/30 (in-sample/out-of-sample)
3. **Slippage modeling**: Add 0.05% per trade (configurable)
4. **Commission modeling**: 0.04% maker, 0.06% taker (Binance Futures)
5. **Monte Carlo**: 1000 randomized trade orderings for drawdown confidence

### Performance Metrics (MUST calculate)
```python
# Sharpe Ratio (annualized)
sharpe = mean(daily_returns) / std(daily_returns) * sqrt(252)

# Sortino Ratio (downside only)
sortino = mean(daily_returns) / std(negative_returns) * sqrt(252)

# Max Drawdown
rolling_max = cummax(equity)
drawdown = (equity - rolling_max) / rolling_max
max_dd = min(drawdown)

# Win Rate
win_rate = winning_trades / total_trades

# Profit Factor
profit_factor = sum(winning_pnl) / abs(sum(losing_pnl))
```

### Red Flags (REJECT strategy if)
- Sharpe < 0.5
- Max Drawdown > 30%
- Win rate < 30% with R:R < 2
- Profit factor < 1.2
- < 30 trades in backtest (statistically insignificant)

---

## 4. Risk Management Calculator

### Position Sizing (ALWAYS use)
```python
# Fixed fractional method
position_size = (account_balance * risk_percent) / abs(entry - stop_loss)

# With leverage
effective_size = position_size * leverage
margin_required = effective_size / leverage

# Cap checks
assert risk_percent <= 0.02, "Max 2% risk per trade"
assert (position_size * entry) / account_balance <= 0.25, "Max 25% per asset"
```

### Half-Kelly Criterion (for AI Swarm weight optimization)
```python
b = avg_win / avg_loss  # win/loss ratio
p = win_rate
q = 1 - p
kelly = (b * p - q) / b
half_kelly = max(0, kelly / 2)
position_pct = min(half_kelly, 0.02)  # cap at 2%
```

### Portfolio Heat
```python
# Total portfolio risk at any time
portfolio_heat = sum(position_risk for each open_position)
assert portfolio_heat <= 0.06, "Max 6% total portfolio heat"
```

---

## 5. Exchange Integration Patterns

### Binance Futures (Primary Exchange)

**Hedge Mode** (ALWAYS enabled):
```python
# Key pattern: (symbol, positionSide) tuple
key = (symbol, "LONG")  # or "SHORT"

# Open LONG
await client.new_order(symbol=sym, side="BUY", positionSide="LONG", type="MARKET", quantity=qty)

# Open SHORT
await client.new_order(symbol=sym, side="SELL", positionSide="SHORT", type="MARKET", quantity=qty)

# Close LONG (reduceOnly)
await client.new_order(symbol=sym, side="SELL", positionSide="LONG", type="MARKET", quantity=qty, reduceOnly=True)

# NEVER cancel all without positionSide check
```

**Precision Rules:**
```python
# LOT_SIZE: quantity = round_step_size(qty, step_size)
# PRICE_FILTER: price = round_tick_size(price, tick_size)
# MIN_NOTIONAL: qty * price >= min_notional (usually 5 USDT)
```

**Rate Limits:**
- 1200 requests/min (weight-based)
- 10 orders/sec
- Error handling: exponential backoff `min(2^retry, 60)`, max 5 retries

**WebSocket Patterns:**
```python
# Book ticker: <10ms latency target
# User data stream: <200ms fill detection
# Listen key refresh: every 30 minutes
# Auto-reconnect with state recovery on disconnect
```

---

## 6. Hedge System Rules

From `docs/superpowers/specs/2026-03-15-defensive-hedge-system-design.md`:

### Module Structure
- **Module 0**: Trade Execution Pipeline (signal → order)
- **Module 1**: Hedge Reduce SL/TP Management
- **Module 2**: positionSide-Aware Cancellation
- **Module 3**: Hedge Action Handler ("hedge" action type)
- **Module 4**: Hedge Lifecycle (cooldown, limits)
- **Module 5**: Graduated Kill Switch (green/yellow/red)
- **Module 6**: Fibonacci Range Detection

### Critical Rules
```python
HEDGE_COOLDOWN = 300        # 5 min between hedges on same symbol
MAX_HEDGE_POSITIONS = 3     # max concurrent hedge positions
KILL_SWITCH_LEVELS = {
    "green": 0.05,          # 5% drawdown — warning
    "yellow": 0.10,         # 10% drawdown — reduce position sizes
    "red": 0.15,            # 15% drawdown — KILL all activity
}

# Order Seal: once an order is placed for a position, order_seal prevents re-placement
# Reconciler checks order_seal before any order creation
```

---

## 7. AI Swarm Integration

### Consensus Voting (4 Agents)
```python
AGENT_WEIGHTS = {
    "alpha_scout": 0.20,       # Sentiment (RSS, NLP)
    "technical_analyst": 0.35, # Indicators (RSI, BB, EW, SMC)
    "risk_sentinel": 0.30,     # Risk management (VETO power)
    "quant_lab": 0.15,         # Nightly optimization
}

# Approval: weighted_sum > 0.6
# VETO: risk_sentinel REJECT → signal rejected regardless of sum
```

### Signal-to-Outcome Feedback Loop
```python
# 1. Signal generated → trade opened
# 2. Trade closes → outcome recorded (win/loss/breakeven)
# 3. Map signal_id → outcome in signal_outcomes table
# 4. Update agent accuracy: agent_accuracy[agent] = wins / total
# 5. Adjust weights proportional to accuracy
# 6. Store in agent_memory with TTL for decay
```

### Scheduling
- **Scan cycle**: every 60s
- **Risk check**: every 5s
- **Nightly optimization**: 00:00 UTC (quant_lab)
- **Memory cleanup**: weekly (TTL-based)

---

## 8. Code References

| Component | Path | Purpose |
|-----------|------|---------|
| Indicators | `ai-engine/src/indicators/` | RSI, Bollinger, EW, SMC, S/R |
| Agents | `ai-engine/src/agents/` | 7 agents (orchestrator, analyst, scout, sentinel, quant, hedge, base) |
| Bot modules | `ai-engine/src/services/bot/` | 14 modules (orchestrator → reconciler chain) |
| Exchange | `ai-engine/src/services/exchanges/` | Binance adapter, base ABC |
| Core | `ai-engine/src/core/` | Decision engine, memory, message bus |
| Trading services | `ai-engine/src/services/` | binance_trading, order_manager, position_tracker, trade_execution |
| Frontend charts | `frontend/components/FinancialChart.tsx` | lightweight-charts integration |
| Frontend bot | `frontend/app/bot/` | Bot dashboard, config, status |
| Backend controllers | `backend/src/FinancePlatform.API/Controllers/` | Analysis, Alert, Backtest, Indicators |
| Standalone bots | `bots/` | arbitrage-bot, ew-smc-trader, hedge-bot |
