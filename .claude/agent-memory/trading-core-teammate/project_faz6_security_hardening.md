---
name: FAZ 6 Security Hardening
description: Security hardening sprint: code_validator enhanced, sandbox_runner created, prediction auto-resolver, u2coin atomic bets, daily rate limiter
type: project
---

FAZ 6 security hardening completed 2026-03-21 across 5 tasks in ai-engine:

**A. code_validator.py** — Full rewrite:
- Added all forbidden patterns: subprocess, socket, pickle, getattr/setattr/delattr, globals/locals, breakpoint, input, __builtins__, __subclasses__, sys., ctypes
- Import whitelist expanded to include talib, collections, itertools, functools, statistics, decimal
- 50,000 char max length guard
- `while True` without break detected in AST pass (regex pass adds warning, AST adds error only if no break)
- f-string `{__` pattern blocked
- Returns `{"valid": bool, "errors": list[str], "warnings": list[str]}`
- Backward-compatible `validate_generated_code()` alias preserved

**B. sandbox_runner.py** (new) — RestrictedPython sandbox:
- `run_in_sandbox(code, context)` async function
- Validates via code_validator first, then compile_restricted()
- ThreadPoolExecutor (4 workers) + asyncio.wait_for(60s) — no signal.alarm (Windows compatible)
- Whitelisted modules injected: pandas, numpy, ta, talib, math, json, datetime, decimal, statistics, collections, itertools, functools, typing
- `RestrictedPython>=7.1` added to pyproject.toml

**C. prediction_service.py** — Auto-resolver:
- `resolve_expired_predictions()` method added — scans WHERE status='active' AND resolve_at<=now()
- `_resolve_with_atomic_transaction()` uses `SELECT FOR UPDATE` inside asyncpg transaction
- Registered in scheduler.py as `prediction_resolver` job every 60s

**D. u2coin_service.py** — Atomic place_bet:
- `place_bet(user_id, prediction_id, side, amount, plan)` with full atomic TX
- SELECT FOR UPDATE on wallet, balance check, debit, INSERT prediction_bets, UPDATE pool, INSERT audit tx
- Plan limits enforced inside transaction: free=3/day, pro=20/day, premium=unlimited
- `DailyBetLimitError` exception class added

**E. rate_limit.py + main.py** — Daily rate limiter:
- `DailyRateLimiter` class with threading.Lock, UTC midnight auto-reset
- `check_and_increment(user_id, action, plan)` returns (allowed, remaining, total_limit)
- `get_usage()` and `reset_user()` helpers
- `daily_limiter` singleton exported
- `RateLimitHeaderMiddleware` added to main.py: reads `request.state.rate_limit_remaining` and injects `X-RateLimit-Remaining` + `X-RateLimit-Limit` headers

**Why:** FAZ 6 production hardening — prevent code injection attacks, ensure atomic financial operations, enforce plan-gated usage limits.

**How to apply:** When touching prediction, u2coin, strategy execution, or rate-limiting code — these patterns are now the standard. All new endpoints using daily limits should call `daily_limiter.check_and_increment()` and set `request.state.rate_limit_remaining`.
