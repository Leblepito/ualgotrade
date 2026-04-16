---
name: wave_context_not_passed_to_hedge_loop
description: _hedge_loop calls analyze_positions without wave_context — wave5_protective trigger is permanently dead in production
type: project
---

wave_context is never passed to analyze_positions inside _hedge_loop (hedge_coord.py line 46-51). The parameter defaults to None, so the wave5 branch (hedge_agent.py line 129) is never entered during the live loop.

**Why:** wave_context comes from elliott_smc_setup scan results stored per-signal, not from a shared orchestrator attribute. No attribute like self._wave_context is maintained between the scanner loop and the hedge loop.

**How to apply:** Any fix must either (a) maintain a self._wave_context: dict[str, dict] cache that the scanner loop populates per symbol after each scan, and the hedge loop reads from it, or (b) pass wave_context from the scanner's last results into analyze_positions. Until then, wave5_protective signals are tested but never fire in production.
