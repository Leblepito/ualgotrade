---
name: school_modules
description: Inventory of school modules under school/app/modules/ and the pattern they follow
type: project
---

All school modules follow two patterns:
- **Legacy (single file):** `page.tsx` with `"use client"` — bot-how-it-works, portfolio-theory, risk-management
- **New (split):** `page.tsx` (metadata + wrapper) + `PageClient.tsx` (`"use client"` UI) — macd-mastery, multi-timeframe, trading-psychology, advanced-strategies

Common structure in all modules:
- LESSONS array (plain objects with title + content string)
- QUIZ typed as `Question[]` imported from `@/components/QuizEngine`
- Auth via `getMe` / `signOut` from `@/lib/auth`
- Layout: `SiteNav` → glass-panel header with back link → lesson nav tabs → lesson content → QuizEngine → `SiteFooter`
- Content bold: split on `**`, odd indices wrapped in `<strong className="text-white font-semibold">`
- Module icon badge: `bg-gradient-to-br` with module-specific color pair
- DrWaveChat ref with `sendHint` wiring on quiz wrong answers

**Existing modules and correct module numbers (per CLAUDE.md):**
| Route | Label | Color | Lessons | suggestedNextModule |
|---|---|---|---|---|
| risk-management | Module 4 | amber/red | 3 | portfolio-theory |
| bot-how-it-works | Module 5 | cyan/blue | 3 | risk-management |
| macd-mastery | Module 5* | emerald/teal | 4 | multi-timeframe |
| multi-timeframe | Module 6 | blue/indigo | 4 | trading-psychology |
| trading-psychology | Module 7 | amber/orange | 4 | advanced-strategies |
| advanced-strategies | Module 8 | rose/red | 4 | portfolio-theory |
| portfolio-theory | Module 9 | blue/indigo | 3 | macd-mastery |

*macd-mastery header also says "Module 5" — conflict with bot-how-it-works. Verify correct numbering against home page card order when fixing.

**Known issues (fixed 2026-03-28):**
- portfolio-theory header said "Module 5" — corrected to "Module 9"
- advanced-strategies suggestedNextModule pointed back to trading-psychology (backward) — corrected to portfolio-theory
- multi-timeframe suggestedNextModule pointed back to risk-management (Module 4, backward) — corrected to trading-psychology (Module 7)

**Quiz design note:** portfolio-theory quiz has all 10 correct answers at correctIndex: 0 (every answer is option A). Factually correct, but creates an obvious guessing pattern. Low priority — do not change unless content is being reworked.

**Why:** Modules without `href` render as locked cards (no navigation). Always add `href` when creating a routable module.
**How to apply:** When adding new modules, insert into the lessons array at the correct position and always provide `href`. Use the split page.tsx + PageClient.tsx pattern for all new modules.
