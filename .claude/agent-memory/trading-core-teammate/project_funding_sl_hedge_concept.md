---
name: Funding Rate SL-Proximity Hedge Concept
description: Full risk/reward analysis of SL-Hedge concept — quantitative scenarios, worst cases, and build recommendations (2026-03-19)
type: project
---

User requested assessment of opening a counter-position (hedge) just before SL triggers, with size dynamically adjusted by funding rate. Verdict: viable as an opt-in feature for BTC/ETH only, not default. Full quantitative analysis completed 2026-03-19.

**Why:** Funding rate signals market sentiment beyond its direct carry cost. High positive funding = overleveraged longs = likely further dump = hedging a LONG at SL is both cheap (shorts get paid) and directionally correct.

**How to apply:** Implementation lives in `hedge_agent.py` (new Check 4 block) and `hedge_coord.py` (new "sl_proximity" action branch). Formula: `hedge_pct = clamp(70 + funding_rate_pct × 300, 50, 70)` — cap at 70% (not 100%) to limit worst-case amplification. Trigger offset: 2.0% from SL price (not 1.5% — too narrow for BTC noise). Randomize ATR multiplier: ATR×(0.12–0.18) to prevent MM exploitation.

**Key quantitative findings (BTC $70K, SL $68K, 75% hedge size):**
- Scenario A (stop hunt, recovery): SL-Hedge WORSE by $219 per $10K position
- Scenario B (genuine breakdown): SL-Hedge BETTER by $146 per $10K position
- Expected value at 35% stop-hunt rate: +$18.25 per $10K, +$0.91 at real $500 position size
- EV flips negative if stop-hunt frequency exceeds ~55% (common on altcoins, ranging markets)
- Worst case: hedge SL fires on recovery THEN LONG SL fires → 2.75× normal SL loss

**Build constraints:**
- BTC/ETH only (gap risk too high on alts — 30%+ STOP_LIMIT non-fill rate)
- Only when funding_rate > +0.02% for LONGs (edge is directionally confirmed)
- Use STOP_MARKET for hedge trigger, not STOP_LIMIT (guaranteed execution over fill quality)
- hedge_sl_pct: 2.0% (not 3.0% — limits worst-case additional loss to 1.5% of position)
- hedge_tp_pct: 3.0% (wider for genuine breakdowns)
- Auto-disable if 3 consecutive hedge positions hit SL (not TP) → suspend 24h
- Reconciler must NOT cancel _is_hedge=True positions when parent trade closes

**New BotConfig fields needed:**
- sl_hedge_enabled: bool = False (master switch, off by default)
- sl_hedge_min_funding_pct: float = 0.02
- sl_hedge_tier1_only: bool = True
- sl_hedge_max_daily_loss: float = 50.0

**Funding staleness guard:** reject if next_funding_time is >8h past expected (data older than one cycle).
