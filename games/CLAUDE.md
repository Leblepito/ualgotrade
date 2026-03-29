# u2Algo Games — Next.js 16 Educational Trading Games

## Quick Start
```bash
npm run dev          # Dev server (http://localhost:3001)
npm run build        # Production build
```

## Tech Stack
- **Framework**: Next.js 16 + React 19 + TypeScript
- **Styling**: Tailwind CSS 4
- **Game Engine**: Phaser 3.90 (2D games)
- **3D**: Meshy AI API for 3D model generation
- **Auth**: Shared auth with main platform via cookies
- **Deploy**: Railway

## Project Structure
```
app/
  page.tsx                    # Games hub / directory
  layout.tsx                  # Root layout
  globals.css                 # Tailwind + game animations
  rooster-arena/page.tsx      # Rooster Arena RPG (main game)
  block-master/page.tsx       # Block Master puzzle game
  bollinger-storm/page.tsx    # Bollinger Bands shooter
  bot-bet/page.tsx            # Bot betting game
  market-pacman/page.tsx      # Market Pac-Man
  trading-arena/page.tsx      # Trading arena
  predict/page.tsx            # Prediction game
  wallet/page.tsx             # u2Coin wallet
  leaderboard/page.tsx        # Global leaderboard
  api/
    meshy/route.ts            # Meshy 3D API proxy
    [...proxy]/route.ts       # Generic API proxy

lib/
  rooster/                    # Rooster Arena game engine
    types.ts                  # Core types (Rooster, BattleState, etc.)
    moves.ts                  # 6 battle moves
    stats.ts                  # Stat generation, XP, levels
    battle.ts                 # Turn-based battle engine (18KB)
    ai.ts                     # AI opponent generation
    storage.ts                # localStorage persistence (SSR-safe)
    wallet.ts                 # Betting system
    meshy.ts                  # Meshy 3D API client
    ai-features.ts            # Claude API (askMaster, chronicle, reaction)
    story/                    # Story Chapters mode
      types.ts                # Chapter, Dialogue, CulturalCard, BossConfig
      chapters.ts             # 5 chapters (Kanchanaburi→Bangkok→Bali→Manila→Ayutthaya)
      progress.ts             # Story progress persistence
      index.ts                # Barrel
    world/                    # Arena backgrounds
      types.ts                # ArenaTheme config
      backgrounds.ts          # Phaser Graphics API themed backgrounds
      index.ts                # Barrel
    index.ts                  # Main barrel file
  scenes/
    RoosterArenaScene.ts      # Phaser 3.90 battle scene
    BlockMasterScene.ts       # Block Master Phaser scene
    MarketPacmanScene.ts      # Pac-Man Phaser scene
    BollingerStormScene.ts    # Bollinger Storm Phaser scene
  xp.ts                       # Global XP system
  auth.ts                     # Authentication
  api.ts                      # API client

components/
  rooster/                    # Rooster Arena components (10 files)
    RoosterCreator.tsx        # 4-step rooster creation wizard
    RoosterCard.tsx           # Rooster card display
    StatBars.tsx              # Animated stat bars
    NPCAvatar.tsx             # NPC avatar with glow
    DialogueBox.tsx           # Typewriter dialogue
    StoryMap.tsx              # Story chapter map
    ChapterIntro.tsx          # Chapter title card
    CulturalCard.tsx          # Flip cultural fact card
    WiseDojo.tsx              # AI Q&A overlay
    EpicChronicle.tsx         # Post-battle narrative
  games/                      # Shared game components
    GameGrid.tsx, GameCard.tsx, ShareButtons.tsx, etc.
  PhaserGame.tsx              # React ↔ Phaser bridge
  SiteNav.tsx, SiteFooter.tsx # Layout components
```

## Design System
```
Glass panel:  bg-slate-900/60 backdrop-blur-xl border border-white/10
Glass card:   bg-slate-800/40 backdrop-blur-md border border-white/5
Text gradient: bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-600
Accent cyan:  #00f0ff
Success:      #00ff88
Danger:       #ff3366
Warning:      #ffaa00
```

## Phaser 3.90 Rules
- Import: `import * as Phaser from "phaser"`
- Slow-motion: `this.time.timeScale`
- Particles: `this.add.particles(x, y, key, config)`
- Runtime texture: `load.image` + `load.start()` + `filecomplete` event
- Camera effects: `this.cameras.main.shake()` / `.flash()`
- Dynamic import in page.tsx (SSR disabled): `dynamic(() => import(...))`

## All Games
| Route | Game | Type | Key Concept |
|-------|------|------|-------------|
| `/rooster-arena` | Rooster Arena | RPG/Battle | 6 moves mapped to trading terms (Peck→Scalp, Fury→Momentum) |
| `/predict` | Price Prediction | Betting | BTC/ETH/SOL/BNB direction (5m-4h), 1.85x payout |
| `/bot-bet` | Bot Trade Betting | Betting | Bet on AI bot trade outcome, 2.0x payout |
| `/block-master` | Block Master | Pattern Recognition | Identify Order Blocks/FVG from candlesticks |
| `/bollinger-storm` | Bollinger Storm | Pattern Recognition | Identify Squeeze/Expansion/Normal states |
| `/market-pacman` | Market Pacman | Phaser Arcade | 19x13 maze with market metaphors |
| `/trading-arena` | Trading Arena | Decision Making | 7 rounds of trading scenario decisions |
| `/wallet` | Wallet | Account | u2Coin history & daily bonus |
| `/leaderboard` | Leaderboard | Social | Top traders & rankings |

## Rooster Arena Game Flow
**Free Battle**: Roster → Select (difficulty + bet) → Matchmaking → Battle (Phaser) → Result
**Story Mode**: Story Map → Chapter Intro → Dialogue → Battle (themed bg) → Story Result (cultural cards + chronicle)
**Difficulty**: Easy (1.0x XP) / Normal (1.5x XP) / Hard (2.0x XP)
**Bets**: 0 / 100 / 500 / 1000 u2Coin per battle

## XP System (`lib/xp.ts`)
- Daily limit: 5000 XP
- Level curve: 100 XP base, +15% per level
- Sources: game completions, predictions, battles, daily login
- localStorage cache + server sync (offline resilient)

## Auth & Wallet
- JWT stored in `localStorage` as `ukeytr_games_access_token`
- Auto-refresh on 401 response
- Wallet polling every 30s via `useCoinBalance()` hook
- Backend proxy: `/api/[...proxy]` → `.NET backend :8080`

## Storage Pattern
All localStorage access is SSR-safe:
```typescript
function isStorageAvailable(): boolean {
  if (typeof window === "undefined") return false;
  // ... probe test
}
```
Singletons: `roosterStorage`, `storyProgress`

## Key Rules
- Every game teaches a trading concept (RSI, Bollinger, etc.)
- u2Coin is virtual currency — label as "sanal para" / "oyun parasi"
- All localStorage access must be SSR-guarded
- Phaser scenes are dynamically imported (never SSR)
- Follow existing barrel export pattern for new modules
- Keep bundle sizes reasonable — lazy load heavy components

## Animations (globals.css)
Available utility classes:
- `.animate-fade-in`, `.animate-slide-in`
- `.animate-damage-float`, `.animate-victory-bounce`, `.animate-defeat-fall`
- `.animate-stat-fill`, `.animate-xp-fill`
- `.animate-level-up-glow`, `.animate-level-up-overlay`
- `.animate-combo-pulse`, `.animate-pulse-glow`
- `.animate-chapter-intro`, `.animate-story-glow`, `.animate-card-flip-hint`
- All respect `prefers-reduced-motion`
