"use client";

import { AdminGuard } from "@/components/AdminGuard";
import BotDashboard from "./BotDashboard";

export default function BotPageClient() {
  return (
    <AdminGuard>
      <BotDashboard />
    </AdminGuard>
  );
}
