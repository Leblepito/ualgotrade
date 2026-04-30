# Efloud Cutover Verification Report

> Template — fill the blanks during testnet → mainnet rollout. Each Faz
> commit on `efloud-integration` references this doc.

## Pre-Cutover State

- **Branch**: `efloud-integration`
- **Final commit**: `<git rev-parse HEAD>`
- **Stack**: Vercel (frontend) + Railway (backend, ai-engine) + Supabase (DB)
- **Migration applied**: `065_efloud_state.sql` — verify with
  `\dt ualgo_bot_config` + `\dt ualgo_efloud_state`

## Step 1 — Switch to efloud strategy (testnet only)

- Action: PATCH `/setups/bot/strategy` with `{"strategy":"efloud","testnet":true}`
- Expected: 200, `ualgo_bot_config.strategy = 'efloud'`
- Result: ☐ done   timestamp: ____________________

## Step 2 — Run the 6-step automated verification

```bash
AI_ENGINE_URL=https://<railway-ai-engine>.up.railway.app \
JWT=<admin-bearer> \
ai-engine/scripts/verify_efloud_testnet.sh
```

Steps verified (script asserts each before continuing):

1. ☐ `GET /health` → 200
2. ☐ `GET /setups/bot/strategy` → strategy=efloud, testnet=true
3. ☐ `POST /setups/bot/start` with `{"strategy":"efloud"}` → 200, then `is_running=true`
4. ☐ Cycle progress: after 5 minutes, `cycle_count > 0`
5. ☐ `GET /setups/bot/positions` → 200, list (empty on fresh start is fine)
6. ☐ `GET /setups/bot/config` → 200, no plaintext API key shape in response

Script output: ☐ all 6 PASS

Notes / surprises observed:
- ____________________________________________________________
- ____________________________________________________________

## Step 3 — Frontend smoke test

URL: https://u2algo.vercel.app/admin/bots

- ☐ `EfloudConfigPanel` renders with current strategy + risk knobs
- ☐ Toggling a slider + Save updates `ualgo_bot_config` (verify with
  `psql -c "SELECT * FROM ualgo_bot_config"`)
- ☐ Mainnet flip blocked when `EFLOUD_ALLOW_MAINNET` is unset (403)

## Step 4 — 1-hour testnet soak

Procedure:

1. Bot is running under strategy=efloud, testnet=true (Step 2 left it running)
2. Watch `docker logs ai-engine -f` (or Railway logs) for 60 minutes
3. After 60 min, recheck `GET /setups/bot/status`

Acceptance:

- ☐ No unhandled exceptions in logs
- ☐ Circuit breaker not tripped (check `ualgo_efloud_state.breaker_state`)
- ☐ At least 1 cycle completed (cycle_count > 0)
- ☐ No telegram error alerts fired
- ☐ Final cycle count: ____    Telegram errors: ____    Soak window: ___-___ UTC

## Step 5 — Decision

| Outcome   | Next step                                                  |
|-----------|------------------------------------------------------------|
| All ✅    | Proceed to mainnet cutover (Faz 7) — requires user approval |
| Issues found | File issue, fix on branch, re-run from Step 2          |

Decision: ☐ proceed   ☐ rollback   ☐ blocker filed

Signed off by: ____________   Date: ____________

---

## Faz 7 — Mainnet cutover (USER APPROVAL REQUIRED)

> Do NOT execute without explicit operator approval based on Step 5.

1. Set Railway env: `EFLOUD_ALLOW_MAINNET=1`, redeploy ai-engine
2. PATCH `/setups/bot/strategy` with `{"testnet":false}` — should now succeed
3. Start bot: POST `/setups/bot/start` with `{"strategy":"efloud"}`
4. Watch first 60 minutes manually + manually approve the first opened position
5. If anything looks off: PATCH `/setups/bot/strategy` `{"testnet":true}`
   then POST `/setups/bot/stop`
