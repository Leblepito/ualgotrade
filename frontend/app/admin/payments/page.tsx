"use client";

import { useState, useEffect, useCallback } from "react";
import { apiBaseUrl } from "@/lib/publicEnv";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import type { AdminSubscription } from "@/types/admin";

const API_BASE = apiBaseUrl();

const PROVIDER_COLORS: Record<string, string> = {
  stripe: "text-[#635bff]",
  paytr: "text-[#00f0ff]",
  iyzico: "text-[#00ff88]",
  crypto: "text-[#ffaa00]",
  manual: "text-[var(--u2-text-muted)]",
};

const PLAN_BADGE: Record<string, string> = {
  premium: "border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/10",
  pro: "border-[#00f0ff]/30 text-[#00f0ff] bg-[#00f0ff]/10",
  free: "",
};

export default function AdminPaymentsPage() {
  const { t } = useI18n();
  const [subs, setSubs] = useState<AdminSubscription[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [planFilter, setPlanFilter] = useState("");

  const fetchSubs = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), size: "50" });
    if (planFilter) params.set("plan", planFilter);

    try {
      const res = await fetch(`${API_BASE}/api/admin/subscriptions?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error();
      const data: { subscriptions: AdminSubscription[]; page: number; size: number } = await res.json();
      const list = data.subscriptions ?? [];
      setSubs(list);
      setHasMore(list.length === 50);
    } catch {
      setSubs([]);
    } finally {
      setLoading(false);
    }
  }, [page, planFilter]);

  useEffect(() => { fetchSubs(); }, [fetchSubs]);

  const formatDate = (d: string | null) =>
    d ? new Date(d).toLocaleDateString() : "—";

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold font-display" style={{ color: "var(--u2-text-primary)" }}>
          {t("admin_payments_title")}
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--u2-text-muted)" }}>
          Active subscriptions across all payment providers
        </p>
      </div>

      {/* Plan filter chips */}
      <div className="flex flex-wrap gap-2 mb-5">
        {["", "pro", "premium"].map((p) => (
          <button
            key={p || "all"}
            onClick={() => { setPlanFilter(p); setPage(1); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              planFilter === p
                ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                : "border-[var(--u2-border-subtle)] text-[var(--u2-text-muted)] hover:text-[var(--u2-text-primary)]"
            }`}
            style={planFilter !== p ? { background: "var(--u2-surface-overlay)" } : undefined}
          >
            {p === "" ? "All" : p.charAt(0).toUpperCase() + p.slice(1)}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>User</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Plan</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Provider</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Status</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Period</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Since</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm" style={{ color: "var(--u2-text-muted)" }}>
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-[#00f0ff] border-t-transparent rounded-full animate-spin" />
                    Loading...
                  </div>
                </td>
              </tr>
            ) : subs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm" style={{ color: "var(--u2-text-muted)" }}>
                  No subscriptions found.
                </td>
              </tr>
            ) : subs.map((sub, i) => (
              <tr
                key={`${sub.userId}-${sub.createdAt}`}
                style={i > 0 ? { borderTop: "1px solid var(--u2-border-subtle)" } : undefined}
              >
                <td className="px-4 py-2.5">
                  <div className="text-xs font-medium" style={{ color: "var(--u2-text-primary)" }}>{sub.email}</div>
                  <div className="text-[10px] font-mono mt-0.5" style={{ color: "var(--u2-text-muted)" }}>{sub.userId.slice(0, 8)}…</div>
                </td>
                <td className="px-4 py-2.5">
                  <Badge variant="outline" className={`text-[10px] ${PLAN_BADGE[sub.planCode] || ""}`}>
                    {sub.planCode.toUpperCase()}
                  </Badge>
                </td>
                <td className={`px-4 py-2.5 text-xs font-mono font-medium ${PROVIDER_COLORS[sub.provider?.toLowerCase()] || "text-[var(--u2-text-muted)]"}`}>
                  {sub.provider || "—"}
                </td>
                <td className="px-4 py-2.5">
                  <Badge
                    variant="outline"
                    className={`text-[10px] ${
                      sub.status === "active"
                        ? "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10"
                        : "border-[#ff3366]/30 text-[#ff3366] bg-[#ff3366]/10"
                    }`}
                  >
                    {sub.status}
                  </Badge>
                </td>
                <td className="px-4 py-2.5 text-xs" style={{ color: "var(--u2-text-muted)" }}>
                  {formatDate(sub.periodStart)} – {formatDate(sub.periodEnd)}
                </td>
                <td className="px-4 py-2.5 text-xs" style={{ color: "var(--u2-text-muted)" }}>
                  {formatDate(sub.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between mt-4">
        <p className="text-xs" style={{ color: "var(--u2-text-muted)" }}>Page {page}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1 || loading}>
            Previous
          </Button>
          <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={!hasMore || loading}>
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
