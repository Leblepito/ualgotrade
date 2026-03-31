---
name: Landing Page Redesign — Phase 0 Review
description: Review of conversion quick wins: design-tokens.ts, SocialProofStrip, cta-glow animation, GlassCard, RiskDisclaimer+NewsletterCapture wiring — patterns and issues found
type: project
---

Review date: 2026-03-28

## Confirmed good patterns
- CTABanner email form correctly delegates to proxy route `/api/newsletter/subscribe` (not direct backend). In-memory rate limiter (3 req/hr/IP) + origin check present.
- GlassCard as="…" prop enables semantic HTML (div/section/article) — correct.
- `prefers-reduced-motion` media query in globals.css collapses all animations — cta-glow and particle field are safely covered.
- ParticleField canvas has `aria-hidden="true"`, decorative glow divs also aria-hidden.
- `// eslint-disable-next-line react-hooks/set-state-in-effect` on setMounted(true) inside useEffect — project-wide convention, intentional no-op doc comment.

## Recurring issues found in this PR

### cta-glow keyframe duplication
`@keyframes cta-glow` is defined in TWO places:
1. `globals.css` line 372 (correct, global)
2. `HeroSection.tsx` line 289 via `dangerouslySetInnerHTML` `<style>` tag (unnecessary duplicate)

Both CTABanner and HeroSection apply it via inline `style={{ animation: "cta-glow …" }}` instead of using the `.animate-cta-glow` utility class already in globals.css. Should use className instead of inline style, and remove the <style> injection from HeroSection.

### design-tokens.ts not yet consumed
The file is authored but no component imports from it yet (only globals.css mentions it in a comment). It is dead code until adoption begins. Low risk but worth tracking.

### Inconsistent social proof numbers
HeroSection says "2,400+ Active Traders", CTABanner says "Join 12,000+ traders". These are hardcoded strings on the same page. The discrepancy can erode trust.

### CTABanner form: no actual API call
CTABanner.handleSubmit calls setSubmitted(true) but never calls any API. The duplicate email-capture form has no backend wiring — only the NewsletterCapture component (which uses postApi) is properly wired. CTABanner form is silently dropping submissions.

**Why:** CTABanner and NewsletterCapture both render on the landing page and both capture email. Only NewsletterCapture is wired. CTABanner is orphaned.
**How to apply:** In future landing reviews, check whether email-capture forms are actually wired to an API, not just updating local state.
