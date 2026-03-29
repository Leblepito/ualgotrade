import type { Metadata } from "next";
import DashboardClient from "./PageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard | U2Algo School",
  description:
    "Track your trading education progress — XP, streaks, certificates, and weekly goals.",
  alternates: { canonical: "/dashboard" },
};

export default function DashboardPage() {
  return <DashboardClient />;
}
