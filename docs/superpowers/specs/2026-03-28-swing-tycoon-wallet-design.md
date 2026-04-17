# Swing Trader Tycoon + Wallet Integration Design

**Date**: 2026-03-28
**Status**: Approved

## A) Swing Trader Tycoon

### Concept
Simulated market swing trading game. Players buy/sell on a procedurally generated price chart within time-limited rounds. Teaches entry/exit timing, SL/TP placement, and risk management.

### Game Mechanics
- **Price Engine**: sin waves + random noise + trend drift, 60fps canvas rendering
- **Rounds**: 5 rounds x 60 seconds each. New chart pattern each round.
- **Controls**: Buy/Sell buttons + drag-to-set SL/TP lines on chart
- **Position**: One position at a time (long or short), shown with entry line on chart
- **SL/TP**: Draggable horizontal lines. SL = red dashed, TP = green dashed. Auto-closes position when hit.
- **Scoring**: Total PnL across 5 rounds. Bonus for best single trade. Penalty for max drawdown.
- **State machine**: menu → playing → round_result → gameover

### Price Generator (`generatePriceData`)
```
base = 100
for each tick (300 ticks per round):
  trend = sin(tick * 0.02) * amplitude + drift
  noise = (random() - 0.5) * volatility
  price = base + trend + noise
```
Amplitude, drift, volatility randomized per round for variety.

### Scoring Formula
```
Round PnL = sum of all closed trade profits
Final Score = totalPnL * 100 + bestTrade * 50 - maxDrawdown * 30
```

### Files
| Action | File |
|--------|------|
| CREATE | `games/lib/scenes/SwingTycoonScene.ts` — Phaser scene |
| CREATE | `games/app/swing-tycoon/page.tsx` — Page wrapper |
| MODIFY | `games/lib/xp.ts` — Add swing_tycoon_complete (75) + swing_tycoon_perfect (200) |
| MODIFY | `games/lib/progression.ts` — Add swing_tycoon to GameId |
| MODIFY | `games/app/page.tsx` — Add to TRAINING_GAMES grid |

## B) Wallet Page Enhancement

### New Sections (added to existing wallet page)
1. **Cross-Game Progress** — GlobalProgress component (already exists)
2. **XP Activity Feed** — Last 10 XP gains from localStorage cache
3. **Achievement Showcase** — Grid of unlocked badges with icons
4. **Shop** — Spend u2Coin on cosmetic items (avatar border, theme color, XP boost)

### Shop Items (localStorage-based, no backend)
| Item | Cost | Effect |
|------|------|--------|
| Gold Border | 500 | Avatar border color change |
| Neon Theme | 1000 | Accent color override |
| XP Boost (24h) | 2000 | 1.5x XP for 24 hours |
| Lucky Charm | 3000 | Animated profile badge |

### Files
| Action | File |
|--------|------|
| MODIFY | `games/app/wallet/page.tsx` — Add 4 new sections |
| CREATE | `games/lib/shop.ts` — Shop item definitions + purchase logic |

## Constraints
- u2Coin = sanal para (virtual currency) — NOT real money
- No new npm packages
- Mobile-first: all touch targets >= 44px
- Phaser Scale.FIT on mobile, 30fps target
