---
name: project_known_patterns
description: Known contracts, patterns and past bugs in the u2Algo platform codebase
type: project
---

## API Contracts (verified 2026-03-18)

- `GET /api/admin/subscriptions` returns `{ subscriptions: AdminSubscription[], page, size }` — NOT a flat array. Frontend must unwrap `.subscriptions`.
- `PATCH /api/account/display-name` — uses PATCH, not POST.
- `PATCH /api/account/notification-prefs` — uses PATCH.
- `POST /api/marketplace/review` — body fields: `{ indicatorSlug, rating, reviewText }` (not `indicatorId` or `comment`).
- `GET /api/marketplace/indicators/:slug` — returns reviews inline in the response object.

## Auth Patterns
- JWT is in httpOnly cookie; `getAccessToken()` returns a sentinel `"__httponly__"` when signed in, not the real token.
- All state-mutating requests must include `X-CSRF-Token` header (from `getCsrfToken()` in lib/auth.ts).
- `signIn()` returns either `AuthResult` or `{ requires2FA: true, tempToken: string }` — callers must discriminate with `"requires2FA" in result`.

## Admin Layout
- `/admin/**` is wrapped by `AdminLayout` which already applies `AdminGuard`. Sub-pages must NOT re-wrap with `AdminGuard`.
- Sub-pages must NOT include `<Navbar />` — the admin layout provides sidebar nav via `AdminNav`.

## Past Bugs Fixed
- `MarketplaceController.GetIndicatorBySlug`: reader was closed before fields were read — fields must be captured into local variables before `CloseAsync()`. Fixed 2026-03-18.
- `AdminMarketingPage` double-wrapped `AdminGuard`. Fixed 2026-03-18.
- `AuthClient.tsx`: inner `const result = await signIn(...)` shadowed outer `const result = schema.safeParse(...)`. Renamed inner to `signInResult`. Fixed 2026-03-18.
- `validate2FA` / `validateBackupCode` used `res.text()` for errors — changed to JSON parsing for consistency. Fixed 2026-03-18.

**Why:** Contracts and patterns are not always obvious from type names alone; these notes prevent re-introduction of the same bugs.
**How to apply:** Before writing any fetch call to admin/marketplace/account endpoints, check this file first.
