---
name: Mobile Responsiveness — Chunk 5 Review
description: Review of mobile fixes: overflow-x-auto tables, text-base iOS zoom fix, gauge max-w constraints — patterns and issues found (2026-04-10)
type: project
---

Review date: 2026-04-10

## What was reviewed
Chunk 5 of the frontend polish sprint: admin table scroll, form input iOS zoom fix (text-base + min-h-[44px]), gauge mobile constraints.

## Confirmed good patterns
- `text-base sm:text-sm` pattern on all form inputs correctly targets iOS 16px threshold for preventing auto-zoom. Consistent across all 7 files.
- `min-h-[44px]` touch target added consistently with text-base changes — Apple HIG compliant.
- DrawdownGauge and RiskGauge both got `max-w-[200px] mx-auto sm:max-w-none` — correctly limits SVG width on mobile without breaking desktop layout.
- `useUser()` hook's `canBuyOnMarketplace` (tier >= 1) and `isPremium` (tier >= 2) properties exist and are correctly used in MarketplaceClient for Buy/Upgrade gate.
- MarketplaceClient migration from mock STRATEGIES[] to live API with Promise.allSettled, cancellation flag, loading skeleton, and error state — good pattern.
- roe_pct null-safety guard in BotWalletPanel (`?? 0`) is a correct defensive fix.
- ui/Input.tsx base component already has `text-base md:text-sm` globally — auth flows using <Input> component are covered without direct patching.

## Issues found in this PR

### WARNING: `botsRes` fetched but never consumed (MarketplaceClient.tsx)
Both `indicatorsRes` and `botsRes` are destructured from Promise.allSettled, but only `indicatorsRes` is processed. The bot fetch (`?category=bot`) fires but its result is silently dropped. This makes two network requests where one is wasted.

### WARNING: "Newest" sort falls back to alphabetical (MarketplaceClient.tsx)
With the live API, items have no numeric `id` for ordering. The new sort logic uses `a.name.localeCompare(b.name)` for "Newest" — which is alphabetical, not chronological. If the API ever returns a `createdAt` field, this should use it. Label is misleading until then.

### WARNING: `tw` import unused in audit/page.tsx
`import { tw } from "@/lib/design-tokens"` was added but `tw.` is never referenced in the file. The `cn` import is used (in skeleton rows), but `tw` is dead. TypeScript did not catch this because it is a value import, not a type import. Should be removed.

### WARNING: BotConfigPanel w-16 inputs with min-h-[44px] — layout conflict
The four hedge config inputs (max positions, scan interval, SL%, TP%) are constrained to `w-16` (4rem / 64px) but now also carry `min-h-[44px]`. This is correct for touch targets, but `text-base sm:text-xs` is applied — on mobile these narrow inputs will show 16px text in 64px width, which may cause number overflow. Monitor visually. A better solution would be `w-full` on mobile via `w-16 sm:w-16` and a responsive grid, but that is a larger refactor.

### WARNING: overflow-x-auto wrapper indentation inconsistent (bots/page.tsx, payments/page.tsx)
In `admin/bots/page.tsx` (lines 271-341) and `admin/payments/page.tsx` (lines 132-212), the `<div className="overflow-x-auto">` wrapper was inserted without re-indenting the `<table>` and its children. The table content is still at the parent's indentation level, creating visual noise in the diff. Not a functional bug but degrades readability for future editors. Audit page (which was fully rewritten) has correct indentation.

## Recurring pattern: input text-size responsive
Project convention established: all interactive inputs use `text-base sm:text-sm min-h-[44px]` — this is now confirmed as the mobile-first input pattern for this codebase.

## Missed files (potential follow-up)
- `app/auth/AuthClient.tsx` — uses the `<Input>` shadcn-style component which already has `text-base md:text-sm` in its base className (ui/Input.tsx line 19), so it is covered indirectly.
- `app/(platform)/strategies/new/StrategyBuilderClient.tsx` — changed in this commit but not listed in the mobile fix scope. Verify if it has unpatched `text-sm` inputs.
- `app/demo/PageClient.tsx` — changed in this commit, should be verified for input patterns.
