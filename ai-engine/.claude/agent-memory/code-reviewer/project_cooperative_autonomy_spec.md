---
name: cooperative_autonomy_spec_review
description: Findings from reviewing 2026-03-19-hedge-full-integration-design.md spec
type: project
---

Spec reviewed 2026-03-19. Key gaps found:

1. `SharedWalletService` has no `allocated` field — spec's `shared_wallet_allocated` field does not exist in the singleton; only `total_balance` and `available_balance` are tracked. Spec must compute allocated as total minus available.

2. `start_bot()` in utils.py has no `cooperative_mode` parameter — spec adds it to `StartBotRequest` (Pydantic model) but the downstream `start_bot()` function signature must also change, and config save must write `cooperative_mode: true` into `/tmp/bot_last_config.json` under the `ew_smc` key.

3. `bot_last_config.json` already supports separate `ew_smc` and `hedge` sub-keys (main.py lines 157–181). Spec's auto-restart proposal is already implemented; spec just needs a `cooperative_mode` flag in the `ew_smc` sub-key to trigger auto-start of hedge on restart.

4. `GET /setups/bot/positions` builds its response inline in setups.py (lines 626-702) — no source field exists. Hedge positions come from `_hedge_bot.get_positions()` which also has no `source` field. Both must be augmented.

5. Stop handler does not know if cooperative was active — cooperative flag must be persisted in memory (module-level variable or bot state) so that `/bot/stop` can conditionally stop the hedge bot.

6. BotGrid.tsx currently allows independent start/stop of hedge via handleToggle — this conflicts with cooperative mode. Spec says clicking hedge card should navigate to EW-SMC dashboard, but the existing toggle button would still call `/api/bot?action=stop&botId=hedge` directly.

7. `close-all` emergency endpoint only closes EW-SMC positions — hedge positions are not touched. Spec does not address this gap.

**Why:** These are gaps between what the spec describes and what the actual code implements.
**How to apply:** Flag these gaps before implementation begins so the developer addresses them in the implementation PR.
