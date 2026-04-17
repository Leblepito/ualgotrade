# Hedge Dashboard + Deploy Verify + Risk Sentinel Fix

## 3 Tasks

### 1. Hedge Bot Dashboard — Fibonacci fields + order status
- Add `take_profit_2`, `tp2_order_id` to HedgePosition type
- Show TP1 (EQ) + TP2 (OTE) in positions table
- Show order protection status (SL/TP order IDs, warning if 0)
- Add range info display (S/R levels from status API)

### 2. Deploy Log Verify
- Check hedge SL/TP retry logs after deploy
- Confirm order_id no longer 0

### 3. Risk Sentinel Spam Fix
- `agents/orchestrator.py` calls `risk_sentinel.record_trade_executed()` on every approved signal
- But `trade_execution.py` is disabled — signals aren't actually executed
- Fix: don't increment counter if execution is disabled

## Files
| File | Change |
|------|--------|
| `frontend/components/HedgeBotDetail.tsx` | Add Fib fields, order status |
| `ai-engine/src/agents/orchestrator.py` | Guard record_trade_executed |
