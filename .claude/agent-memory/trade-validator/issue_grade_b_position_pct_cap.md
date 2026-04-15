---
name: Grade B 4% + regime scale can exceed 2% risk cap only if SL is distant
description: scanner.py Grade B at 4% position is fine alone, but with regime position_scale applied in hedge_bot the effective size could vary; scanner does not apply regime scaling
type: project
---

scanner.py classify_setup_grade assigns Grade B → 4% position. This feeds into
execute_trade which uses the grade's position_pct directly.

However hedge_bot._get_scaled_position_pct multiplies config.position_pct by regime.position_scale.
scanner.py does NOT call _get_scaled_position_pct — it passes grade.position_pct directly
to execute_trade. So regime scaling is absent in the scanner path.

For Grade A+ (10%): if SL distance is 0.5% (tight), risk = 10% * 0.5% = 0.05% — well within 2%.
If SL distance is 20% (loose, rare for crypto but possible on 4h), risk = 10% * 20% = 2% — exactly at cap.

The 2% max_risk_pct hard cap in _open_hedge (line 604) DOES guard this — it clamps position_usdt
down. But scanner.py's execute_trade path is a different code path (executor.execute_trade) that
may or may not apply the same guard. Cannot confirm without reading executor.py.

**How to apply:** When reviewing executor.py, verify the 2% risk cap is enforced there, not only in
hedge_bot's _open_hedge. If not present, Grade A+ could risk more than 2% on wide-SL setups.
