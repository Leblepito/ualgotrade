/**
 * (auth) route group — funnel-interior pages (signin, signup, hybrid, onboarding).
 *
 * Per HANDOFF.md: no MarketingNav, no Footer — these pages have dedicated chrome.
 * Once Phase 2 ports complete, this layout will render a minimal background
 * with optional <BrandMark /> in the top-left corner only.
 *
 * Currently a pass-through stub.
 *
 * See: docs/superpowers/plans/2026-04-21-design-system-v2-integration.md
 */

export default function AuthLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    // TODO Stage 4: render minimal auth chrome (BrandMark corner + auth bg)
    // when components/brand/* lands from Phase 2 port.
    return children;
}
