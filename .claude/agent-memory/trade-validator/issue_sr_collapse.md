---
name: support==resistance after OB/FVG adjustment not guarded
description: _calculate_sr_enhanced can return support >= resistance after adjustments, callers do not validate
type: project
---

_calculate_sr already validates `resistance - support >= atr` before returning. However, _calculate_sr_enhanced
(hedge_bot.py lines 401-432) adjusts support downward and resistance upward AFTER this check.

The OB/FVG adjustments can only widen the range, so support > resistance is impossible. But if both OB types
fire simultaneously (bullish OB lowers support, bearish OB raises resistance), the resulting range is wider
than what was used for position sizing (sr_cache still holds the original narrower range values).

The more concrete risk: the sr_cache is NOT updated after _calculate_sr_enhanced is called. _calculate_sr_enhanced
is not currently called anywhere in hedge_bot.py — it exists as a method but _check_symbol calls _calculate_sr
directly (line 512). The enhanced logic is dead code.

**Why:** The method was added but the call site was not updated to use it.

**How to apply:** Before deployment of OB/FVG S/R, ensure _check_symbol calls _calculate_sr_enhanced and
that the sr_cache is updated with the adjusted support/resistance so SL/TP levels are computed on the correct range.
