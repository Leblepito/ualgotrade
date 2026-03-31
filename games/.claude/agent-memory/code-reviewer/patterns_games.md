---
name: games-project-patterns
description: Recurring patterns, conventions, and known issues discovered in the games sub-project (progression, achievements, touch, Phaser scenes)
type: project
---

# Games Project Patterns

## Good Patterns Observed
- All Phaser scenes implement shutdown() for cleanup (tweens, timers, input listeners)
- localStorage access always wrapped in try/catch + typeof window guard
- u2Coin labeled "sanal para" in both TS comment headers and UI text — compliant
- Touch targets consistently at min-h-[48px] or min-h-[52px] in React pages
- Phaser buttons use btnH = mobile ? 44 : 32 (BollingerStormScene)
- dynamic() with ssr: false correctly used for all Phaser components

## Known Bugs (from 2026-03-28 review)
1. swipeHandlers() creates a new SwipeDetector on every render — no memoization.
2. getNewUnlocks() does not persist newly found unlocks — race condition with checkAchievements().
3. block-master stale closure for final score (line 126) — score state from previous render.
4. RoosterArenaScene module-level MOBILE constant evaluated at import time — stale on rotate.
5. AudioContext never closed in SFX/ArenaAudio classes.
6. createPhaserJoystick does not remove Phaser input listeners on destroy().
7. pointercancel not handled in SwipeDetector.attach().
8. LOSS prediction button missing vibrate() call (bot-bet/page.tsx).
9. getMobileConfig/createGame from phaser-config.ts unused by any page.
10. phaser-config.ts duplicates isMobile logic from touch.ts.

## Known Bugs (from swing-tycoon / shop / wallet review, 2026-03-28)
11. SwingTycoonScene: TycoonSFX is a module-level singleton — AudioContext is never closed on scene shutdown, consistent with bug #5 above. Now a cross-scene pattern.
12. SwingTycoonScene: closed trade markers in drawChart() always paint at `toX(this.currentTick - 5)` regardless of actual exit tick — markers are incorrectly positioned on the chart.
13. SwingTycoonScene: `pointercancel` not handled in drag logic — a touch cancel (e.g. incoming call) leaves `this.dragging` set, corrupting SL/TP on resume.
14. SwingTycoonScene: drag threshold of 20px is too small for reliable mobile touch; other scenes use 44px targets.
15. swing-tycoon/page.tsx: `configFactory` depends on `containerSize.w/h` and `gameKey`, so resize fires a full Phaser rebuild mid-game, resetting state.
16. swing-tycoon/page.tsx: `require()` inside `configFactory` — CJS dynamic require inside an ESM async context breaks tree-shaking and may fail in some Next.js configurations; should use the dynamic import at the top of the file.
17. shop.ts `purchaseItem`: coin deduction is not atomic — comment says "caller must handle wallet", but wallet/page.tsx `handlePurchase` calls `refreshBalance()` without actually deducting; server is never told about the purchase. Cosmetic-only right now but architecture is broken — duplicate purchases possible on refresh.
18. shop.ts `purchaseItem` for timed boosts: re-purchasing an active boost appends a second OwnedItem instead of extending the existing one, because the duplicate guard only applies to `!item.duration` items.
19. wallet/page.tsx `handlePurchase`: success path calls `refreshBalance()` but the shop purchase is purely local — balance does not actually change, so the refresh is a no-op and misleads the caller.
20. wallet/page.tsx transaction list: keyed by array index `key={i}` — re-ordering or new prepended transactions will cause React reconciliation errors.

## Good Patterns (updated)
- SwingTycoonScene shutdown() correctly destroys tickTimer, gfx, tweens, time events, and input listeners — most thorough cleanup seen so far.
- shop.ts localStorage reads always guarded with typeof window + try/catch.
- swing-tycoon/page.tsx useContainerSize() cleans up both resize listener and ResizeObserver on unmount — no leak.
- u2Coin "sanal para" label present in scene comment header, page description text, gameover XP line, and wallet page header — fully compliant.

## Known Bugs (from tournament / fibonacci-tower / page.tsx review, 2026-03-28)
21. tournament.ts weekEnd date: `setUTCDate(d.getUTCDate() + (7 - d.getUTCDay()))` — on Sunday (getUTCDay() === 0) this adds 7 days, skipping to the NEXT Sunday instead of keeping the current day as end-of-week.
22. tournament.ts getMockLeaderboard: uses Math.random() on every 15-second poll — leaderboard entries get different scores each refresh, creating a jittery "live" leaderboard that contradicts tournament integrity.
23. tournament.ts joinTournament: no server call and no coin deduction for paid tournaments — the entryFee check against wallet balance is performed in the page but joinTournament() itself never deducts coins; user gets in for free on page reload if they bypass the UI check.
24. tournament/page.tsx joinMsg: error messages (e.g. "Insufficient balance") are shown in text-emerald-300, the same green success colour — failures look like successes.
25. FibonacciTowerScene: TowerSFX AudioContext is a module-level singleton (never closed) — consistent with bug #5/#11 pattern across all scenes.
26. FibonacciTowerScene drawTower(): orphan "Tower" label — `this.add.text()` inside drawTower() is called every round but never stored or destroyed, accumulating leaked Text objects.
27. FibonacciTowerScene nextRound(): calls `this.onGameOver` when roundNum > TOTAL_ROUNDS (i.e. round 11), but `perfect` is checked as `towerHeight === TOTAL_ROUNDS`; if user completes all 10 rounds correctly with 0 mistakes, towerHeight is 10 and TOTAL_ROUNDS is 10 — this is correct, but the check fires at round 11 entry, so the last `onScoreChange` fired in handleAnswer still shows round 10 in the HUD while the page transitions.
28. fibonacci-tower/page.tsx: `require()` inside configFactory (line 51) is the same CJS-in-ESM pattern as bug #16 (swing-tycoon). Consistent with the project's established pattern but still a tree-shaking risk.
29. fibonacci-tower/page.tsx: `round` state is initialised to 0 in useState but immediately set to 1 in startGame — the HUD shows "Round 0/10" for one render frame before startGame's setState fires.
30. page.tsx (hub): Tournament card placed in BETTING_GAMES array — Tournament is not a betting game; it belongs in its own section or a dedicated "Competitive" category. Filters by "betting" will show it alongside Price Prediction and Bot Bet, which is misleading.

## Known Bugs (from tutorial / challenges / LearningPopup review, 2026-03-28)
31. challenges.ts earn_1000xp challenge: uses getXPState().todayEarned (daily XP counter) — description says "this week" but the tracker resets every midnight, so it measures only today's XP. A user who earns 200 XP/day for 5 days never completes it. Needs a dedicated weekly XP field.
32. challenges.ts getWeekEndPhuket(): subtracts 7*3600_000 ms at the end to "convert back to UTC" — but d is already built as a UTC Date advanced by +7h, so this subtract is double-counting. On Sunday the result is the correct UTC end-of-week, but on Monday–Saturday the countdown can be off by hours.
33. tutorial/page.tsx Step2: clicking a game link calls completeTutorial() + addXP("daily_login") in an onClick handler but navigates via <a href> — the browser navigates immediately, which may interrupt the async addXP() POST before it completes. Use router.push() after awaiting addXP instead.
34. tutorial/page.tsx: isTutorialCompleted() returns `true` when window is undefined (SSR guard) — on the server, every call sees the tutorial as completed. The hub's redirect useEffect runs client-side so this is fine for the redirect, but calling isTutorialCompleted() from any SSR context will silently suppress the redirect.
35. page.tsx (hub) tutorial redirect: the useEffect that calls router.push("/tutorial") fires unconditionally before auth state resolves — a logged-in returning user who has never dismissed the tutorial is redirected before their data loads, losing any in-flight auth/wallet state.
36. LearningPopup: shown when gameState === "playing" — if the player dismisses it with "Anladim, kapat" (temporary), navigates away, and comes back within the same browser session, the popup reappears because visible resets to false on unmount but localStorage is not written. This is per-session, not per-game-start, which may be acceptable but differs from "first play" semantics in the spec.
37. LearningPopup bollinger_storm content: schoolLabel says "MACD & Divergence modulu" but the popup explains Bollinger Bands — should be "Bollinger Bands modulu" or similar.
38. ChallengeWidget handleClaim: does not call addXP() or any wallet credit function — claim marks the challenge as done in localStorage but grants no actual u2Coin to the player's wallet. The reward field (e.g. 200) is displayed and the success message says "+200 u2Coin claimed!" but nothing is credited.
39. ChallengeWidget: Claim button has min-h-[24px] — below the 44px minimum touch target required by HIG/project rules.

## Good Patterns (tutorial / challenges / LearningPopup)
- challenges.ts loadState() correctly resets claimed array on new week using weekStart string comparison — clean.
- LearningPopup SSR guard present in useEffect (typeof window check).
- tutorial/page.tsx completeTutorial() and isTutorialCompleted() correctly guarded for SSR.
- ChallengeWidget uses clearInterval cleanup in useEffect — no leak.
- All tutorial buttons at min-h-[48px] — compliant.
