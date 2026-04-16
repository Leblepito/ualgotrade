---
name: Social Follow Buttons
description: Social follow buttons (X, Instagram, Facebook) added to Footer and blog pages
type: project
---

Social follow buttons implemented across the site as of 2026-03-18.

- Footer.tsx: X, Instagram, Facebook icons with neon hover effects. Links from NEXT_PUBLIC_SOCIAL_TWITTER/INSTAGRAM/FACEBOOK env vars.
- ShareButtons.tsx (components/marketing/): Client component for blog post share (X, Facebook, copy-link).
- SocialFollowCTA.tsx (components/marketing/): "Follow us" banner for blog listing page.

**Why:** High-priority task from agent spec — social follow buttons in Footer always visible.
**How to apply:** When updating Footer or blog pages, preserve these social components. Add NEXT_PUBLIC_SOCIAL_* env vars for real account URLs.
