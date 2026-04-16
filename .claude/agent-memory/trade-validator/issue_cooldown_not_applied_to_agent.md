---
name: cooldown_not_applied_to_agent
description: HedgeCooldownTracker exists in hedge_agent.py but is never instantiated or used — cooldown is only enforced in hedge_coord.py using _last_hedge_time
type: project
---

HedgeCooldownTracker (hedge_agent.py lines 58-72) is a standalone class designed to gate analyze_positions. It is never instantiated by HedgeAgent and never called during analyze_positions. The actual cooldown in production comes from _execute_hedge_open checking self._last_hedge_time against self.config.hedge_cooldown_seconds (hedge_coord.py line 213-215).

**Why:** Duplicate cooldown mechanism. The agent-level tracker is tested in test_hedge_conflict.py but the test only tests the tracker class in isolation — it never tests that HedgeAgent uses it.

**How to apply:** The consequence is that analyze_positions can emit repeated wave5 or funding_drag signals every 5s loop iteration. The execution gate in _execute_hedge_open catches these (cooldown=300s from config), so no duplicate hedges are opened, but Telegram will spam "high urgency hedge" alerts at 5s intervals until cooldown expires because send_alert fires before the execution gate check. Fix: either have HedgeAgent use HedgeCooldownTracker internally to suppress signals, or check cooldown before send_alert in _hedge_loop.
