"use client";

import { AdminGuard } from "@/components/AdminGuard";
import MarketingDashboard from "./MarketingDashboard";

export default function AdminMarketingPage() {
    return (
        <AdminGuard>
            <MarketingDashboard />
        </AdminGuard>
    );
}
