---
name: Education & Games Architecture
description: Key architectural facts, file locations, patterns, and known quirks for the Education & Games domain
type: project
---

## Core Libraries
- XP/level/daily-limit logic: `frontend/lib/game-engine.ts` — exports `getXP`, `addXP`, `getLevelInfo`, `getLevelProgress`, `LEVELS`, `XP_TABLE`, `canPlayGame`, `getRemainingRounds`, `recordRound`, `getStreak`, `incrementStreak`, `resetStreak`
- u2Coin API: `frontend/lib/u2coin-api.ts` — imports from `./fetcher` (not `@/lib/fetcher`)
- Types: `frontend/lib/u2coin-types.ts`

## Key Hooks
- `frontend/hooks/useUser.ts` — returns `{ user, isLoading, isLoggedIn, planCode, isPro, isPremium, isAdmin, mutate }`
- `frontend/hooks/useCoinBalance.ts` — returns `{ data, loading, refresh }`
- `frontend/hooks/useActiveBets.ts` — returns `{ predictions, botBets, loading, refresh }`

## Components
- `frontend/components/education/DrWaveChat.tsx` — AI tutor floating chat, props: `pageContext?`, `quickQuestions?`
- `frontend/components/education/DailyChallenge.tsx` — banner shown via education layout
- `frontend/components/u2coin/BetHistory.tsx` — props: `predictions: Prediction[]`, `botBets: BotBet[]`
- `frontend/components/u2coin/CountdownTimer.tsx` — props: `expiresAt: string`, `onExpired?: () => void`

## Education Layout
- `frontend/app/education/layout.tsx` wraps all education pages with `<DailyChallenge />` banner + children

## Game Pages Pattern
All game pages under `frontend/app/education/games/*/page.tsx` follow:
1. Import `addXP, getXP, getLevelInfo, XP_TABLE` from `@/lib/game-engine`
2. Use canvas `useRef` for rendering loops
3. Cancel animation frame on cleanup
4. Store state in a `useRef<EngineState>` to avoid re-renders in game loops

## Backend
- `EducationController.cs` uses `ValidAgeGroups` static field at class level — do NOT redeclare locally
- SQL leaderboard uses `$1`/`$2` positional params; order matters with Npgsql
- XP level thresholds in SQL must match `LEVELS` array in `game-engine.ts`: 500/1500/3500/7000

## Known Quirks
- `react-hooks/set-state-in-effect` eslint-disable comments are used project-wide (not a real ESLint rule, acts as no-op documentation comment)
- Market Pacman ghost names use Turkish: "Balina-1/2/3" (whale) — intentional lore, keep as-is
- Kids page uses `LOCALES`/`LOCALE_FLAGS` from `@/lib/i18n/locales` (not translations)

**Why:** Established during initial code audit on 2026-03-18.
**How to apply:** When adding new games or education features, follow these patterns.
