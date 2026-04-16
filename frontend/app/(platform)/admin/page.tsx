import type { Metadata } from "next";
import AdminDashboardClient from "./AdminDashboardClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Dashboard | U2Algo",
  description: "Platform administration dashboard with KPIs, revenue analytics, and user management.",
  alternates: { canonical: "/admin" },
};

export default function AdminPage() {
  return <AdminDashboardClient />;
}
