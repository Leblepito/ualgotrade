---
name: bare_except_pattern
description: binance_trading.py retains many bare `except Exception` blocks despite the stated fix targeting only specific entry points
type: project
---

The stated fix for binance_trading.py was to replace bare `except` with `(ConnectionError, TimeoutError)`.
The fix was applied correctly to the two `_ensure_connectivity` blocks at lines 93 and 107.
However, ~15 other `except Exception` blocks remain throughout the file (cancel_order, get_order, round_quantity, etc.).
These are intentional "silent fallback" patterns, not regressions — they all have logging.
Track this as a recurring pattern: the file uses broad exception catching as a resilience strategy for trading operations.

**Why:** Trading client must not crash on partial failures; broad catches are deliberate.
**How to apply:** Do not flag these as regressions in future reviews. Flag only truly bare `except:` (no exception type at all).
