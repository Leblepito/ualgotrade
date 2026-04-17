# Auto-Restart + PnL Tracking — Design Spec

## Goal

1. Bots auto-restart on deploy/crash with last saved config
2. PnL tracking visible on frontend dashboard

## Auto-Restart

### Config Persistence
On every `start_bot()` call, save config to `/tmp/bot_last_config.json`:
```json
{
  "ew_smc": {"mode": "live", "symbols": [...], "leverage": 5, ...},
  "hedge": {"symbols": [...], "leverage": 5, "timeframe": "4h", ...}
}
```

### Startup Hook
In `main.py` `@app.on_event("startup")`:
1. Read `/tmp/bot_last_config.json`
2. If `ew_smc` config exists → `start_bot(**config)`
3. If `hedge` config exists → `start_hedge_bot(config)`
4. Log: "Auto-restarted N bots from saved config"

### Files
| File | Change |
|------|--------|
| `bot/orchestrator.py` | Save config to JSON on start, load on startup |
| `hedge_bot.py` | Save config to JSON on start |
| `main.py` | Startup hook reads config + auto-starts |

## PnL Dashboard

### Already Available in bot_status()
- `total_pnl`, `daily_pnl`, `monthly_pnl`
- `win_count`, `loss_count`, `win_rate`
- `profit_factor`, `avg_win`, `avg_loss`

### Frontend Changes (BotDashboard.tsx)
Add PnL summary cards above positions in Overview tab:
- **Daily PnL** card (green/red based on value)
- **Total PnL** card
- **Win Rate** card with W/L count
- **Profit Factor** card

These values already come from `status` API response — just need to display them prominently.
