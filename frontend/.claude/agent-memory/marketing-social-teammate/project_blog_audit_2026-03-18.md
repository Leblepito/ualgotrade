---
name: blog_audit_2026-03-18
description: Results of marketing/blog/social audit on 2026-03-18 — issues found and fixes applied
type: project
---

Full audit of blog, social, and marketing frontend on 2026-03-18. All issues fixed.

**Why:** Routine audit before feature work to catch XSS, broken imports, and missing API routes.

**How to apply:** Reference this when adding new blog/marketing features to avoid regressing these patterns.

## Issues found and fixed

### 1. XSS — code blocks not HTML-escaped (lib/blog.ts — FIXED)
Fenced code blocks (` ``` `) and inline backtick code inserted verbatim into `<pre><code>` tags. Content like `</code><script>alert(1)</script>` would break out. Fixed with placeholder-based extraction and `escapeHtml()` before insertion.

### 2. XSS — broken paragraph wrap regex silently dropped text (lib/blog.ts — FIXED)
`replace(/^(?!<[h|l|p|u|o|b|c|p])/gm, "")` was a no-op that deleted plain-text lines. Removed the broken regex entirely; paragraph wrapping is now handled only by the `\n\n` → `</p><p>` step.

### 3. XSS — link href not scheme-validated (lib/blog.ts — FIXED)
`[text](javascript:alert(1))` would be rendered as a live `javascript:` URI. Fixed with `safeHref()` which allows only `https?://`, `/`-relative, and `#`-anchor URLs; anything else becomes `#`. Also added `rel="noopener noreferrer"` to all generated links.

### 4. Missing `generate-plan` in frontend marketing proxy (app/api/marketing/route.ts — FIXED)
The AI engine has `POST /marketing/generate-plan` but the frontend allowedActions list did not include it. Admin dashboard calls to generate-plan would have received 400. Added `"generate-plan"` to the allowedActions array.

### 5. Twitter timeline widget missing widgets.js script (app/blognews/page.tsx — FIXED)
The `<a class="twitter-timeline">` embed requires `https://platform.twitter.com/widgets.js` to hydrate but no `<Script>` tag existed. Added `<Script src="..." strategy="lazyOnload" async />` inside the embed container.

## Issues found — no fix required (correct as-is)

- `blog/page.tsx` — clean, all imports resolve, no XSS vectors (post data is server-side-typed, tags/titles rendered as text nodes via JSX).
- `blog/[slug]/page.tsx` — JSON-LD uses `JSON.stringify` inside `dangerouslySetInnerHTML` which is safe as long as the data is server-controlled (it is).
- `ShareButtons.tsx` — `"use client"`, window.location access guarded by `typeof window !== "undefined"`. Clean.
- `SocialFollowCTA.tsx` — server component, `NEXT_PUBLIC_*` env vars resolved at build time. Clean.
- `Footer.tsx` — social links use env vars with safe fallbacks, all external links have `rel="noopener noreferrer"`. Clean.
- `app/api/marketing/route.ts` — allowlist-only action routing, no user-controlled paths forwarded verbatim. Clean.
- `SwarmDashboard.tsx` — all user-facing values rendered as JSX text nodes (no dangerouslySetInnerHTML). The `&rarr;`/`&#8594;` HTML entities used inside JSX are safe. Clean.
- `types/swarm.ts` — all types clean, `sentiment_momentum` correctly typed as optional `number | null`.
