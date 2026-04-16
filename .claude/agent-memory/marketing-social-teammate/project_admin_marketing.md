---
name: Admin Marketing Dashboard
description: Admin-only marketing dashboard at /admin/marketing for triggering content cycles, social posts, SEO audits
type: project
---

Admin marketing dashboard implemented 2026-03-18.

- frontend/app/admin/marketing/page.tsx — AdminGuard wrapper
- frontend/app/admin/marketing/MarketingDashboard.tsx — Full dashboard UI
- frontend/app/api/marketing/route.ts — Next.js proxy to AI Engine marketing endpoints
- Navbar.tsx — "Marketing" link added for admin users (pink color)

API endpoints exposed: run-weekly-cycle, run-social-cycle, seo-audit, generate-all-meta-tags, analytics-report.

**Why:** Needed to give admin users control over the marketing swarm without direct API access.
**How to apply:** Marketing dashboard proxies to AI Engine at AI_ENGINE_URL. Add new marketing actions to the allowlist in api/marketing/route.ts.
