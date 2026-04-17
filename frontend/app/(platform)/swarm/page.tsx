"use client";

import { AdminGuard } from "@/components/AdminGuard";
import SwarmDashboard from "./SwarmDashboard";

export default function SwarmPage() {
  return (
    <AdminGuard>
      <SwarmDashboard />
    </AdminGuard>
  );
}
