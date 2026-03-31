---
name: Rooster Arena Page (Prompts 4–5)
description: Implementation status — game page, wallet, XP entries, home grid (P4) + Polish/UX/A11y (P5)
type: project
---

Prompt 4 complete as of 2026-03-28. Four deliverables:

1. `games/app/rooster-arena/page.tsx` — full 5-screen state machine (roster → select → matchmaking → battle → result). RoosterCreator props are `onComplete`/`onCancel` (not `onRoosterCreated`). Phaser scene passed as `any` to avoid SceneType mismatch with dynamically required class.

2. `games/app/page.tsx` — new `ROOSTER_GAMES` array inserted before BETTING_GAMES in `filteredSections()` default case, displayed as "RPG & Battle" section.

3. `games/lib/xp.ts` — added: `rooster_battle_win: 100`, `rooster_battle_loss: 25`, `rooster_create: 50`, `rooster_level_up: 75`.

4. `games/lib/rooster/wallet.ts` — `placeBattleBet`, `claimBattleWin`, `flushPendingBets`, `initBetFlush`. Uses `apiBaseUrl()` + `getAccessToken()`. Queues to localStorage on failure.

**Why:** `scene: [scene]` must be cast `as any` because the dynamically required RoosterArenaScene class does not satisfy Phaser's `SceneType` at compile time.

---

Prompt 5 complete as of 2026-03-28. Polish/UX/A11y deliverables:

**RoosterArenaScene.ts:**
- KO: `cameras.main.shake(400, 0.025)` + `cameras.main.flash(400, 255, 50, 50, true)` + timeScale 0.3 with delayedCall restore
- Combo ≥3: `cameras.main.zoomTo(1.02 → 1.0, 150ms)` via callback
- Turn indicator: "Turn N" center text, fade in/out 300ms total, depth 25
- Stamina regen: "+3 ⚡" indigo float at turn start (shown when below max)
- Stamina deadlock: `checkStaminaDeadlock()` shows "Auto-resting..." if no moves usable
- Resize: `scale.on("resize")` calls `refreshButtons()`
- `turnNumber` private field to track current turn

**page.tsx:**
- `leveledUp`, `levelUpDismissed`, `prevLevel`, `xpBarKey` state
- Level-up overlay: fixed backdrop, shows stat increases, auto-closes 3s, click to close, `aria-modal`
- XP bar: `key={xpBarKey}` remount forces animation, `animate-xp-fill` CSS class (1s delay)
- Damage comparison bars with `animate-stat-fill`
- Victory icon uses `animate-victory-bounce`, defeat uses `animate-defeat-fall`
- `aria-live="polite"` sr-only region announces result + level up
- `existingNames` prop passed to RoosterCreator

**RoosterCreator.tsx:**
- `existingNames?: string[]` prop — duplicate name warning (amber), blocks Next button
- StepDots: connecting lines between dots (emerald when passed, slate when future), ARIA role/tab attributes
- Pattern cards: `scale-105` when selected, `aria-pressed`, `aria-label`

**RoosterCard.tsx:**
- Expired thumbnail detection (`thumbnailExpiry` check)
- Shows "exp" / "expired" badge when thumbnail URL is stale, falls back to placeholder
- Keyboard accessible (tabIndex, onKeyDown Enter/Space)
- `aria-label` on clickable cards

**globals.css:**
- Added: `damage-float`, `victory-bounce`, `defeat-fall`, `stat-fill`, `level-up-glow`, `combo-pulse`, `xp-fill`, `level-up-overlay` keyframes + utility classes
- `prefers-reduced-motion: reduce` block disables all new animations
