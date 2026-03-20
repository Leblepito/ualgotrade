import WidgetGrid from "@/components/dashboard/WidgetGrid";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Dashboard",
  description: "Your personalized trading dashboard with customizable widgets, live market data, and portfolio overview.",
  path: "/dashboard",
});
export const dynamic = "force-dynamic";

export default function DashboardPage() {
  return <WidgetGrid />;
}
