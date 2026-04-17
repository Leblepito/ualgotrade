---
name: u2algo-bot-safety
description: >
  Bot deployment safety checker for u2Algo. Verifies kill switch persistence,
  risk limits, order deduplication, position reconciliation, WebSocket health,
  and exchange connectivity before any bot code is deployed to production.

  MUST be invoked before deploying any trading bot changes.
  Trigger on: "deploy bot", "bot safety", "pre-deploy check", "kill switch",
  "bot review", "go live", "production bot", "bot deploy", "canliya al",
  "deploy oncesi", "bot kontrol".
---

# u2Algo Bot Safety Checker

Trading bot bugs cause REAL FINANCIAL LOSS. Run this checklist before ANY bot deploy.

---

## Pre-Deploy Checklist (17 Items)

### Kill Switch & Risk

- [ ] **1. Kill switch DB persistence** — State in PostgreSQL, NOT in-memory only. Must survive restart.
- [ ] **2. Drawdown threshold = 15%** — Graduated: green(5%) → yellow(10%) → red(15% = KILL ALL).
- [ ] **3. Position sizing <= 2% risk** — `(balance * 0.02) / abs(entry - sl)`.
- [ ] **4. Max 10 trades/day** — Counter checked before new positions.
- [ ] **5. Max 25% per asset** — Single symbol exposure limit.

### Order Management

- [ ] **6. One SL/TP set per position** — Dedup check in `order_placer.py` before placement.
- [ ] **7. Order seal active** — Once placed, `order_seal` prevents re-placement. Reconciler respects seal.
- [ ] **8. Hedge key = (symbol, positionSide)** — NOT just symbol. All modules use tuple key.
- [ ] **9. positionSide-aware cancel** — Cancel only affects correct side. Never cancel all blindly.
- [ ] **10. Hedge cooldown enforced** — Min 5 min between hedges on same symbol. Cooldown timestamp persisted to DB.
- [ ] **11. Max hedge positions** — `max_hedge_positions` (default 3) read from config and checked before opening new hedge.
- [ ] **12. Min notional validation** — `qty * price >= min_notional` before order.

### State & Connectivity

- [ ] **13. Dual persistence (JSON + DB)** — State saved to BOTH. Check `state.py`.
- [ ] **14. WebSocket auto-reconnect** — Disconnect triggers reconnect + state recovery.
- [ ] **15. Listen key refresh** — Every 30 minutes. Scheduled task exists.
- [ ] **16. REST reconciliation** — Fallback every 60s comparing exchange vs bot state.
- [ ] **17. Exponential backoff** — API errors: `min(2^retry, 60)`, max 5 retries.

---

## Kill Switch Verification

### Required Behavior
```
Activation:
1. Drawdown >= 15% detected by risk_sentinel
2. Kill switch flag written to PostgreSQL
3. All open orders cancelled, positions closed
4. Telegram/Discord notification sent
5. Audit log entry created

Recovery:
1. On bot restart, read kill switch from DB
2. If active, refuse to trade until manual reset
3. Reset only via API endpoint or DB update
```

### Where to Check
- `ai-engine/src/agents/risk_sentinel.py` — kill switch logic
- `ai-engine/src/services/bot/orchestrator.py` — kill switch check on each cycle
- DB: `bot_state` or `agent_status` table for persistence

---

## Order Deduplication Audit

### Correct Pattern
```python
async def ensure_sl_tp(self, position):
    existing = await self.get_open_orders(position.symbol)
    has_sl = any(o.type == "STOP_MARKET" and o.positionSide == position.side for o in existing)
    has_tp = any(o.type == "TAKE_PROFIT_MARKET" and o.positionSide == position.side for o in existing)
    if not has_sl: await self.place_sl(position)
    if not has_tp: await self.place_tp(position)
```

### Red Flags
- No existing order check before placement → **FAIL**
- Reconciler does cancel_all + recreate → **FAIL**
- No order_seal mechanism → **WARN**

---

## WebSocket Health Check

| Check | File | Expected |
|-------|------|----------|
| Auto-reconnect | `binance_user_stream.py` | Max 5 retry on disconnect |
| Listen key refresh | `binance_user_stream.py` | PUT /listenKey every 30min |
| State recovery | `state.py` | Read JSON+DB on reconnect |
| Subscription restore | `binance_ws.py` | Re-subscribe all on reconnect |

---

## Position Reconciliation

Every 60 seconds:
1. REST API → fetch real positions (exchange truth)
2. Compare with bot state (`live_pos_map`)
3. Exchange has, bot doesn't → add to state + LOG WARNING
4. Bot has, exchange doesn't → remove from state + LOG ERROR
5. Quantity mismatch → update bot state to match exchange
6. Missing SL/TP → place (idempotent, check order_seal first)

**NEVER** auto-open positions during reconciliation.
**NEVER** re-create sealed orders.

---

## Exchange Config Validation

Before bot start:
1. Hedge mode enabled: `dualSidePosition == true`
2. Correct leverage set per symbol
3. Correct margin type (CROSSED/ISOLATED)
4. API permissions: Futures + Trading + UserDataStream (NOT Withdrawals)

---

## Rollback Plan

If bot malfunctions post-deploy:
1. **Immediate**: Kill switch → `POST /api/bot/kill-switch`
2. **Keep SL/TP orders** (they protect positions)
3. **Stop bot process**: `POST /api/bot/stop`
4. **Revert**: `git revert HEAD` or deploy previous version
5. **Verify**: Check exchange positions + orders manually
6. **Investigate**: Check logs for ERROR/CRITICAL
7. **Fix → paper trade test → re-deploy**

---

## Output Format

```
PASS: [item] — [evidence: file:line]
FAIL: [item] — [problem + fix suggestion]
WARN: [item] — [risk + recommendation]

RESULT: X/15 PASS, Y FAIL, Z WARN
DEPLOY: APPROVED / BLOCKED (any FAIL = BLOCKED)
```
