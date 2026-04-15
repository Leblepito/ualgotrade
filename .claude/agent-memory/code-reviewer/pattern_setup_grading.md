---
name: pattern_setup_grading
description: Phase 1B EW-SMC setup grading system — SetupGrade dataclass, classify_setup_grade, position_pct dead field, grade asymmetry with execute_approved_signals, wave quality bonus never called in scanner
type: project
---

SetupGrade dataclass (scanner.py:35) and classify_setup_grade() added in Phase 1B.

**Known issues found 2026-03-19:**

1. `position_pct` on SetupGrade is computed but never read anywhere — executor.py still reads `self._config.max_position_pct`, not the grade value. The grading system therefore only acts as a pass/fail filter, not as a position-size scaler, despite the dataclass implying otherwise.

2. `execute_approved_signals()` path (scanner.py:356) bypasses classify_setup_grade entirely — orchestrator-approved signals are never graded. Only the direct EW+SMC scan path at line 290 grades setups. This creates asymmetric quality enforcement.

3. `calculate_wave_quality_bonus()` (elliott_wave.py:328) is defined but never called anywhere in the live scanning or executor path. It produces a float bonus that is never applied to any setup confidence score.

4. `main.py:89` default raised 0.50 → 0.55 in this PR. `_auto_restart_bot()` at line 89 now passes 0.55, but the config-based auto-restart path at line 170 still hardcodes `min_confidence=0.30` for EWSMCBot — two different auto-restart code paths use different defaults, creating environment-dependent confidence thresholds depending on which path executes.

5. test_setup_grading.py does not test the boundary at exactly 0.55 for the C/B edge (only 0.55 B grade is tested), and the f-string log at scanner.py:292 uses f-string format instead of %-format (inconsistent with surrounding logger calls).

**How to apply:** When reviewing signal execution paths, always verify both the direct-scan path AND the orchestrator-approved-signal path apply the same quality gates uniformly.
