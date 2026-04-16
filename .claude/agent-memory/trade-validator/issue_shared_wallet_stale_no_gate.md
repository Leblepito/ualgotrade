---
name: issue_shared_wallet_stale_no_gate
description: shared_wallet.stale flag is never checked before position sizing — a bot can trade on zero or 30s-old balance data without any block (WARN)
type: project
---

`src/services/shared_wallet.py` exposes `SharedWalletService.stale` (True when `_last_update` is >30s ago). The singleton is never imported in `src/services/bot/executor.py` or any scan-loop code. The executor reads balance from `self._wallet_cache` (a per-bot dict refreshed every 30s via `_fetch_wallet`). If `_fetch_wallet` fails (network error), `_wallet_cache` may be None or stale; the executor falls back to `self._state.portfolio_usdt` without warning.

**Startup race:** `_last_update` initialises to 0.0, so `stale` is True from process start until first `update()` call. No caller checks the property before trading.

**Thread-safety:** The service is purely synchronous (no asyncio locks). In the single-process asyncio model all coroutines run on one event loop thread, so read-then-write is not interrupted mid-operation. This is safe for the current architecture, but will break if the service is ever called from a thread-pool executor or a second process.

**How to apply:** In any validation session for executor sizing or wallet integration, flag the missing stale-gate. Suggested fix: add an early return in `_execute_trade` and `_add_to_position` if `shared_wallet.stale and not self._wallet_cache`.
