/**
 * (marketing) route group — shared layout for public, SEO-indexable pages.
 *
 * Once Phase 2 ports complete, this layout will render:
 *   <MarketingNav /> + {children} + <MarketingFooter />
 *
 * Currently a pass-through stub — the route group exists so that pages can be
 * progressively moved here without URL changes (route groups don't affect URL).
 *
 * See: docs/superpowers/plans/2026-04-21-design-system-v2-integration.md
 */

export default function MarketingLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    // TODO Stage 4: wrap with <MarketingNav /> and <MarketingFooter />
    // when components/marketing/* lands from Phase 2 port.
    return children;
}
