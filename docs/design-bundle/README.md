# Design Bundle — Read-Only Reference

**Source:** Claude Design tool output (browser-side artifact)
**Original location:** `C:\Users\utkuc\Downloads\u2Algo Design Systemv1 (1)\`
**Bundle date:** 2026-04-21
**Phases included:** 1 + 2 + 2.5 + 3
**Total size:** ~640 KB

---

## What this is

These are the canonical source artifacts produced by Claude Design during the v2 design system build. They are vendored here so the migration team (and any subsequent Claude Code session) can read them via `git` rather than depending on the local Downloads path.

## What this is NOT

- **Not production code.** These files run only inside the playground HTML pages via Babel-standalone. The TypeScript port lives in `frontend/components/ui/*` and `frontend/components/trading/*`.
- **Not editable.** Treat as immutable. If a primitive needs a fix, fix it in the ported `.tsx` file, not here. If the design tool produces a Phase 4+ revision, drop the new bundle alongside as `design-bundle-v2/`.
- **Not the full bundle.** Skipped from the original drop: `assets/`, `frontend/` (design tool's local export, irrelevant), `kits/`, `screenshots/`, `system/`, `uploads/` (5.4 MB of reference images). Only port-essential files are vendored.

## Contents

| Path                          | What it is                                                              |
| ----------------------------- | ----------------------------------------------------------------------- |
| `HANDOFF.md`                  | Canonical handoff document. API contracts, migration mapping, deferred patterns, Phase 2 + 2.5 additions. **Read this before any port work.** |
| `tokens.css`                  | Full token sheet. `--u2-*` namespace canonical values. Audit against `frontend/app/globals.css`. |
| `playground.html`             | Phase 1 demo entry. Renders tokens showcase + 30 primitives + 14 crypto + 3 flagships. |
| `playground-phase2.html`      | Phase 2 demo. 8 conversion-funnel screens (features, how-it-works, pricing, demo, auth ×3, onboarding). |
| `playground-phase3.html`      | Phase 3 demo. 8 trading-core screens (trading, signals, analysis, backtest, indicators, performance, portfolio, markets). |
| `src/icons.jsx`               | Lucide icon wrapper. ~120 icons preloaded by string name.                |
| `src/primitives.jsx`          | **40 primitives** (30 Phase 1 + 10 Phase 2.5 harvest). Migration target: `frontend/components/ui/*.tsx`. |
| `src/crypto.jsx`              | **14 crypto-domain components** (PriceCell, CandleChart, ConsensusViewer, RiskGauge, …). Migration target: `frontend/components/trading/*.tsx`. |
| `src/landing_page.jsx`        | Phase 1 flagship A — landing reference. Migration target: `frontend/app/page.tsx`. |
| `src/dashboard_page.jsx`      | Phase 1 flagship B — dashboard reference. Migration target: `frontend/app/(platform)/dashboard/`. |
| `src/bot_page.jsx`            | Phase 1 flagship C — bot cockpit reference. Migration target: `frontend/app/(platform)/bot/`. |
| `src/system_page.jsx`         | Token showcase page (playground-internal).                              |
| `src/primitives_page.jsx`     | Primitives gallery (playground-internal).                               |
| `src/crypto_page.jsx`         | Crypto-component gallery (playground-internal).                         |
| `src/app.jsx`                 | Phase 1 tab shell — mounts into `#root` (playground-internal).          |
| `src/p2/shared.jsx`           | Phase 2 marketing chrome — `MarketingNav`, `MarketingFooter`, `HeroBg`, `SectionHead`, `BrandMark`, `GradText`, `MobileStatusBar`. Migration targets: `frontend/components/marketing/*` + `frontend/components/brand/*`. |
| `src/p2/marketing.jsx`        | Phase 2 marketing screens — Features, HowItWorks, Pricing, Demo. Migration target: `frontend/app/(marketing)/*`. |
| `src/p2/auth_onboarding.jsx`  | Phase 2 auth + onboarding — AuthHybrid, SignIn, SignUp, Onboarding. Migration target: `frontend/app/(auth)/*`. |
| `src/p2/app.jsx`              | Phase 2 tab shell.                                                      |
| `src/p3/shared.jsx`           | Phase 3 trading chrome (any reusable trading-specific layout).          |
| `src/p3/trading.jsx`          | Trading-workbench screens. Migration target: `frontend/app/(platform)/trading/`, `analysis/`, `backtest/`, `indicators/`. |
| `src/p3/portfolio.jsx`        | Portfolio + performance. Migration target: `(platform)/portfolio/`, `(platform)/performance/`. |
| `src/p3/markets.jsx`          | Markets overview + signals. Migration target: `(platform)/markets/`, `(platform)/signals/`. |
| `src/p3/screens_a.jsx`        | Additional Phase 3 screen group A (see playground-phase3.html for tab mapping). |
| `src/p3/screens_b.jsx`        | Additional Phase 3 screen group B.                                       |

## Migration plan

See `docs/superpowers/plans/2026-04-21-design-system-v2-integration.md`. Stage 2 ports primitives + crypto components. Stage 3 replaces flagships. Stage 4 ports Phase 2 screens. Stage 5+ ports Phase 3 screens.

## Removal

After Stage 5 (or whatever stage finalizes the port), this bundle should be removed via `git rm -r docs/design-bundle/`. The migration plan + the actual `.tsx` ports become the lasting record.

## Why vendored

Without this directory in git, any continuation Claude session loses access to the source files (Downloads folder is local-only and may be cleaned). Vendoring ensures the port can be resumed on any machine that clones the repo.
