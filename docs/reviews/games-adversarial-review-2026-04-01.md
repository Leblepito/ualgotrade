# Adversarial Review: Games Directory
**Date:** 2026-04-01
**Branch:** `codex-review/games`
**Scope:** `games/` standalone service (13 games, 14.6K LOC) + `frontend/app/education/games/` (12 routes)
**Agents:** 8 parallel review agents, ~30 minutes total

---

## Executive Summary

| Category | CRITICAL | HIGH | MEDIUM | LOW |
|----------|----------|------|--------|-----|
| XP/u2Coin Reward Manipulation | 1 | 6 | 3 | 0 |
| Game State Integrity | 4 | 9 | 8 | 1 |
| API Route Security | 4 | 5 | 6 | 0 |
| Memory Leaks | 0 | 2 | 4 | 2 |
| Mobile Responsiveness | — | — | — | — |
| Navigation + Accessibility | — | — | — | — |
| Performance | — | — | — | — |
| **TOTAL (deduplicated)** | **~8** | **~15** | **~18** | **~3** |

**Architectural root cause:** The XP/progression/achievement/tournament systems were built as client-first prototypes (localStorage-primary, server-sync-later) but the server-side endpoints were **never implemented**. Backend endpoints referenced by games (`/api/xp/add`, `/api/xp/sync`, `/api/wallet/bet/place`, `/api/wallet/bet/claim`) **don't exist** — everything silently falls back to localStorage.

**Bright spot:** The u2Coin **wallet** (balance, daily bonus, predictions, bot bets) is properly server-validated via .NET backend `WalletController` + `WalletService` with PostgreSQL transactions, row-level locking (`FOR UPDATE`), and `[Authorize]` attribute.

---

## 1. XP/u2Coin Reward Manipulation (CRITICAL)

### VULN-R1: Frontend game-engine.ts XP is 100% Client-Side
- **Severity:** CRITICAL
- **File:** `frontend/lib/game-engine.ts:167-173`
- **Exploit:** `localStorage.setItem("u2algo_xp", "999999")` — instant max level
- **Impact:** All education games in `frontend/app/education/games/` use this engine

### VULN-R2: Games XP Server Endpoint Does Not Exist
- **Severity:** HIGH
- **File:** `games/lib/xp.ts:130` → POSTs to `/api/xp/add` which returns 404
- **Impact:** Server POST always fails, falls through to optimistic localStorage update

### VULN-R3: Daily Limit Bypass via localStorage
- **Severity:** HIGH
- **Files:** `games/lib/xp.ts:59-63`, `frontend/lib/game-engine.ts:136-146`
- **Exploit:** Reset `todayEarned` to 0 or delete daily keys

### VULN-R4: School Gamification 100% Client-Side
- **Severity:** HIGH
- **File:** `school/lib/gamification.ts:204-236`
- **Exploit:** Direct localStorage manipulation of XP, streaks, multipliers

### VULN-R5: Progression/Achievements/Shop in localStorage
- **Severity:** HIGH
- **Files:** `games/lib/progression.ts`, `achievements.ts`, `shop.ts`
- **Exploit:** Unlock all 20 achievements, grant all shop items, fake stats

### VULN-R6: Rooster Arena Battle Win Claims Client-Initiated
- **Severity:** HIGH
- **File:** `games/lib/rooster/wallet.ts:105-114`
- **Exploit:** `claimBattleWin(amount)` with client-specified amount; endpoint doesn't exist

### VULN-R7: Tournament Scores in localStorage
- **Severity:** HIGH
- **File:** `games/lib/tournament.ts:199-225`
- **Exploit:** Direct score injection into localStorage

### VULN-R8: Game Access Control Client-Side Only
- **Severity:** MEDIUM
- **File:** `frontend/lib/game-engine.ts:95-126`
- **Exploit:** Navigate directly to premium game URLs; lock overlay removable via DevTools

---

## 2. Game State Integrity (CRITICAL)

### VULN-S1: All Phaser Game Scores in JS Class Properties
- **Severity:** CRITICAL
- **Files:** All 6 scenes in `games/lib/scenes/`
- **Exploit:** `scene.score = 999999` via devtools → flows into XP/achievements

### VULN-S2: React Game Scores in useState
- **Severity:** CRITICAL
- **File:** `games/app/block-master/page.tsx:48-49`
- **Exploit:** React DevTools → `setScore(99999)`

### VULN-S3: Public onGameOver Callbacks
- **Severity:** HIGH
- **Files:** All Phaser scenes expose `public onGameOver`
- **Exploit:** `scene.onGameOver(999999)` — instant win with arbitrary score

### VULN-S4: State Machine Skip to Gameover
- **Severity:** HIGH
- **Files:** All game pages with `const [gameState, setGameState]`
- **Exploit:** Set `gameState` to `"gameover"` + `score` to any value

### VULN-S5: SwingTycoon Deterministic Local Price Generation
- **Severity:** HIGH
- **File:** `games/lib/scenes/SwingTycoonScene.ts:36-59`
- **Exploit:** Monkey-patch `Math.random()` to predict all future prices

### VULN-S6: Client-Side Phaser Timers
- **Severity:** HIGH
- **Files:** SwingTycoon, MarketPacman
- **Exploit:** Pause `scene.time` to freeze game while analyzing

### VULN-S7: Rooster Battle Logic Entirely Client-Side
- **Severity:** HIGH
- **File:** `games/lib/rooster/battle.ts`
- **Exploit:** Patch `Math.random` for guaranteed crits; set opponent HP to 0

### VULN-S8: Rooster Stats Manipulation
- **Severity:** HIGH
- **File:** `games/lib/rooster/storage.ts:18`
- **Exploit:** `rooster.stats.attack = 999` — `isValidRooster` only checks field presence, not ranges

### VULN-S9: XP Pending Queue Replay Attack
- **Severity:** HIGH
- **File:** `games/lib/xp.ts:166-198`
- **Exploit:** Copy pending entries, restore after flush, flush again for double credit

### VULN-S10: Hardcoded Finite Answer Pools
- **Severity:** MEDIUM
- **Files:** BlockMasterScene (5 challenges), BollingerStormScene (5 rounds)
- **Exploit:** Read source code, memorize all answers, perfect score every time

---

## 3. API Route Security (CRITICAL)

### VULN-A1: IDOR + NO AUTH on u2coin Proxy
- **Severity:** CRITICAL
- **File:** `frontend/app/api/u2coin/route.ts`
- **Exploit:** `userId` taken from query string — any user can operate on any wallet
- **Affected actions:** `balance`, `transactions`, `convert`, `earn`, `spend`

### VULN-A2: IDOR + NO AUTH on Predictions Proxy
- **Severity:** CRITICAL
- **File:** `frontend/app/api/predictions/route.ts`
- **Exploit:** `userId` from query string — can place bets draining any user's u2coin

### VULN-A3: AI Engine Education Endpoints No User Auth
- **Severity:** CRITICAL
- **File:** `ai-engine/src/api/endpoints/education.py`
- **Detail:** `X-Internal-Secret` proves request came from frontend, NOT which user

### VULN-A4: u2coin debit() TOCTOU Race Condition
- **Severity:** HIGH
- **File:** `ai-engine/src/services/u2coin_service.py:243-261`
- **Exploit:** Two concurrent requests pass balance check → both deduct → **negative balance**
- **Note:** `place_bet()` correctly uses `FOR UPDATE`, but general `debit()` does not

### VULN-A5: Education RecordProgress XP Injection
- **Severity:** HIGH
- **File:** `backend/.../EducationController.cs:247-382`
- **Exploit:** `XpEarned` field is client-provided with no server-side cap

### VULN-A6: RoosterWorld Arena Match-Making Race Condition
- **Severity:** HIGH
- **File:** `backend/.../RoosterWorldController.cs:293-358`
- **Detail:** No `FOR UPDATE` on pending match; entry fee deducted before join confirmed

### VULN-A7: No Rate Limiting on RoosterWorld/Game Endpoints
- **Severity:** HIGH
- **File:** `frontend/app/api/rooster-world/[...path]/route.ts`

### VULN-A8: Prediction Bet No Maximum Amount (AI Engine)
- **Severity:** MEDIUM
- **File:** AI engine `PlaceBetRequest` — only `amount > 0`, no upper bound

### Two-Path Architecture Problem
The `.NET` backend controllers (WalletController, PredictionController, BotBetController) are **well-secured** with `[Authorize]`, JWT-extracted user IDs, parameterized queries, and CSRF. But the frontend proxy routes to the AI engine (`/api/u2coin`, `/api/predictions`) **bypass all of this** — creating two parallel paths to the same virtual currency, one secured and one not.

---

## 4. Memory Leaks

### LEAK-1: EventBus Singleton Listener Accumulation
- **Severity:** HIGH
- **File:** `frontend/lib/phaser/scenes/BaseGameScene.ts:68-75`
- **Detail:** `BaseGameScene.create()` registers listeners without cleanup method
- **Fix:** Add `shutdown()` to BaseGameScene

### LEAK-2: BollingerStorm Recreates Game on Every Resize
- **Severity:** HIGH
- **File:** `games/app/bollinger-storm/page.tsx:78`
- **Detail:** `configFactory` depends on `containerSize.w/h` → new Phaser.Game on every resize
- **Fix:** Remove size from dependency array (SwingTycoon already does this correctly)

### LEAK-3: AudioContext Never Closed (SwingTycoon, FibonacciTower)
- **Severity:** MEDIUM
- **Files:** `SwingTycoonScene.ts:86-90`, `FibonacciTowerScene.ts:98-101`
- **Fix:** Use module-level singleton (like MarketPacman) or close in shutdown

### LEAK-4: EventBus.cleanup() Wipes All Listeners
- **Severity:** MEDIUM
- **File:** `frontend/components/game/PhaserGameContainer.tsx:70`
- **Fix:** Remove `EventBus.cleanup()` call; specific removals already happen

### LEAK-5: setInterval in BollingerStormScene (frontend)
- **Severity:** MEDIUM
- **File:** `frontend/lib/phaser/scenes/BollingerStormScene.ts:538`
- **Fix:** Use `this.time.addEvent()` instead of native `setInterval`

### LEAK-6: No Orphaned Canvas Removal in Frontend Games
- **Severity:** LOW
- **Files:** All 7 `frontend/app/education/games/*/page.tsx`
- **Note:** `games/components/PhaserGame.tsx` does this correctly — frontend does not

---

## 5. Mobile Responsiveness

### Per-Game Ratings

| Game | Location | Engine | Rating |
|------|----------|--------|--------|
| Games Hub | games/ | React | PASS |
| Block Master | games/ | Canvas | PASS |
| Bollinger Storm | games/ | Phaser | PASS |
| Market Pacman | games/ | Phaser | PASS |
| Swing Tycoon | games/ | Phaser | PASS |
| Trading Arena | games/ | React | NEEDS_WORK (9px text) |
| Predict | games/ | React | PASS |
| Bot Bet | games/ | React | PASS |
| Rooster Arena | games/ | Phaser | NEEDS_WORK (no container sizing, no touchAction) |
| Wallet | games/ | React | PASS |
| Leaderboard | games/ | React | NEEDS_WORK (small pagination buttons) |
| Fibonacci Tower | games/ | Phaser | PASS |
| Tournament | games/ | React | PASS |
| Tutorial | games/ | React | PASS |
| Candle Quiz | frontend/ | Phaser | NEEDS_WORK (no touchAction) |
| Entry Sniper | frontend/ | Phaser | NEEDS_WORK (precision click + no touchAction) |
| Risk Roulette | frontend/ | Phaser | NEEDS_WORK (no touchAction) |
| **Shinobi Temple** | **frontend/** | **Phaser** | **FAIL (keyboard-only, no touch, 9px text)** |
| Rooster World | frontend/ | Three.js | NEEDS_WORK |
| Block Master | frontend/ | Phaser | NEEDS_WORK (no touchAction) |
| Bollinger Storm | frontend/ | Phaser | NEEDS_WORK (no touchAction) |

### Critical Issues
1. **Shinobi Temple** — Only game that completely FAILS mobile. Keyboard-only movement, no virtual joystick/swipe, 5-column grid with 9px text
2. **All 6 frontend Phaser games** missing `touchAction: "none"` on game container — page scrolls when interacting with canvas
3. **Rooster Arena** — Hardcoded 800x500 Phaser without `useContainerSize()` → letterboxing on mobile

---

## 6. Navigation + Accessibility

### Navigation Failures (3 pages)
1. **`games/app/predict/page.tsx`** — Missing "Back to Games" link
2. **`games/app/tutorial/page.tsx`** — No SiteNav, no back link, no footer (trapped flow)
3. **`frontend/app/education/games/rooster-world/page.tsx`** — No Navbar, no back link (full 3D canvas)

### Accessibility Summary (WCAG 2.1 AA)

| Issue | Scope | Severity |
|-------|-------|----------|
| Zero `<label>` elements on form inputs | All 26 game pages | HIGH |
| No ARIA attributes | 22 of 26 pages (only Rooster Arena + Leaderboard have any) | HIGH |
| Phaser games keyboard-inaccessible | 11 games (5 standalone + 6 frontend) | HIGH |
| Color contrast failures | `text-[9px/10px] text-slate-500/600` on dark bg | MEDIUM |
| No focus management on state transitions | All games | MEDIUM |
| Skip link target `#main-content` missing | 13/14 standalone + all frontend | MEDIUM |
| No `prefers-reduced-motion` in Phaser scenes | All Phaser games | LOW |

### Per-Game A11Y Grades
- **B:** Rooster Arena (standalone) — best ARIA coverage
- **C:** Games Hub, Trading Arena, Leaderboard
- **D:** Block Master, Bollinger Storm, Fibonacci Tower, Market Pacman, Swing Tycoon, Predict, Bot Bet, Tournament, Wallet, all frontend Phaser games
- **F:** Tutorial (standalone), Rooster World (frontend)

---

## 7. Low-End Mobile Performance

### Bundle Size Crisis
**Phaser 3.90 = 1.17 MB minified** (not tree-shakeable). Every Phaser game downloads this full payload. On 3G, that's 3-5 seconds download + 1-3 seconds parse. React-only games are ~5-8 KB.

### Startup Time (Budget Android, 3G)
- **Phaser games:** 5-11 seconds blank screen (no loading indicator!)
- **React-only games:** <1 second

### Frontend vs Games Config Gap
| Setting | `games/` service | `frontend/` Phaser | Impact |
|---------|------------------|--------------------|--------|
| Antialias | `false` (mobile) | `true` always | GPU cost |
| FPS cap | `30fps` (mobile) | None (tries 60fps) | CPU/battery |
| Scale mode | `FIT` | `RESIZE` | Resize churn |
| WebGL check | `WebGLFallback.tsx` | None | Crash risk |

### Per-Game Performance Profile

| Game | Bundle (gzip) | Memory | Startup | Runtime |
|------|--------------|--------|---------|---------|
| Candle Quiz | ~395 KB | LOW | 5-8s | GOOD |
| Bollinger Storm | ~400 KB | LOW | 5-8s | OK (chart GC churn) |
| Block Master | ~400 KB | LOW | 5-8s | GOOD |
| Market Pacman | ~415 KB | MED | 6-10s | OK (120+ physics bodies) |
| Shinobi Temple | ~425 KB | MED | 7-11s | OK-POOR (192 iso tiles) |
| Trading Arena | ~5 KB | LOW | <1s | GOOD |
| Predict | ~8 KB | LOW | <1s | GOOD |
| Bot Bet | ~6 KB | LOW | <1s | GOOD |
| Rooster Arena | ~415 KB | MED | 6-10s | OK |

---

## Priority Fix Roadmap

### P0 — Security (do before any public launch)

1. **Fix IDOR on u2coin/predictions proxies** — Extract `userId` from authenticated session, not query params
2. **Implement missing backend endpoints** — `/api/xp/add`, `/api/xp/sync`, `/api/wallet/bet/place`, `/api/wallet/bet/claim`
3. **Fix TOCTOU in u2coin debit()** — Wrap SELECT + UPDATE in transaction with `FOR UPDATE`
4. **Cap XP/Score in EducationController** — Server-side max (e.g., 500 XP/request, 10000 score)
5. **Add auth to AI engine education endpoints** — Verify user identity, not just `X-Internal-Secret`

### P1 — Game Integrity (before competitive features)

6. **Server-side game sessions** — Issue session token on start, validate action log on end
7. **Server-owned answer keys** — Quiz games (BlockMaster, BollingerStorm, FibonacciTower)
8. **Server-side Rooster battle resolution** — Client sends moves, server executes turns
9. **Add idempotency keys** to XP pending queue and bet claims
10. **Rate limit RoosterWorld endpoints**

### P2 — UX/Performance (improve user experience)

11. **Add loading indicator** between START click and game ready (5-11s blank screen)
12. **Fix Shinobi Temple mobile** — Add virtual joystick/swipe controls
13. **Add `touchAction: "none"`** to all 6 frontend Phaser game containers
14. **Apply mobile Phaser config** to frontend games (antialias: false, fps: 30, Scale.FIT)
15. **Fix navigation** — Add back links to Predict, Tutorial; add Navbar to Rooster World

### P3 — Accessibility + Polish

16. **Add `<label>` elements** to all form inputs across 26 game pages
17. **Add ARIA attributes** — `aria-live` for score updates, `aria-label` on game containers
18. **Fix memory leaks** — BaseGameScene shutdown(), BollingerStorm resize dep, AudioContext
19. **Fix color contrast** — Replace `text-[9px/10px] text-slate-500/600` with minimum 12px + 4.5:1 ratio
20. **Add `#main-content` targets** for skip links

---

## Architecture Recommendation

The fundamental issue is **two parallel paths to the same data**:

```
Path A (SECURED):     Browser → .NET Backend [Authorize] → PostgreSQL
Path B (UNSECURED):   Browser → Next.js Proxy → AI Engine (userId from query string)
```

**Recommended fix:** Route ALL u2coin/prediction/XP operations through the .NET backend (Path A). The AI engine should only be called by the backend as an internal service, never directly by frontend proxies for user-facing operations. This eliminates the entire class of IDOR/auth bypass vulnerabilities.

---

*Generated by 8 parallel adversarial review agents on branch `codex-review/games`*
