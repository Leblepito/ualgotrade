# Tournament System + Fibonacci Tower Design

**Date**: 2026-03-29
**Status**: Approved

## A) Tournament System

### Types
- **Daily**: 24h duration, single best score counts, resets at UTC midnight
- **Weekly**: 7 days, cumulative score (sum of all submissions)

### Data Model (localStorage + server sync)
```typescript
interface Tournament {
  id: string;
  type: "daily" | "weekly";
  gameId: GameId;
  title: string;
  startsAt: string; // ISO
  endsAt: string;   // ISO
  entryFee: number; // u2Coin (0 = free)
  prizePool: number;
  maxParticipants: number;
  rules: string;
}

interface TournamentEntry {
  odedtournamentId: string;
  odedplayerId: string;
  score: number;
  submittedAt: string;
  gameId: GameId;
}

interface TournamentLeaderboard {
  entries: Array<{ rank: number; displayName: string; score: number; isMe: boolean }>;
  totalParticipants: number;
}
```

### Tournament Page (/tournament)
- Active tournaments list with countdown timers
- Join button (free or entry fee deduction)
- Live leaderboard per tournament (polling 15s, no WebSocket for V1)
- Prize breakdown display
- Achievement: "Tournament Victor" badge on first win

### Game Integration
Every game's `onGameEnd` callback checks for active tournament:
```typescript
if (activeTournament) submitTournamentScore(tournament.id, score);
```

### Files
| Action | File |
|--------|------|
| CREATE | `games/lib/tournament.ts` |
| CREATE | `games/app/tournament/page.tsx` |

## B) Fibonacci Tower

### Concept
Fibonacci retracement level identification game. Player sees a price chart with a swing high→low (or low→high), must pick the correct Fibonacci level where price is currently trading.

### Mechanics
- 10 rounds, difficulty increases (clearer → subtle patterns)
- Each round: generated price chart + swing + current price at a Fibonacci level
- Player taps one of 5 buttons: 23.6%, 38.2%, 50%, 61.8%, 78.6%
- Correct = tower grows (+1 floor), Wrong = tower shakes (3 strikes = collapse)
- Score: correct_answers * 100 + streak_bonus * 25 - mistakes * 50
- Perfect game (10/10) = bonus XP

### Price Generator
```
swing_high = 100 + random * 50
swing_low = swing_high - (20 + random * 30)
fib_levels = [23.6, 38.2, 50, 61.8, 78.6]
target_level = random_pick(fib_levels)
current_price = swing_low + (swing_high - swing_low) * (target_level / 100) + noise
```
Noise decreases with difficulty (round 1-3: ±1%, round 4-7: ±0.5%, round 8-10: ±0.2%)

### Files
| Action | File |
|--------|------|
| CREATE | `games/lib/scenes/FibonacciTowerScene.ts` |
| CREATE | `games/app/fibonacci-tower/page.tsx` |

## Constraints
- u2Coin = sanal para (virtual currency) — NOT real money
- V1: tournament leaderboard via polling (15s), no WebSocket
- Mobile: tap targets >= 44px, responsive chart
- No new npm packages
