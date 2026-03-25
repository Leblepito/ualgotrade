import WidgetGrid from "@/components/dashboard/WidgetGrid";
import { FreeTierBanner } from "@/components/FreeTierBanner";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Dashboard",
  description: "Your personalized trading dashboard with customizable widgets, live market data, and portfolio overview.",
  path: "/dashboard",
});
export const dynamic = "force-dynamic";

export default function DashboardPage() {
  return (
    <div className="min-h-screen trading-grid-bg" style={{ background: "var(--u2-trade-surface, #0a0a0f)" }}>
      <FreeTierBanner />
      <WidgetGrid />
    </div>
  );
}
