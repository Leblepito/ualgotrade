# Telegram Bot Commands Design

**Date:** 2026-03-15
**Status:** APPROVED
**Scope:** Add interactive Telegram bot commands to AI Engine, fix 409 Conflict

## Overview

Add 8 interactive commands to the Telegram bot running in AI Engine. Remove polling from .NET backend to fix 409 Conflict. Admin-only access via chat ID whitelist.

## Commands

| Command | Description | Response |
|---|---|---|
| `/status` | Bot running state | Running/Stopped, portfolio $, PnL, open position count |
| `/start` | Start the EW-SMC bot | Confirmation + config summary |
| `/stop` | Stop the bot | Confirmation + final PnL summary |
| `/closeall` | Close all positions | List of closed positions with PnL |
| `/balance` | Wallet balance | Total balance, available, margin used |
| `/signals` | Last 5 signals | Symbol, direction, confidence, timestamp |
| `/positions` | Open positions | Symbol, direction, entry price, unrealized PnL |
| `/pnl` | P&L summary | Daily, monthly, total PnL + win rate + profit factor |

## Security

- `TELEGRAM_ADMIN_CHAT_ID` environment variable (single admin)
- Every command checks `message.chat.id == ADMIN_CHAT_ID`
- Non-admin messages are silently ignored (no response)

## Architecture Changes

### AI Engine (`ai-engine/src/services/telegram_bot.py`)
- Add command handlers using python-telegram-bot or raw Telegram Bot API polling
- Commands call existing bot functions: `bot_status()`, `start_bot()`, `stop_bot()`, `bot_close_all()`, `bot_trades()`
- Polling loop runs as asyncio task alongside the bot scan loop

### .NET Backend (`TelegramSignalService.cs`)
- Remove `getUpdates` polling (causes 409 Conflict with AI Engine)
- Keep only `sendMessage` for one-way signal notifications
- No functional change to alert delivery

## Data Flow

```
Telegram User → /command → Telegram API
                              ↓
AI Engine (polling getUpdates) → parse command
                              ↓
Bot instance (ew_smc_bot) → get data
                              ↓
AI Engine → sendMessage → Telegram User

.NET Backend → sendMessage → Telegram (one-way, no polling)
```

## Response Formatting

All responses use Telegram HTML formatting:
- Bold headers: `<b>Bot Status</b>`
- Code blocks for numbers: `<code>$1,234.56</code>`
- Emoji prefixes for visual scanning

Example `/status` response:
```
🤖 <b>EW+SMC Bot Status</b>
━━━━━━━━━━━━━━━━━
Status: 🟢 Running
Mode: Testnet
Portfolio: <code>$5,000.00</code>
Total PnL: <code>+$123.45 (+2.47%)</code>
Open Positions: <code>3</code>
Win Rate: <code>67.5%</code>
Uptime: <code>2h 34m</code>
```

## Files to Modify

1. `ai-engine/src/services/telegram_bot.py` — Add command handlers + polling loop
2. `backend/src/FinancePlatform.API/Services/TelegramSignalService.cs` — Remove getUpdates polling
3. `ai-engine/src/main.py` — Start telegram command listener on app startup

## Testing

- Send each command from admin Telegram → verify correct response
- Send command from non-admin → verify no response
- Start bot via `/start` → verify bot actually starts
- `.NET` signal alerts still delivered after polling removal
