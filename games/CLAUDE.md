# u2Algo Games — Next.js 16 Educational Trading Games

## Quick Start
```bash
npm run dev          # Dev server (http://localhost:3001)
npm run build        # Production build
npx tsc --noEmit     # Type check
```

## Tech Stack
- **Framework**: Next.js 15.3 + React 19 + TypeScript 5.9
- **Styling**: Tailwind CSS 4.1
- **Game Engine**: Phaser 3.90 (5 scenes)
- **3D**: Meshy AI API for 3D model generation
- **Fonts**: Inter (body), Space Grotesk (headings, `font-space`)
- **Auth**: JWT via shared .NET backend
- **Deploy**: Railway (standalone output)

## Project Structure
```
app/
  page.tsx                    # Games hub — filters, GlobalProgress, achievement toasts
  layout.tsx                  # Root layout (Inter + Space Grotesk fonts, dark theme)
  globals.css                 # Tailwind + 12 animation classes
  error.tsx                   # Error boundary
  rooster-arena/page.tsx      # Rooster Arena RPG (Phaser battle + story chapters)
  block-master/page.tsx       # Block Master — SMC pattern recognition (canvas)
  bollinger-storm/page.tsx    # Bollinger Storm — band state quiz (Phaser)
  market-pacman/page.tsx      # Market Pacman — arcade maze (Phaser + virtual joystick)
  trading-arena/page.tsx      # Trading Arena — scenario decisions + swipe gestures
  swing-tycoon/page.tsx       # Swing Tycoon — simulated market trading (Phaser)
  predict/page.tsx            # Price Prediction — UP/DOWN betting (1.85x)
  bot-bet/page.tsx            # Bot Bet — predict bot trade outcome (2.0x)
  wallet/page.tsx             # Wallet — balance, shop, achievements, transactions
  leaderboard/page.tsx        # Global leaderboard
  api/
    meshy/route.ts            # Meshy 3D API proxy
    [...proxy]/route.ts       # Generic API proxy → .NET backend :8080
  health/route.ts             # Health check

lib/
  xp.ts                       # XP system — 16 sources, 5000/day limit, server sync
  progression.ts              # Cross-game progression — levels 1-100, titles, game stats
  achievements.ts             # 20 achievements (5 categories), auto-check + persist
  shop.ts                     # u2Coin shop — 6 cosmetic items, async purchase
  touch.ts                    # Mobile: SwipeDetector, PhaserVirtualJoystick, vibrate()
  phaser-config.ts            # Phaser config factory — mobile-aware (FIT mode, 30fps)
  auth.ts                     # JWT auth (signIn, signUp, getMe, signOut, refresh)
  api.ts                      # API client (wallet, bets, history)
  types.ts                    # Transaction, Prediction, BotBet types
  publicEnv.ts                # API base URL (SSR-safe)
  social-share.ts             # Share game results
  webgl-detect.ts             # WebGL availability check
  rooster/                    # Rooster Arena engine (9 modules)
    types.ts                  # Rooster, BattleState, MoveType, DifficultyType
    moves.ts                  # 6 moves: peck, wing_strike, heavy_kick, dodge, taunt, fury
    stats.ts                  # Stat generation, XP curves, power rating
    battle.ts                 # Turn-based engine — initBattleState, executeTurn
    ai.ts                     # AI opponent generation by difficulty
    storage.ts                # localStorage rooster persistence (SSR-safe)
    wallet.ts                 # Battle bet placement + offline queue
    meshy.ts                  # Meshy 3D model API client
    index.ts                  # Barrel export
  scenes/
    RoosterArenaScene.ts      # RPG battle — 6 moves, particles, camera shake
    BlockMasterScene.ts       # Candlestick pattern quiz
    BollingerStormScene.ts    # Bollinger band state identification
    MarketPacmanScene.ts      # Arcade maze — virtual joystick on mobile
    SwingTycoonScene.ts       # Simulated market — buy/sell, draggable SL/TP

components/
  rooster/
    RoosterCreator.tsx        # 4-step creation wizard
    RoosterCard.tsx           # Rooster display card
    StatBars.tsx              # Animated HP/ATK/DEF/SPD/STA bars
  games/
    GameGrid.tsx              # Game card grid layout
    GameCard.tsx              # Individual game card (GameCardData type)
    GameFilters.tsx           # Category filter tabs
    GlobalProgress.tsx        # Level badge + XP bar + achievements + u2Coin
    ProgressBar.tsx           # Simple XP progress bar
    ShareButtons.tsx          # X/Telegram/Copy share
    CoinBalance.tsx           # u2Coin display
    ActiveBets.tsx            # Active prediction/bet list
    BetHistory.tsx            # Bet history log
    CountdownTimer.tsx        # Countdown display
  PhaserGame.tsx              # React ↔ Phaser bridge (SSR-safe dynamic import)
  FPSMonitor.tsx              # Dev FPS counter
  WebGLFallback.tsx           # WebGL not available message
  SiteNav.tsx                 # Top navigation
  SiteFooter.tsx              # Footer

hooks/
  useCoinBalance.ts           # Wallet polling (30s interval)
  useActiveBets.ts            # Active predictions/bets (15s interval)
```

## All Games (10 routes)
| Route | Game | Engine | Type | Teaching Concept |
|-------|------|--------|------|-----------------|
| `/rooster-arena` | Rooster Arena | Phaser | RPG/Battle | 6 moves = trading terms (Peck→Scalp, Fury→Momentum) |
| `/swing-tycoon` | Swing Tycoon | Phaser | Trading Sim | Buy/sell timing, SL/TP placement, PnL management |
| `/block-master` | Block Master | Canvas | Pattern Quiz | Order Blocks, FVG identification |
| `/bollinger-storm` | Bollinger Storm | Phaser | Pattern Quiz | Squeeze vs Expansion vs Normal |
| `/market-pacman` | Market Pacman | Phaser | Arcade | Market maze, coin collection, ghost avoidance |
| `/trading-arena` | Trading Arena | React | Decision | Long/Short/Skip scenarios, bot config analysis |
| `/predict` | Price Prediction | React | Betting | BTC/ETH/SOL/BNB direction (1.85x payout) |
| `/bot-bet` | Bot Bet | React | Betting | AI bot trade outcome prediction (2.0x payout) |
| `/wallet` | Wallet | React | Account | u2Coin balance, shop, achievements, transactions |
| `/leaderboard` | Leaderboard | React | Social | Rankings, stats |

## Cross-Game Systems

### Progression (`lib/progression.ts`)
- **Levels**: 1-100, XP scaling 100 * (1 + (level-1) * 0.15)
- **Titles**: Novice (1-10), Trader (11-25), Analyst (26-50), Strategist (51-75), Master (76-100)
- **Per-game stats**: played, completed, highScore, lastPlayed, totalScore
- **Daily streak**: consecutive login days tracked
- **GameId**: `block_master | bollinger_storm | market_pacman | trading_arena | rooster_arena | bot_bet | swing_tycoon`

### Achievements (`lib/achievements.ts`)
20 achievements across 5 categories:
- **Beginner** (5): First Steps, XP Hunter, Winner Winner, Getting Started, Explorer
- **Master** (5): Pattern Master, Band Expert, Coin Collector, Trader Rank, Analyst Rank
- **Streak** (4): On Fire (3d), Dedicated (7d), Unstoppable (30d), Regular Player (10 games)
- **Collection** (3): Completionist (all 6), Champion (win all), Veteran (50 games)
- **Social** (3): Strategist Rank, Grand Master, XP Legend (10k)

### XP System (`lib/xp.ts`)
```
block_master_complete: 50    | block_master_perfect: 150
bollinger_storm_complete: 50 | bollinger_storm_perfect: 150
market_pacman_complete: 75   | trading_arena_complete: 75
swing_tycoon_complete: 75    | swing_tycoon_perfect: 200
predict_correct: 25          | bot_bet_correct: 25
rooster_battle_win: 100      | rooster_battle_loss: 25
rooster_create: 50           | rooster_level_up: 75
daily_login: 10              | streak_bonus: 20
```
Daily limit: 5000 XP. localStorage cache + server POST with offline retry queue.

### Shop (`lib/shop.ts`)
| Item | Cost | Category | Duration |
|------|------|----------|----------|
| Gold Border | 500 | border | Permanent |
| Neon Border | 800 | border | Permanent |
| Neon Theme | 1000 | theme | Permanent |
| XP Boost | 2000 | boost | 24h |
| Lucky Charm | 3000 | badge | Permanent |
| Fire Badge | 5000 | badge | Permanent |

### Mobile Touch (`lib/touch.ts`)
- `SwipeDetector` — reusable swipe (up/down/left/right/tap) with touchcancel handling
- `createPhaserJoystick()` — Phaser-native virtual joystick with cleanup
- `isMobile()`, `isPortrait()`, `vibrate()`, `shouldShowRotateHint()`
- All button min-height: 44px on mobile (Apple HIG)

## Phaser 3.90 Rules
- Import: `import * as Phaser from "phaser"`
- Slow-motion: `this.time.timeScale`
- Particles: `this.add.particles(x, y, key, config)`
- Runtime texture: `load.image` + `load.start()` + `filecomplete` event
- Camera effects: `this.cameras.main.shake()` / `.flash()`
- Dynamic import in page.tsx (SSR disabled): `dynamic(() => import(...))`
- Mobile: `Scale.FIT` + 30fps target + `activePointers: 2`
- Cleanup: `shutdown()` must destroy timers, tweens, listeners, joystick
- SFX: module-level AudioContext singleton (prevent leak on scene restart)

## Design System
```
Glass panel:  bg-slate-900/60 backdrop-blur-xl border border-white/10
Glass card:   bg-slate-800/40 backdrop-blur-md border border-white/5
Text gradient: bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-600
Accent cyan:  #00f0ff
Success:      #00ff88
Danger:       #ff3366
Warning:      #ffaa00
Corners:      rounded-xl (cards), rounded-2xl (panels)
```

## Auth & Wallet
- JWT stored in `localStorage` as `ukeytr_games_access_token`
- Auto-refresh on 401 response
- Wallet polling every 30s via `useCoinBalance()` hook
- Backend proxy: `/api/[...proxy]` → `.NET backend :8080`

## Storage Pattern
All localStorage access is SSR-safe:
```typescript
if (typeof window === "undefined") return defaultValue;
```
Singletons: `roosterStorage`, progression, achievements, shop

## Key Rules
- Every game teaches a trading concept
- u2Coin is virtual currency — label as "sanal para" / "oyun parasi"
- All localStorage access must be SSR-guarded
- Phaser scenes are dynamically imported (never SSR)
- Mobile first — touch targets >= 44px, swipe gestures, virtual joystick
- `recordGamePlay()` + `recordGameComplete()` + `checkAchievements()` in every game
- Follow existing barrel export pattern for new modules

## Animations (globals.css)
Available utility classes:
- `.animate-fade-in` (0.25s), `.animate-slide-in` (0.3s)
- `.animate-damage-float` (1s), `.animate-victory-bounce` (0.6s infinite)
- `.animate-defeat-fall` (0.8s), `.animate-stat-fill` (0.8s)
- `.animate-xp-fill` (1s, 0.3s delay), `.animate-level-up-overlay` (3s)
- `.animate-level-up-glow` (1.5s infinite), `.animate-combo-pulse` (0.3s)
- `.animate-pulse-glow` (2s infinite)
- All respect `prefers-reduced-motion`

## Game Page Template
```tsx
"use client";
import { recordGamePlay, recordGameComplete } from "@/lib/progression";
import { checkAchievements } from "@/lib/achievements";
import { addXP, XP_TABLE } from "@/lib/xp";
import { vibrate } from "@/lib/touch";

// State: "menu" → "playing" → "gameover"
// On start: recordGamePlay("game_id")
// On end: addXP("source") + recordGameComplete("game_id", score) + checkAchievements()
// Mobile: swipeHandlers() or createPhaserJoystick(), min-h-[48px] buttons
```

## DOKUNMA (Baska terminal'in sorumlulugunda)
- `frontend/` → FRONTEND terminal'i
- `backend/` → BACKEND terminal'i
- `ai-engine/` → AI-ENGINE terminal'i
- `school/` → SCHOOL terminal'i
- `office/` → Supervisor sistemi
