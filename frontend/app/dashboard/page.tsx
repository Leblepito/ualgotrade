import { Metadata } from "next";
import WidgetGrid from "@/components/dashboard/WidgetGrid";

export const metadata: Metadata = { title: "Dashboard | u2Algo" };
export const dynamic = "force-dynamic";

export default function DashboardPage() {
  return <WidgetGrid />;
}
