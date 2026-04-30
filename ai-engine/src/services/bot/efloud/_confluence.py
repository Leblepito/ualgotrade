"""Efloud confluence scoring — multi-factor entry validation.

Ported from efloud-bot/engine/confluence.py with the same point weights:
single-factor signals are unreliable; high score requires several SMC
elements stacking. 0-100 scale; capped at 100.
"""

from typing import Tuple


def calc_confluence(
    is_long: bool,
    htf_bias: str,
    in_htf_fvg: bool,
    in_ote: bool,
    mtf_choch: bool,
    has_sfp: bool,
    in_ob: bool,
    ob_near_swing: bool,
    ob_at_eq: bool,
    correct_zone: bool,
    has_deviation: bool,
) -> Tuple[int, list[str]]:
    """Score 0-100 plus a list of human-readable reasons.

    Point breakdown (matches efloud-bot/engine/confluence.py):
      bias aligned                25
      MTF CHoCH                   20
      price in HTF FVG            15
      price in OB                 10  (+5 near_swing, +3 at OB EQ)
      price in OTE (0.618-0.786)  10
      SFP liquidity sweep         10
      correct premium/discount     5
      range deviation              5
    """
    score = 0
    reasons: list[str] = []

    bias_match = (
        (is_long and htf_bias == "BULL") or (not is_long and htf_bias == "BEAR")
    )
    if bias_match:
        score += 25
        reasons.append(f"HTF bias aligned ({htf_bias})")
    if mtf_choch:
        score += 20
        reasons.append("MTF CHoCH confirmation")
    if in_htf_fvg:
        score += 15
        reasons.append("Price in HTF FVG")
    if in_ob:
        score += 10
        reasons.append("Price at Order Block")
        if ob_near_swing:
            score += 5
            reasons.append("OB near swing (high conf)")
        if ob_at_eq:
            score += 3
            reasons.append("Price at OB EQ (refined entry)")
    if in_ote:
        score += 10
        reasons.append("Price in OTE (0.618-0.786)")
    if has_sfp:
        score += 10
        reasons.append("SFP liquidity sweep")
    if correct_zone:
        score += 5
        reasons.append("Correct premium/discount zone")
    if has_deviation:
        score += 5
        reasons.append("Range deviation")

    return min(score, 100), reasons
