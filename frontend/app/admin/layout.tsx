"use client";

import { AdminGuard } from "@/components/AdminGuard";
import { AdminNav } from "@/components/admin/AdminNav";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminGuard>
      <div
        className="min-h-screen flex"
        style={{ background: "var(--u2-surface-base)", color: "var(--u2-text-primary)" }}
      >
        <AdminNav />
        <main className="flex-1 overflow-auto min-h-screen">
          <div className="sticky top-0 z-10 h-px" style={{ background: "linear-gradient(90deg, #ff3366, #00f0ff, #00ff88)" }} />
          {children}
        </main>
      </div>
    </AdminGuard>
  );
}
