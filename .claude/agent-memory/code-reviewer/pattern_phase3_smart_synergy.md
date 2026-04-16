---
name: Phase 3 Smart Synergy — Wave-Aware Hedge & Range Confluence
description: Bugs found in Phase 3 wave-aware hedge bot and range confluence bonus (2026-03-19)
type: project
---

# Phase 3 Smart Synergy — Known Bugs

**Critical**
- `scanner.py:117` — `_on_range_update` reads `msg.data["symbol"]` but `AgentMessage` only has `.payload`. This is a `AttributeError` at runtime; range context is NEVER stored.
- `hedge_bot.py:677-686` — Preemptive wave-5 hedge reads snapshot `has_short`/`has_long` computed BEFORE the normal S/R signal block. If both the S/R signal AND the wave-5 branch fire in the same tick, a second SHORT is opened even though `has_short` became True mid-function.
- `scanner.py:314` — Range confluence bonus is applied to `best["confidence"]` (the dict) AFTER `scan_elliott_smc_setups` already sorted and filtered by `min_confidence`. The bonus cannot rescue a setup that was already dropped; it can only boost a setup that passed. This ordering is intentional but must remain documented.

**Major**
- `hedge_bot.py:363-385` — `_wave_position_scale` docstring says "waves 1, 3" but the code `if wave not in (1, 3)` correctly scales wave 1 too. The *test* `test_bearish_wave1_reduces_long` confirms wave 1 is handled but there is zero test for wave 1 LONG boost in a bullish context.
- `_wave_contexts` dict in hedge_bot has no TTL/timestamp. A wave-5 context from hours ago keeps `_should_preemptive_hedge` returning True on every scan tick, potentially firing many preemptive hedges until the bot is stopped.
- `scanner.py:107` — TOPIC_HEDGE_RANGE_UPDATE subscription leak FIXED in this PR: `stop()` method added to `SetupScanner` that calls `message_bus.unsubscribe(TOPIC_HEDGE_RANGE_UPDATE, self._on_range_update)`. However `SetupScanner` is imported in `orchestrator_core.py` but NEVER INSTANTIATED — `stop()` is therefore never called by the orchestrator lifecycle. The leak only matters once an instance is created.
- Confidence threshold mismatch: `_wave_position_scale` uses 0.60 threshold; `_should_preemptive_hedge` uses 0.65; tests set 0.75/0.80. No single source of truth constant.

**Minor**
- `test_wave_aware_hedge.py` — 11 tests cover `_wave_position_scale` and `_should_preemptive_hedge` but ZERO integration tests cover the actual `_check_symbol` preemptive hedge flow (no test that a second SHORT is not opened when has_short is already True after a normal signal fires in the same tick).
- `apply_range_confluence_bonus` has no guard for `range_size` overflow when `range_resistance` and `range_support` are very close but non-zero (handled by `<= 0` check) but no guard for `range_support == 0` which makes division by range_size valid; the distance ratio becomes relative to range_size which is correct — no bug, just worth documenting.

**Why:** Phase 3 introduces the first cross-bot message flow (scanner → hedge_bot via TOPIC_EW_WAVE_CONTEXT; hedge_bot → scanner via TOPIC_HEDGE_RANGE_UPDATE). The `msg.data` vs `msg.payload` field name mismatch silences the range context path entirely.

**How to apply:** When reviewing MessageBus handlers always verify the field name against `AgentMessage` dataclass — it only has `.payload`, never `.data`.
