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

## Academy Lesson Page Pattern
All lesson pages under `frontend/app/education/academy/*/page.tsx` follow:
1. Import `"katex/dist/katex.min.css"` at top with `// eslint-disable-next-line @typescript-eslint/no-require-imports`
2. Import the dedicated interactive component from `@/components/education/academy/`
3. Import `MathFormula` from `@/components/education/MathFormula` (renders KaTeX, handles errors gracefully)
4. Quiz state: `quizAnswers: Record<number, number>`, `showResults: boolean`, `lessonDone: boolean`
5. Quiz answers show `explanation` field when `showResults` is true
6. Complete Lesson button toggles `lessonDone` state to show confirmation text
7. Interactive components: `InteractiveMatrix`, `ProbabilitySimulator`, `EfficientFrontier`, `VolatilityChart`
8. Pages also include inline sub-components (e.g., `EVCalculator`, `PositionSizer`, `ATRCalculator`, `AllocationDonut`) defined in the same file

**Why:** Established while writing full content for all 4 skeleton lesson pages on 2026-03-25.
**How to apply:** When adding new academy lessons, follow these patterns exactly.

## RoosterVerse Multiplayer Module (added 2026-03-26)
- `frontend/lib/rooster-world/multiplayer.ts` — standalone `MultiplayerClient` class + `getMultiplayerClient()` singleton; falls back to mock mode (5 animated fake players) when WS unavailable
- `frontend/components/rooster-world/multiplayer/MultiplayerManager.tsx` — render-prop component that owns connect/disconnect lifecycle, position broadcast (10Hz), zone change, and chat/emote callbacks
- `frontend/components/rooster-world/multiplayer/OtherPlayer.tsx` — Three.js component for remote players; LOD culling at 40 units, low-detail at 20, lerp at 8Hz; imports `PlayerUpdate` from `multiplayer.ts`
- `frontend/components/rooster-world/multiplayer/OtherRooster.tsx` — legacy component, kept for backward compat, uses `PlayerSnapshot` from `types.ts`
- WS URL pattern: `wss://{host}/ws/game/rooster-world` (auto-detects https vs http)
