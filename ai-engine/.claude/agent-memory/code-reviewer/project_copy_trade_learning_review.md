---
name: Copy-Trade + Learning + Consensus Review (2026-03-28)
description: Review of copy_trade_service, learning_insights_service, decision_engine performance weights, and new test files
type: project
---

Review of 7 new/modified files (copy-trade pipeline, learning insights, decision engine performance weights).

**Critical bugs found:**

1. `load_performance_weights` (decision_engine.py:117) — adjusted weight formula `default_w * (0.5 + accuracy)` is NOT clamped even though docstring says [0.5x, 1.5x]. When accuracy=1.0, multiplier is 1.5 (ok), but nothing prevents an agent from being computed with an extreme weight if DB data is manipulated. The test at line 312 in test_consensus.py passes a weight of 10.0 directly into _performance_weights, bypassing validation entirely.

2. `analyze_leader` endpoint (copy_trade.py:24) — `user_id` path parameter is a raw unvalidated string passed directly to DB query. Any authenticated caller can query any other user's trade history (IDOR — Insecure Direct Object Reference).

3. `load_performance_weights` never called at startup (main.py) — `load_weights_from_db()` IS called at startup, but `load_performance_weights()` is not scheduled or called anywhere. The feature exists in the engine but is dead code unless manually triggered. This means the supermajority threshold uses stale/default weights permanently.

4. `_calculate_confidence` (learning_insights_service.py:56) — timezone subtraction bug: uses `hasattr(r["created_at"], "timestamp")` as the tz-aware check. asyncpg returns `datetime` objects with `.timestamp()` always present. The real risk is a naive datetime from asyncpg (no tz) being subtracted from `datetime.now(timezone.utc)` — will throw `TypeError` in production.

**Warnings found:**

- `leader_trade` accepts raw `dict` with no Pydantic schema — no type coercion, no field-level validation beyond manual checks in service layer.
- `generate_copy_signal` does not check `follower_balance > 0` before computing `risk_amount` (though Pydantic `gt=0` handles it at API layer, direct service calls are unguarded).
- Performance weights never persisted between restarts; each cold start uses defaults until a manual call.
- `analyze_leader` endpoint is POST (reads data, should be GET).
- No plan/subscription check on copy-trade endpoints — free users can call them.
