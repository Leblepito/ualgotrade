# Design System v2 — Integration Plan

**Status:** In flight
**Branch:** `design-system-v2-integration`
**Created:** 2026-04-21
**Source:** Claude Design tool output (3 phases: Foundation → Conversion Funnel → Primitive Harvest)

---

## Context

u2Algo engaged Claude Design (design AI tool) to produce a complete design system and reference screens. Output is a self-contained HTML+JSX playground at `C:\Users\utkuc\Downloads\`. This plan governs the port from playground → production repo.

### Phase outputs received

| Phase | Deliverable | Status |
|-------|-------------|--------|
| Phase 1 | Foundation — tokens + 30 primitives + 14 crypto components + 3 flagship screens (landing/dashboard/bot) | Delivered (source files pending local download) |
| Phase 2 | Conversion Funnel — 8 screens (features, how-it-works, pricing, demo, auth hybrid, signin, signup, onboarding) | Delivered (HANDOFF additions complete, source files pending) |
| Phase 2.5 | Primitive Harvest — 10 new primitives, all Phase 2 inline duplicates removed | **Delivered** (verified, playground renders clean) |
| Phase 3 | Trading Core — 8 screens (trading hub, signals, analysis, backtest, indicators, performance, markets, portfolio) | Pending |
| Phase 4 | Strategies + Marketplace + Swarm — 6 screens | Pending |
| Phase 5 | Admin + Settings + Social — 10 screens | Pending |
| Phase 6 | A11y audit, real data wiring, theming variants, responsive polish | Deferred |

### Key architectural decisions from HANDOFF.md

1. **Token namespace is `--u2-*` and canonical.** Existing repo already layers `--u2-*` alongside shadcn tokens — integration is mostly additive, nothing removed.
2. **Crypto components live under `components/trading/`** — product surface, not UI chrome.
3. **Shared marketing chrome is compositional, NOT primitive.** MarketingNav, MarketingFooter, HeroBg, SectionHead, GradText, BrandMark compose existing primitives — they go under `components/marketing/` and `components/brand/`.
4. **Route groups:** `(marketing)` for public pages shares layout with MarketingNav + MarketingFooter; `(auth)` has dedicated chrome (no nav/footer); platform pages stay in `(platform)`.
5. **Component API contracts are strict** (see "Known API shapes" section below) — breaking these causes silent render failures.

---

## Phase 2.5 primitive set (40 total — Phase 1 30 + harvest 10)

### New primitives delivered in 2.5

Per HANDOFF.md "Phase 2.5 additions". All extend the Phase 1 API conventions: `value`/`onChange` for controlled state, `variant` enums, `size` matching Button, items as array-of-objects.

| Primitive                | API contract (preserve exactly)                                                                                       | Source                          |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `SegmentedToggle`        | `options: [{value,label,icon?}]`, `value`, `onChange`, `size?: "sm"\|"md"\|"lg"`, `variant?: "bordered"\|"ghost"`     | `src/primitives.jsx`            |
| `OAuthButtonRow`         | `providers: Array<"google"\|"github"\|"passkey"\|"apple"\|"discord">`, `onProvider(p)` — uses `OAUTH_PROVIDER_MAP`    | `src/primitives.jsx`            |
| `PasswordStrengthMeter`  | `value: string`, `score?: 0..4` (computes if absent)                                                                 | `src/primitives.jsx`            |
| `FaqAccordion`           | `items: [{q,a}]`, `singleOpen?: boolean = true`, `seo?: boolean` (emits inline JSON-LD `FAQPage`)                    | `src/primitives.jsx`            |
| `ComparisonTable`        | `rows: [{label, values: string[]}]`, `tiers: string[]`, `highlightTier?: string` — collapses below 720px              | `src/primitives.jsx`            |
| `ValueCard`              | `icon`, `title`, `body`, `tag?`, `variant?: "outline"\|"glow"`, `onClick?`                                            | `src/primitives.jsx`            |
| `SocialProofStats`       | `stats: [{k,v,sub?}]`, `animate?: boolean`, `columns?: number` — IntersectionObserver entrance                       | `src/primitives.jsx`            |
| `WizardProgress`         | `step: number`, `total: number`, `labels: string[]`, `onStepClick?(i)`                                                | `src/primitives.jsx`            |
| `WizardShell`            | `steps: [{key,label,Component,validate?}]`, `initialStep?`, `onFinish`, `onExit?`, `brandSlot?`, `headerLeft?`        | `src/primitives.jsx`            |
| `ScrollyReveal`          | `direction?: "up"\|"down"\|"left"\|"right"`, `threshold?: number = 0.2`, `delay?: number`, `as?: string = "div"`      | `src/primitives.jsx`            |

### Phase 2.5 invariants (Claude Design confirmed)

- **No Phase 1 primitive API changed.** Original 30 retain exact signatures.
- **No `tokens.css` edits in Phase 2.5.** All new primitives consume `var(--u2-*)` only.
- **No new icons added.** Uses existing lucide registry: `Globe`, `GitBranch`, `Fingerprint`, `Apple`, `MessageCircle`, `Plus`, `Minus`, `ArrowLeft`, `ArrowRight`, `CheckCircle2`.
- **All Phase 2 i18n keys preserved.** Refactor passed copy through new primitive props — no key renames or deletions.
- **Zero inline duplicates remaining** across `src/p2/marketing.jsx` and `src/p2/auth_onboarding.jsx`.

### Visual deltas after harvest (intentional micro-improvements)

- `/features` pillars — `ScrollyReveal` adds fade-and-rise on scroll (was static)
- `/features` outcomes — `SocialProofStats animate` triggers count-up entrance
- `/pricing` toggle — `Switch + 2 labels` collapsed into single `SegmentedToggle`
- `/how-it-works` steps — `ScrollyReveal` per row (was no animation)
- `/pricing` FAQ — `seo` prop emits JSON-LD `FAQPage` (invisible, indexable)

### Migration mapping additions (new `components/ui/` files)

| Primitive                | Repo destination                                            |
| ------------------------ | ----------------------------------------------------------- |
| `SegmentedToggle`        | `frontend/components/ui/SegmentedToggle.tsx`                |
| `OAuthButtonRow`         | `frontend/components/ui/OAuthButtonRow.tsx`                 |
| `PasswordStrengthMeter`  | `frontend/components/ui/PasswordStrengthMeter.tsx`          |
| `FaqAccordion`           | `frontend/components/ui/FaqAccordion.tsx`                   |
| `ComparisonTable`        | `frontend/components/ui/ComparisonTable.tsx`                |
| `ValueCard`              | `frontend/components/ui/ValueCard.tsx`                      |
| `SocialProofStats`       | `frontend/components/ui/SocialProofStats.tsx`               |
| `WizardProgress`         | `frontend/components/ui/WizardProgress.tsx`                 |
| `WizardShell`            | `frontend/components/ui/WizardShell.tsx`                    |
| `ScrollyReveal`          | `frontend/components/ui/ScrollyReveal.tsx`                  |
| `OAUTH_PROVIDER_MAP`     | `frontend/lib/oauth-providers.ts` (colocated with row)      |

### Onboarding implementation note

`WizardShell` is fully wired in primitives.jsx but the playground's `/onboarding` screen continues to use a pre-existing inline scaffold (predates the primitive). When porting to `frontend/app/onboarding/page.tsx`, consume `<WizardShell steps={[...]} onFinish={...} />` directly — do **not** hand-roll the topbar/footer layout.

---

## Known API shapes (preserve exactly when porting)

From HANDOFF.md — these are non-negotiable:

- `<Button leading="Play" trailing="ArrowRight">` — icons by **name string**, not `leftIcon`/`rightIcon`/`leadingIcon`.
- `<IconButton name="Bell" variant="ghost" />` — no `badge` prop; wrap in a relative span if you need a count dot.
- `<Pill color="#00ff88" dot>LIVE</Pill>` — `color` is a **hex string**, not a semantic tone. Build `<SuccessPill>`/`<DangerPill>` wrappers in the repo.
- `<Badge status="success|danger|warning|info|accent|neutral">` — Badge is the semantic tone variant.
- `<StatCard delta={4.5}>` — `delta` is a **number** (interpreted as %). Text subtitles go through your own wrapper.
- `<Tabs tabs={[{ value, label, icon, count }]} value onChange />` — key is `value`, not `id`.

---

## Dependency graph

```
tokens.css (Phase 1)
    │
    ├─── globals.css additions (this branch)
    │       │
    │       └─── shadcn token bridge (--primary: var(--u2-cyan), etc.)
    │
    └─── primitives.jsx → components/ui/*.tsx (TypeScript port)
            │
            ├─── crypto.jsx → components/trading/*.tsx
            │
            └─── shared.jsx (Phase 2) → components/marketing/* + components/brand/*
                    │
                    └─── Phase 2 page compositions → app/(marketing)/* + app/(auth)/*
                            │
                            └─── Phase 3-5 page compositions (future)
```

Everything downstream of tokens.css. Port order MUST respect this graph.

---

## Integration sequence

### Stage 1 — Scaffolding (this branch, active)

No behavior changes. Prepares target shape.

- [x] Branch created: `design-system-v2-integration`
- [ ] Migration plan doc (this file)
- [ ] Append Phase 1 tokens missing from `globals.css`:
  - `--u2-cyan-alt` (gradient companion to `--u2-cyan`)
  - `--u2-gradient-text` (text gradient stops)
  - `--u2-bg-hero` (three layered radials)
  - `--u2-card-bg` (rgba(255,255,255,0.03) — canonical card surface)
  - `--u2-dur-fast/base/slow` (motion durations)
  - `--u2-ease-standard/emphasized` (two custom easings)
  - Keyframes: `spin`, `slide-in-right`, `slide-in-left` (injected by primitives.jsx at runtime in playground; need to be static in production)
- [ ] Scaffold `components/marketing/` directory with README explaining Phase 2 targets
- [ ] Scaffold `components/brand/` directory with README (GradText, BrandMark)
- [ ] Scaffold `app/(marketing)/layout.tsx` — empty route group with shared layout placeholder
- [ ] Scaffold `app/(auth)/layout.tsx` — empty route group
- [ ] Verify `components/trading/` exists (it does) and note Phase 1 crypto components incoming

### Stage 2 — Phase 1 primitive port (requires source files)

BLOCKED on user downloading `tokens.css`, `src/primitives.jsx`, `src/crypto.jsx`, `src/icons.jsx` from Claude Design and placing in `C:\Users\utkuc\Downloads\u2algo-design\`.

Once source arrives:

- [ ] Copy `tokens.css` verbatim into a separate file: `frontend/app/tokens-v2.css`, import it from `globals.css`
- [ ] Audit `tokens-v2.css` vs existing `globals.css` `--u2-*` values — resolve conflicts preferring playground values (they are the canonical "intended shape")
- [ ] Port `src/icons.jsx` → `frontend/components/ui/icons/index.tsx` — TypeScript with name-union type
- [ ] Port the 40 primitives file-by-file from `src/primitives.jsx` into `frontend/components/ui/`:
  - **Phase 1 (30):**
    - Button / IconButton / AppLink → `button.tsx` (rewrite existing)
    - TextInput / NumericInput / Combobox / DateRange → `input.tsx` + `numeric-input.tsx` + `combobox.tsx`
    - Badge / Chip / Pill / Tag → `badge.tsx` (consolidate per HANDOFF)
    - Modal / Drawer / Popover / Tooltip → `dialog.tsx` + `drawer.tsx` (existing)
    - Toast / Banner → already handled by `sonner.tsx` (reskin)
    - Table / KpiTile / StatCard → `table.tsx` + `components/metrics/kpi-tile.tsx` + `components/metrics/stat-card.tsx`
    - Tabs / Breadcrumb / Pagination → `tabs.tsx` + `breadcrumb.tsx` + `pagination.tsx`
  - **Phase 2.5 harvest (10):**
    - SegmentedToggle, OAuthButtonRow, PasswordStrengthMeter, FaqAccordion, ComparisonTable, ValueCard, SocialProofStats, WizardProgress, WizardShell, ScrollyReveal → individual files in `components/ui/`
    - `OAUTH_PROVIDER_MAP` → `frontend/lib/oauth-providers.ts`
- [ ] Port `src/crypto.jsx` → `frontend/components/trading/*` (per-component files):
  - `PriceCell.tsx`, `CandleChart.tsx`, `OrderBookDepth.tsx`, `PositionRow.tsx`, `BotStatusCard.tsx` (exists — merge), `SignalCard.tsx`, `RiskGauge.tsx` (exists — merge), `DrawdownMeter.tsx`, `TickerStrip.tsx`, `ConsensusViewer.tsx`, `ExchangeLogoPicker.tsx`, `LeverageSlider.tsx`, `KillSwitchBanner.tsx`, `PnlSparkline.tsx`
- [ ] **Safety:** All ports preserve exact API shapes from HANDOFF. Any deviation must be documented in this file.

### Stage 3 — Phase 1 flagship visual validation

- [ ] Replace `app/page.tsx` landing flagship (keep old as `_legacy/`)
- [ ] Replace `app/(platform)/dashboard/DashboardClient.tsx` with Phase 1 flagship
- [ ] Replace `app/(platform)/bot/BotPageClient.tsx` with Phase 1 flagship
- [ ] `npm run dev` — visual smoke test
- [ ] Deploy to Railway preview URL for side-by-side comparison with prod

### Stage 4 — Phase 2 screens (Phase 2.5 complete — unblocked once source files arrive)

Phase 2.5 delivered 10 new primitives. Stage 4 unblocks once source bundle is downloaded and Stage 2 ports the 40-primitive set.

- [ ] Port `src/p2/shared.jsx` → `components/marketing/*` + `components/brand/*`
- [ ] Create `(marketing)` group layout using MarketingNav + MarketingFooter
- [ ] Create `(auth)` group layout (no nav/footer)
- [ ] Move existing `app/features/`, `app/how-it-works/`, `app/pricing/`, `app/demo/` into `app/(marketing)/`
- [ ] Move existing `app/auth/` into `app/(auth)/`
- [ ] Port `src/p2/marketing.jsx` exports to respective `app/(marketing)/*/page.tsx`
- [ ] Port `src/p2/auth_onboarding.jsx` exports to respective `app/(auth)/*/page.tsx`
- [ ] Wire i18n keys from HANDOFF Phase 2 additions — add to `lib/i18n/locales/*.json`
- [ ] Wire JSON-LD schema blocks per HANDOFF SEO table
- [ ] `/onboarding` gated by `needs-onboarding` cookie (middleware)

### Stage 5 — Phases 3-5 (future)

Each subsequent phase follows the same port pattern. Primitive set remains frozen after Phase 2.5.

---

## Risk register

| Risk | Mitigation |
|------|-----------|
| Playground primitive uses React 18 UMD; repo uses React 19 — API drift | Port as TypeScript rewrite, not verbatim copy. Preserve behavior, not implementation. |
| `--u2-*` token values in repo may not match playground's `tokens.css` | Playground is canonical per HANDOFF. Update repo to match, document any deliberate divergence here. |
| Tailwind v4 purges arbitrary-value classes | Use inline style for anything not in default palette. Define custom animations as `@keyframes` in globals.css. |
| Phase 1 flagships use mock data (`setInterval(Math.random())`) | Replace with Zustand/Redux subscriptions before production deploy. See Phase 6. |
| Existing routes outside route groups (e.g. `app/features/page.tsx`) | Move into `(marketing)` group is a filesystem move, not a URL change — no redirects needed. Verify with `npm run build` after move. |
| Phase 2.5 might add new primitives that Phase 1 didn't have | Expected. Update this plan's "Integration sequence" Stage 2 primitive list when Phase 2.5 lands. |

---

## Success criteria

Phase 1 integration (Stages 1-3) complete when:

1. `npm run build` succeeds with zero warnings related to tokens or primitives
2. `/` renders new landing flagship at parity or better than previous visual
3. `/dashboard` and `/bot` render new flagships behind a feature flag or query param (?v=2) for side-by-side
4. All three flagships pass a visual diff against the playground screenshots
5. `components/ui/*` exports 40 primitives matching HANDOFF API shapes (30 Phase 1 + 10 Phase 2.5 harvest)
6. `components/trading/*` exports 14 crypto components
7. Existing pages (strategies, signals, etc.) still render — no regression

Phase 2 integration (Stage 4) complete when:

1. `/features`, `/how-it-works`, `/pricing`, `/demo` render inside `(marketing)` group with MarketingNav + MarketingFooter
2. `/auth`, `/auth/signin`, `/auth/signup`, `/onboarding` render inside `(auth)` group
3. All 250+ Phase 2 i18n keys are in `en.json`, with TR/RU/AR/ZH/TH placeholders marked
4. SEO meta + JSON-LD present on 4 public pages
5. Lighthouse score ≥ 95 on `/pricing` (highest conversion page)

---

## Stage 2 — token audit log

`tokens-v2.css` created (additive harvest), imported from `globals.css`. Per HANDOFF playground is canonical; divergences resolved as follows:

| Token | Repo (pre-audit) | Bundle (canonical) | Resolution |
|-------|------------------|--------------------|------------|
| `--u2-bg-hero` | cyan/indigo/purple radials, smaller | bundle's larger cyan/purple/deep-blue radials | Override → bundle |
| `--u2-ease-standard` | `cubic-bezier(0.16, 1, 0.3, 1)` | `cubic-bezier(0.22, 1, 0.36, 1)` | Override → bundle |
| `--u2-card-bg-hover` | absent (`--u2-card-bg-raised` only) | `rgba(255,255,255,0.05)` | Added; raised retained |
| `--u2-font-sans` | absent (`--u2-font-body` exists) | bundle uses `--u2-font-sans` | Added as alias to body |

Additive (no conflict): `--u2-cyan-dim`, `--u2-cyan-border`, `--u2-blue`, `--u2-indigo`, `--u2-purple`, `--u2-gradient-primary/accent/success`, `--u2-text-faint`, `--u2-fs-*` (11), `--u2-lh-*` (4), `--u2-tracking-*` (7), `--u2-s-*` (10), `--u2-r-*` (7), `--u2-elev-*` (3), `--u2-glow-*` (4), `--u2-bp-*` (4).

Stage 2 token audit checkbox: [x]

### Stage 2 — primitive port destination deviation

Plan originally targeted `frontend/components/ui/{Button,Badge,...}.tsx` (rewrite existing PascalCase shadcn-style files). Audit found:

- 46 app imports reference existing `Button.tsx`, `Badge.tsx`, `Modal.tsx`, `Input.tsx`, `Select.tsx`, `Tabs.tsx`, `Tooltip.tsx`, `Card.tsx`, `EmptyState.tsx`. Their APIs (`leftIcon`, `variant="default"`, etc.) are incompatible with HANDOFF API contracts (`leading` string, `variant="primary"`, etc.).
- Lowercase shadcn files (`switch.tsx`, `popover.tsx`, `slider.tsx`, …) would case-collide with new `Switch.tsx`/`Popover.tsx` etc. on Windows (case-insensitive default).

**Resolution:** Phase 1 + 2.5 primitives land under `frontend/components/ui/v2/`. Existing files untouched; v2 imports use `@/components/ui/v2/Button`. Stage 3 flagship replace switches imports to v2 path. Stage 5+ deprecation removes v1 once flagships and pages are migrated. All other plan paths (`frontend/components/trading/*`, `frontend/lib/oauth-providers.ts`) unchanged.

## Current blocker

**Need:** Phase 1 source files from Claude Design download.

User action: Download from Claude Design artifact panel and place in `C:\Users\utkuc\Downloads\u2algo-design\` with structure:
```
u2algo-design/
  playground.html
  tokens.css
  src/
    icons.jsx
    primitives.jsx
    crypto.jsx
    app.jsx
    landing_page.jsx
    dashboard_page.jsx
    bot_page.jsx
    system_page.jsx
    primitives_page.jsx
    crypto_page.jsx
    p2/
      shared.jsx
      marketing.jsx
      auth_onboarding.jsx
      app.jsx
```

Once present, Stage 2 unblocks.
