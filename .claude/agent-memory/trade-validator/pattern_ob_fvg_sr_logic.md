---
name: OB/FVG S/R adjustment logic and 15% proximity threshold
description: Analysis of _calculate_sr_enhanced OB proximity threshold and FVG extension logic
type: project
---

OB PROXIMITY: 15% of range_size threshold
- Formula: abs(ob["high"] - support) <= range_size * 0.15
- On a typical 4h BTCUSDT range of ~3% ($3k on $100k BTC), 15% of range = 0.45% = ~$450 zone
- This is reasonable — tighter would miss valid OBs, wider would absorb irrelevant ones
- No issue with the threshold value itself

OB DIRECTION LOGIC:
- Bullish OB near support -> lower support to ob["low"]: CORRECT
  Bullish OBs are demand zones; support at the OB low is the institutional entry zone
- Bearish OB near resistance -> raise resistance to ob["high"]: CORRECT
  Bearish OBs are supply zones; resistance at the OB high is where sellers defended

FVG LOGIC:
- Bullish FVG below support extends support down: CORRECT (unfilled demand gap acts as deeper support)
- Bearish FVG above resistance extends resistance up: CORRECT (unfilled supply gap = extended resistance)
- Both checks use strict comparison (fvg["high"] <= support, fvg["low"] >= resistance) so FVGs
  inside the range do not affect the levels — intentional and correct

DEAD CODE WARNING (as of 2026-03-19):
_calculate_sr_enhanced is never called in production code path. _check_symbol (line 512) calls
_calculate_sr directly. The enhanced method exists but has no callers. OB/FVG S/R is NOT active.
