# Live Position Overlay + AI Trade Learning

**Date:** 2026-03-19
**Status:** Approved

## Overview

Add real-time position visualization on the analysis chart with trade history markers and AI-powered learning from closed trades. The system shows active positions as minimal overlay lines with a floating info card, renders closed trade connection lines on the chart, and feeds trade outcomes into the AI agent memory for pattern-based learning.

## 1. Live Position Overlay (Minimal Lines + Info Card)

### Visual Design
- **Entry line:** 2px dashed blue (`#3b82f6`) horizontal price line
- **TP1 line:** 1px solid green (`#22c55e`) horizontal price line
- **TP2 line:** 1px dashed green with 50% opacity
- **SL line:** 1px solid red (`#ef4444`) horizontal price line
- **Labels:** Small right-aligned text on each line (level name only: "TP1", "TP2", "SL", "LONG $66,650")

### Floating Info Card
- Position: top-left of chart area, semi-transparent background (`#1a1f2e` with border `#2d3748`)
- Visible by default when position is active; toggle on click/hover
- Contents:
  - Symbol + Direction (e.g., "BTCUSDT LONG")
  - Entry price
  - Position size (quantity + USDT value)
  - TP1: price, % gain, $ gain
  - TP2: price, % gain, $ gain
  - SL: price, % loss, $ loss
  - R:R ratio (e.g., "1:2.1")
  - Current unrealized PnL (updated real-time)

### Real-Time Behavior
- WebSocket feeds update the chart candles; position overlay price lines are static (sealed)
- When TP1 is hit: TP1 line turns gray/50% opacity, info card updates "TP1 FILLED"
- When TP2 is hit OR SL is hit: entire overlay (all lines + info card) is removed
- Overlay appears automatically when a new position is opened (sealed orders detected)
- Only show overlay when chart symbol matches position symbol

### Data Source
- Poll `/api/bot?action=sealed-orders&symbol={SYMBOL}` every 15s (existing TradingContext)
- Sealed order data contains: entry, tp1, tp2, sl, side, tp1Filled, tp2Filled
- Extend with: quantity, position_size_usdt, current unrealized PnL

## 2. Closed Trade History Markers (Connection Lines)

### Visual Design
- **Entry marker:** Triangle pointing up (LONG) or down (SHORT) at entry candle time + price
  - Green triangle for profitable trades
  - Red triangle for losing trades
- **Exit marker:** X marker at exit candle time + price
  - Same color as entry marker (green/red based on outcome)
- **Connection line:** Thin line (1px) from entry point to exit point
  - Green (`#22c55e`) for profitable trades
  - Red (`#ef4444`) for losing trades
  - Dashed style
- **Tooltip on hover:** Entry price, exit price, PnL %, PnL $, duration

### Data Source
- New endpoint: `GET /api/bot?action=trade-history&symbol={SYMBOL}&limit=20`
- Returns recent closed trades for the symbol with: entry_price, exit_price, entry_time, exit_time, direction, realized_pnl, realized_pnl_pct, duration_seconds
- Backend source: `ualgo_trade_history` table (already populated by `trade_feedback.py`)

### Behavior
- Show last 20 closed trades on chart (configurable)
- Only show trades whose entry/exit times fall within the visible chart range
- Trades scroll with chart (attached to candle timestamps)
- Toggle visibility via a button/checkbox in chart controls

## 3. AI Trade Learning (Hybrid Pattern + Memory)

### Trade Outcome Snapshot
When a trade closes (SL hit, TP hit, or manual close), capture a technical snapshot:

```python
class TradeSnapshot:
    # Trade outcome
    trade_id: str
    symbol: str
    direction: str
    entry_price: float
    exit_price: float
    exit_reason: str  # "stop_loss", "take_profit_1", "take_profit_2", "manual"
    realized_pnl_pct: float
    duration_seconds: int

    # Technical state at entry
    entry_rsi: float
    entry_ew_wave: str  # e.g., "wave3", "wave5"
    entry_smc_zone: str  # e.g., "order_block", "fvg", "breaker"
    entry_market_regime: str  # from alpha_scout
    entry_funding_rate: float
    entry_volume_ratio: float  # vs 20-period average
    entry_atr_pct: float

    # Technical state at exit (for SL analysis)
    exit_rsi: float
    exit_price_vs_entry_atr: float  # how many ATRs price moved against
```

### Stop Loss Analysis
For every trade that hits SL, run an analysis:

1. **Categorize the stop reason:**
   - `premature_sl`: Price hit SL then reversed toward TP (SL was too tight)
   - `trend_reversal`: Price broke structure against trade direction
   - `volatility_spike`: Sudden move (news/liquidation cascade) hit SL
   - `wrong_setup`: Entry pattern was invalidated before SL hit

2. **Store analysis in agent memory:**
   ```python
   await agent.memory.store_decision(symbol, {
       "type": "trade_lesson",
       "lesson": "BTCUSDT LONG stopped out: premature_sl during wave3",
       "pattern": {
           "setup": "wave3_ob_entry",
           "regime": "RISK_ON",
           "rsi_at_entry": 62,
           "funding_rate": 0.05,
           "stop_category": "premature_sl"
       },
       "recommendation": "Widen SL by 0.5 ATR for wave3 entries in RISK_ON regime"
   }, importance=0.9)
   ```

3. **Publish lesson to all agents** via message bus topic `TOPIC_TRADE_LESSON`

### Agent Self-Improvement Loop
- Before generating new signals, agents query memory for recent trade lessons on the symbol
- If pattern matches (same setup type + similar regime), apply learned adjustments:
  - Reduce confidence for patterns with high stop rate
  - Widen SL suggestion for setups with "premature_sl" history
  - Skip setups with repeated "wrong_setup" lessons
- Learning decays over time (older lessons have less weight)
- Track improvement metrics: stop rate before vs after learning

### Cross-Agent Teaching
- When one agent learns a lesson, it's published to the message bus
- All agents (technical_analyst, alpha_scout, risk_sentinel) subscribe to `TOPIC_TRADE_LESSON`
- Risk Sentinel incorporates lessons into risk scoring
- Technical Analyst adjusts confidence for flagged patterns
- Orchestrator can veto setups that match known losing patterns

## 4. Technical Architecture

### Frontend Changes
| File | Change |
|------|--------|
| `components/chart/PositionOverlay.ts` | Refactor: minimal lines + info card (replace current full overlay) |
| `components/chart/TradeHistoryOverlay.ts` | NEW: connection line markers for closed trades |
| `components/FinancialChart.tsx` | Add trade history prop + overlay rendering |
| `app/analysis/page.tsx` | Fetch trade history, pass to chart |
| `contexts/TradingContext.tsx` | Add trade history polling |
| `app/api/bot/route.ts` | Add trade-history action proxy |

### Backend Changes (AI Engine)
| File | Change |
|------|--------|
| `services/trade_feedback.py` | Extend: capture technical snapshot on trade close |
| `services/trade_learning.py` | NEW: SL analysis categorization + pattern storage |
| `agents/orchestrator.py` | Query trade lessons before signal approval |
| `agents/risk_sentinel.py` | Incorporate trade lessons into risk scoring |
| `api/endpoints/setups.py` | Add trade-history endpoint |
| `core/message_bus.py` | Add TOPIC_TRADE_LESSON |

### Database
- Extend `ualgo_trade_history` table with technical snapshot columns
- Add `ualgo_trade_lessons` table for AI learning patterns

## 5. Data Flow

```
Position opened → Sealed → Chart overlay appears (lines + info card)
         ↓
    Price moves → Info card PnL updates real-time
         ↓
    TP1 hit → TP1 line grays out, info card updates
         ↓
    SL/TP2 hit → Overlay disappears
         ↓
    Trade closes → Connection line marker appears on chart
         ↓
    trade_feedback.py → Captures technical snapshot
         ↓
    trade_learning.py → Analyzes SL reason (if stopped)
         ↓
    Agent memory + message bus → All agents learn
         ↓
    Next signal → Agents check lessons → Better decisions
```

## 6. Out of Scope
- Drag-and-drop SL/TP modification on chart (future feature)
- Full reinforcement learning model training
- Historical backtest visualization on chart
- Multi-position overlay (only show current symbol's position)
