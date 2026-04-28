# `(auth)` Route Group

Funnel-interior pages — sign-in, sign-up, hybrid choice, onboarding. **Not SEO-indexable** (set `noindex` in metadata).

## Pages incoming from Phase 2

| URL              | Source                                          | File                                 |
| ---------------- | ----------------------------------------------- | ------------------------------------ |
| `/auth`          | `src/p2/auth_onboarding.jsx::AuthHybridPage`    | `(auth)/auth/page.tsx`               |
| `/auth/signin`   | `src/p2/auth_onboarding.jsx::SignInPage`        | `(auth)/auth/signin/page.tsx`        |
| `/auth/signup`   | `src/p2/auth_onboarding.jsx::SignUpPage`        | `(auth)/auth/signup/page.tsx`        |
| `/onboarding`    | `src/p2/auth_onboarding.jsx::OnboardingPage`    | `(auth)/onboarding/page.tsx`         |

## Chrome decision

Per HANDOFF.md: "Auth pages go in their own `(auth)` group with **no nav/footer** — they have dedicated chrome."

The `layout.tsx` here renders only:
- A subtle background (lighter than marketing hero)
- Optional `<BrandMark />` top-left (corner only, no nav)
- Children

## Onboarding gating

Per HANDOFF.md: "`/onboarding` should be gated by a `needs-onboarding` cookie set at signup; completed users get redirected to `/dashboard`."

Implement in `middleware.ts` once `/onboarding` page lands.

## Status

Empty. `layout.tsx` is a pass-through stub.
