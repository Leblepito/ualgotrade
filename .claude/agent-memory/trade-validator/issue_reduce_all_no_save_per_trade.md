---
name: reduce_all_no_save_per_trade
description: _execute_hedge_reduce_all updates trade.quantity in memory per iteration but only calls save_state() once at the end — a network error mid-loop leaves state partially updated
type: project
---

_execute_hedge_reduce_all (hedge_coord.py lines 133-187) loops over all active_trades and mutates trade.quantity -= fill_qty per trade. save_state() is only called once after the entire loop (line 182). If a ConnectionError occurs on trade N midway through the loop, trades 0..N-1 have already been reduced in memory but the state file reflects neither the reduction nor the closed status.

**Why:** On the next hedge loop iteration (5s later), those trades will again appear with the stale quantity, a fresh reduce-all may fire again, and the double-reduce will over-sell.

**How to apply:** Call self.save_state() immediately after each successful fill inside the loop (after line 163 / line 173), before moving to the next trade. This is how _execute_hedge_reduce handles it (line 108).
