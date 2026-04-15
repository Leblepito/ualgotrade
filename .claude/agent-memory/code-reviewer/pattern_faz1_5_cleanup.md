---
name: FAZ 1-5 System Cleanup Patterns
description: Patterns and issues found during FAZ 1-5 cleanup review (2026-03-20) — security hardening, dead-code removal, test quality, frontend lazy loading
type: project
---

## Key good patterns established

- `hmac.compare_digest` now used in both `main.py` and `ws.py` — timing-safe secret comparison
- OpenAPI docs blocked in production via `settings.debug` gate
- `RequestBodySizeLimitMiddleware` added at 1 MB
- CORS `allow_methods` and `allow_headers` now explicit (no more wildcard)
- `_audit()` helper emits structured logs for kill-switch and weight-change events
- `_exchange_info_cache` now has LRU-style eviction at 200 entries
- `aiofiles` used for async state save in both orchestrator and hedge_bot
- `(platform)` route group with `SwarmProvider + TradingProvider` scoped to trading pages only (was global in root layout)
- `ConditionalExpertChat` and `ConditionalOnboarding` skip on auth/pricing pages via `usePathname`
- `ChatShell` extracted as reusable headless chat primitive
- `createPageMetadata()` factory in `lib/metadata.ts` — consistent SEO/OG/Twitter/hreflang output
- Funding components moved to `components/funding/` subfolder with re-export shims for backwards compat

## Issues found

### CRITICAL
- `int(content_length)` in `RequestBodySizeLimitMiddleware` — no try/except around parseInt; a non-numeric Content-Length header (which is valid per RFC as a missing or corrupt value) will throw a `ValueError` and crash the middleware chain with a 500
- `loop.create_task(_write_state_file(...))` fires-and-forgets — if the loop is torn down or the task throws an unhandled exception the state file may not be written and the error is silently swallowed; IO errors in `_write_state_file` only log, they do not propagate; the outer `save_state` try/except only catches `TypeError/ValueError` — `OSError` from the async path is never caught at the outer level
- `PositionManager` import deleted from orchestrator_core.py but `position_manager.py` still exists — unclear if any mixin still calls it through a different path; need to verify no live call site remains

### WARNING
- Body-size middleware only checks `Content-Length` header — a client that omits the header (chunked transfer encoding) bypasses the limit entirely; real defence requires buffering the body stream
- `test_admin_agent_performance_returns_200` is marked `@pytest.mark.xfail` with a bug note — this signals a pre-existing `KeyError 'agent_name'` in `quant_lab.py:272` that is unresolved and silently passing the CI
- `test_hmac_compare_digest_used_in_main` only asserts that the `hmac` stdlib module exists — it does not actually verify that `hmac.compare_digest` is called in the application path; the test would pass even if the code used `!=` comparison
- `test_post_agent_weight_missing_name` accepts both 200 and 422 — too permissive; the endpoint should always return 422 for a missing required field and the test should assert that
- `unoptimized` prop present on marketplace slug Image (`frontend/app/(platform)/marketplace/[slug]/page.tsx:274`) for a user-supplied `item.previewImage` URL — skips Next.js image optimization and allows any external domain without `remotePatterns` config; combined security and performance issue
- `createPageMetadata` generates `hreflang` alternates as `path?lang=locale` — query-param i18n is not recognised by search engines as a proper locale alternate; hreflang should use subdirectory or subdomain format (`/tr/analysis`)
- Docs path double-check logic in `verify_internal_secret` is redundant: the `if not settings.debug and request.url.path in docs_paths` block inside `if request.url.path in exempt_paths` can never be reached in production because `docs_paths` is only added to `exempt_paths` when `settings.debug` is True — the block is dead code but harmless

### SUGGESTION
- `SKIP_PREFIXES` lists in `ConditionalExpertChat` and `ConditionalOnboarding` are identical except for `/admin` — consider a shared constant to avoid drift
- `_audit` helper logs to stdlib `logger.info` — consider routing to a dedicated `AUDIT` logger or a structlog bound context so audit events can be filtered/forwarded to a SIEM separately from debug noise

**Why:** patterns from this review that represent the project's security posture trajectory and test anti-patterns
**How to apply:** Flag any future `int(header_value)` without try/except; flag xfail tests as unresolved bugs; flag `unoptimized` on externally-sourced images
