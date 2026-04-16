import DashboardClient from "./DashboardClient";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Dashboard",
  description:
    "Your personalized trading dashboard with live portfolio overview, active bots, AI signals, and recent trades.",
  path: "/dashboard",
});
export const dynamic = "force-dynamic";

export default function DashboardPage() {
  return <DashboardClient />;
}
