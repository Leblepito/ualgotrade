# Mobile Optimization + Cross-Game Progression Design

**Date**: 2026-03-28
**Author**: Claude Code
**Status**: Approved

## Problem

1. Games are desktop-first — mobile users (majority) have poor UX with no touch controls on most games
2. No unified progression across 6 games — XP exists per-action but no cross-game level/achievement system
3. No achievement/badge system to drive retention

## Architecture

### A) Mobile Optimization

#### Shared Touch Utilities (`games/lib/touch.ts`)
- `TouchSwipeDetector` class — reusable swipe detection (up/down/left/right/tap)
- `VirtualJoystick` — Phaser-native joystick for arcade games (Market Pacman, Bollinger Storm)
- Mobile detection utility: `isMobile()`, `isPortrait()`
- Haptic feedback wrapper: `vibrate(pattern)`

#### Per-Game Mobile Changes
| Game | Current | Mobile Enhancement |
|------|---------|-------------------|
| Market Pacman | Swipe exists | Add virtual joystick overlay, larger touch area |
| Bollinger Storm | Click buttons | Touch-friendly buttons, larger hit areas |
| Block Master | Canvas click | Larger button grid, touch feedback |
| Trading Arena | Click buttons | Swipe left=Short, right=Long, up=Skip gesture |
| Rooster Arena | Phaser buttons | Mobile gesture controls (tap attack, swipe defend) |
| Bot Bet | Click buttons | Touch-optimized bet cards |

#### Responsive Layout Rules
- Min viewport: 320px width (iPhone SE)
- Phaser games: `Scale.FIT` on mobile, `Scale.RESIZE` on desktop
- All button min-height: 44px (Apple HIG touch target)
- Landscape lock hint for Phaser games on mobile

### B) Cross-Game Progression (`games/lib/progression.ts`)

#### Data Model
```typescript
interface PlayerProgression {
  totalXP: number;
  level: number;                    // 1-100
  gamesPlayed: Record<string, number>;
  gamesCompleted: Record<string, number>;
  highScores: Record<string, number>;
  achievements: Achievement[];
  lastActivity: string;            // ISO date
}

interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: 'beginner' | 'master' | 'streak' | 'collection' | 'social';
  unlockedAt: string | null;
  progress: number;               // 0-1
  target: number;
}
```

#### Achievement Categories (20 badges)
- **Beginner** (5): First game each type, first 100 XP, first win
- **Master** (5): Perfect scores, all games completed, level milestones
- **Streak** (4): 3-day streak, 7-day, 30-day, win streak
- **Collection** (3): Play all 6 games, win in all, max level rooster
- **Social** (3): Share score, reach leaderboard top 10, earn 10k u2Coin

#### Level System (reuses existing `getLevelInfo` from xp.ts)
- Levels 1-100 (existing caps at 999 but display capped at 100 for UX)
- XP scaling: 100 * (1 + (level-1) * 0.15) per level
- Title system: Novice (1-10), Trader (11-25), Analyst (26-50), Strategist (51-75), Master (76-100)

### C) UI Components

#### `games/components/games/GlobalProgress.tsx`
Enhanced ProgressBar with:
- Level badge with title
- XP bar with daily limit indicator
- Achievement count / recent unlock
- u2Coin balance inline
- Compact mode for in-game headers

#### Updated Hub Page (`games/app/page.tsx`)
- Show player level + title prominently
- Per-game stats on GameCard (plays, high score, completion %)
- Recent achievements section
- u2Coin balance = "sanal para" (virtual currency) label

## Storage
- localStorage primary (existing pattern from xp.ts)
- Server sync when authenticated (POST /api/xp/add already exists)
- Achievement unlock stored in localStorage, synced to server

## Files to Create/Modify
| Action | File |
|--------|------|
| CREATE | `games/lib/progression.ts` |
| CREATE | `games/lib/achievements.ts` |
| CREATE | `games/lib/touch.ts` |
| CREATE | `games/components/games/GlobalProgress.tsx` |
| MODIFY | `games/lib/xp.ts` — add game tracking hooks |
| MODIFY | `games/components/games/ProgressBar.tsx` — upgrade to GlobalProgress |
| MODIFY | `games/lib/scenes/MarketPacmanScene.ts` — virtual joystick |
| MODIFY | `games/lib/scenes/BollingerStormScene.ts` — larger touch targets |
| MODIFY | `games/lib/scenes/RoosterArenaScene.ts` — mobile gesture controls |
| MODIFY | `games/app/trading-arena/page.tsx` — swipe gestures |
| MODIFY | `games/app/block-master/page.tsx` — larger touch targets |
| MODIFY | `games/app/page.tsx` — global progress + achievements |
| MODIFY | `games/lib/phaser-config.ts` — mobile-aware config |

## Constraints
- u2Coin is NOT real money — always label "sanal para" / "virtual currency"
- No backend dependency for progression (localStorage first, server sync optional)
- 30fps minimum target on mobile
- No new npm packages (Phaser has built-in touch support)
