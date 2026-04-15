---
name: Domain boundary enforcement
description: Do not touch trading-core, education, or platform files — only marketing/social/blog/Footer
type: feedback
---

Do NOT modify files owned by other teammates, even if tasks are unowned and unblocked.

**Why:** Tasks #20 (IndicatorPopup) and #21 (SignalFeed/swarm.ts) were grabbed without checking domain ownership, causing potential file conflicts with the trading-core teammate.

**How to apply:** Only work on files explicitly listed in the agent spec domain:
- `frontend/components/Footer.tsx`
- `frontend/app/blog/**`
- `frontend/components/marketing/**`
- `ai-engine/src/agents/marketing/**`
- `ai-engine/src/api/marketing_router.py`
- `frontend/app/admin/marketing/**`
- `frontend/app/api/marketing/**`

Never touch: trading components (SignalFeed, IndicatorPopup, swarm.ts), education pages, platform/auth/payments files. Wait for team-lead to explicitly assign tasks rather than self-assigning unowned tasks from other domains.
