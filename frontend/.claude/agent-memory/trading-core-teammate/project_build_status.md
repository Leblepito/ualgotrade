---
name: Frontend build and component contract
description: Build is clean as of 2026-03-18; documents the Button/Badge extended API and a BacktestFormState bug fix
type: project
---

As of 2026-03-18 the Next.js 16 frontend builds cleanly (49 routes) and all 71 Jest tests pass.

**Bug fixed:** `BacktestClient.tsx` line 60 referenced `formState.strategy?.indicatorType` but `BacktestFormState` does not have a `strategy` field — it has top-level `indicatorType` and `signalType` fields. Fixed to `formState.indicatorType`.

**Why:** `BacktestFormState` is a flat form-state type; the nested `strategy` object only appears in `BacktestRequest` (the API payload), not in the UI state. Always distinguish between the two.

**How to apply:** When touching backtest code, check whether you are working with `BacktestFormState` (flat, for UI) or `BacktestRequest` (nested, for API). Do not cross-reference fields between them.

---

**Button component extended API** (`components/ui/Button.tsx`):
- Added `loading?: boolean` — disables + sets `aria-busy="true"`
- Added `icon?: ReactNode` — rendered before children
- Added `iconRight?: ReactNode` — rendered after children
- Added variant aliases: `primary` (= `default`), `danger` (= `destructive`), `accent`
- Existing variants preserved: `default`, `outline`, `secondary`, `ghost`, `destructive`, `link`
- `ButtonVariant` type is exported
- `render` prop (base-ui polymorphism) still works via `{...props}` passthrough to `ButtonPrimitive`

**Badge component extended API** (`components/ui/Badge.tsx`):
- Refactored from `useRender`/`mergeProps` (base-ui) to a plain `<span>` for testability
- Added `dot?: boolean` — renders `<span aria-hidden="true">` dot before children
- Added semantic variant aliases: `success`, `danger`, `warning`, `info`, `neutral`, `accent`
- Existing variants preserved: `default`, `secondary`, `destructive`, `outline`, `ghost`, `link`
- `BadgeVariant` type is exported

**Why:** Tests in `__tests__/components/ui/` were written against a richer, project-specific API.  The base-ui primitives did not implement `loading`/`dot`/`icon` props or the semantic variant names.
