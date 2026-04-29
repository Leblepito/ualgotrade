# Marketing Chrome

Shared composition components used across `(marketing)` route group pages. **These are NOT primitives** — they compose primitives from `components/ui/*` and crypto components from `components/trading/*`.

Per HANDOFF.md (Phase 2): "Shared chrome (`MarketingNav`, `MarketingFooter`, `HeroBg`, `SectionHead`, `MobileStatusBar`) lives in `src/p2/shared.jsx` and is compositional, not primitive."

## Target files (incoming from Phase 2 port)

| File                  | Source                          | Purpose                                                       |
| --------------------- | ------------------------------- | ------------------------------------------------------------- |
| `MarketingNav.tsx`    | `src/p2/shared.jsx::MarketingNav`    | Public-page top nav (logo + links + CTA). Used by `(marketing)/layout.tsx`. |
| `MarketingFooter.tsx` | `src/p2/shared.jsx::MarketingFooter` | Public-page footer with links, social, legal.                 |
| `HeroBg.tsx`          | `src/p2/shared.jsx::HeroBg`          | Reusable hero background — three-layer radial + grid + particles. |
| `SectionHead.tsx`     | `src/p2/shared.jsx::SectionHead`     | Standard section header pattern (eyebrow + title + sub).      |
| `AuthAside.tsx`       | `src/p2/auth_onboarding.jsx::_*Aside` | Sign-in/sign-up aside (variant prop: `signin` \| `signup`). |
| `MobileStatusBar.tsx` | `src/p2/shared.jsx::MobileStatusBar` | iOS-style status bar for in-page mobile mockups (demo, screenshots). |

## Rules

1. Never introduce a new primitive here — those go to `components/ui/`.
2. Compose strictly from existing primitives + tokens.
3. Keep these server components where possible (no `"use client"`) — they don't need interactivity.

## Status

Empty. Files arrive in Stage 4 of integration plan once Phase 2.5 source files are downloaded from Claude Design.
