"use client";

import { useState, useEffect, useCallback } from "react";
import { fetcher } from "@/lib/fetcher";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import type { AdminSubscription } from "@/types/admin";

const PROVIDER_META: Record<string, { color: string; label: string; bg: string }> = {
  stripe: { color: "#635bff", label: "Stripe", bg: "rgba(99,91,255,0.1)" },
  paytr: { color: "#00f0ff", label: "PayTR", bg: "rgba(0,240,255,0.1)" },
  iyzico: { color: "#00ff88", label: "Iyzico", bg: "rgba(0,255,136,0.1)" },
  crypto: { color: "#ffaa00", label: "Crypto", bg: "rgba(255,170,0,0.1)" },
  manual: { color: "#94a3b8", label: "Manual", bg: "rgba(148,163,184,0.1)" },
};

const PLAN_BADGE: Record<string, string> = {
  premium: "border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/10",
  pro: "border-[#00f0ff]/30 text-[#00f0ff] bg-[#00f0ff]/10",
  starter: "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10",
  free: "",
};

export default function AdminPaymentsPage() {
  const { t } = useI18n();
  const [subs, setSubs] = useState<AdminSubscription[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [planFilter, setPlanFilter] = useState("");
  const [providerFilter, setProviderFilter] = useState("");

  const fetchSubs = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), size: "50" });
    if (planFilter) params.set("plan", planFilter);
    if (providerFilter) params.set("provider", providerFilter);

    try {
      const data = await fetcher<{ subscriptions: AdminSubscription[] }>(`/api/admin/subscriptions?${params}`);
      const list = data.subscriptions ?? [];
      setSubs(list);
      setHasMore(list.length === 50);
    } catch (err) {
      console.error("[PaymentsAdmin] fetch failed:", err);
      setSubs([]);
    } finally {
      setLoading(false);
    }
  }, [page, planFilter, providerFilter]);

  useEffect(() => { fetchSubs(); }, [fetchSubs]);

  const formatDate = (d: string | null) =>
    d ? new Date(d).toLocaleDateString() : "—";

  // Compute stats from current page
  const activeCount = subs.filter((s) => s.status === "active").length;
  const starterCount = subs.filter((s) => s.planCode === "starter").length;
  const proCount = subs.filter((s) => s.planCode === "pro").length;
  const premiumCount = subs.filter((s) => s.planCode === "premium").length;

  const PLAN_FILTERS = ["", "starter", "pro", "premium"];
  const PROVIDER_FILTERS = ["", "stripe", "paytr", "iyzico", "crypto", "manual"];

  return (
    <div className="p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold font-display mb-1" style={{ color: "var(--u2-text-primary)" }}>
          {t("admin_payments_title")}
        </h1>
        <p className="text-sm" style={{ color: "var(--u2-text-muted)" }}>
          Active subscriptions across all payment providers
        </p>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          { label: "Active Subs", value: loading ? "—" : subs.length.toLocaleString(), color: "#00ff88", icon: "✓" },
          { label: "Active This Page", value: loading ? "—" : activeCount, color: "#00f0ff", icon: "●" },
          { label: "Pro Plan", value: loading ? "—" : proCount, color: "#00f0ff", icon: "↑" },
          { label: "Premium Plan", value: loading ? "—" : premiumCount, color: "#ffaa00", icon: "★" },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-xl p-4"
            style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
          >
            <p className="text-[10px] uppercase tracking-wider mb-1" style={{ color: "var(--u2-text-muted)" }}>{s.label}</p>
            <p className="text-2xl font-bold font-mono" style={{ color: s.color }}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Provider chips */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="flex flex-wrap gap-1.5">
          <span className="text-[10px] uppercase tracking-wider self-center mr-1" style={{ color: "var(--u2-text-muted)" }}>Plan:</span>
          {PLAN_FILTERS.map((p) => (
            <FilterChip
              key={p || "all"}
              active={planFilter === p}
              onClick={() => { setPlanFilter(p); setPage(1); }}
            >
              {p === "" ? "All" : p.charAt(0).toUpperCase() + p.slice(1)}
            </FilterChip>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="text-[10px] uppercase tracking-wider self-center mr-1" style={{ color: "var(--u2-text-muted)" }}>Provider:</span>
          {PROVIDER_FILTERS.map((p) => (
            <FilterChip
              key={p || "all"}
              active={providerFilter === p}
              onClick={() => { setProviderFilter(p); setPage(1); }}
              accent={p ? PROVIDER_META[p]?.color : undefined}
            >
              {p === "" ? "All" : PROVIDER_META[p]?.label || p}
            </FilterChip>
          ))}
        </div>
      </div>

      {/* Table */}
      <div
        className="rounded-xl overflow-hidden"
        style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}
      >
        <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[600px]">
          <thead>
            <tr style={{ borderBottom: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-overlay)" }}>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>User</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Plan</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Provider</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Status</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider hidden lg:table-cell" style={{ color: "var(--u2-text-muted)" }}>Period</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider hidden md:table-cell" style={{ color: "var(--u2-text-muted)" }}>Since</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i} style={i > 0 ? { borderTop: "1px solid var(--u2-border-subtle)" } : undefined}>
                  {[140, 80, 70, 60, 120, 70].map((w, j) => (
                    <td key={j} className={`px-4 py-3 ${j >= 4 ? "hidden lg:table-cell" : j === 5 ? "hidden md:table-cell" : ""}`}>
                      <div className="animate-pulse h-3 rounded" style={{ background: "var(--u2-surface-overlay)", width: `${w}px` }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : subs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm" style={{ color: "var(--u2-text-muted)" }}>
                  No subscriptions found.
                </td>
              </tr>
            ) : subs.map((sub, i) => {
              const providerMeta = PROVIDER_META[sub.provider?.toLowerCase()] || { color: "#94a3b8", label: sub.provider || "—", bg: "rgba(148,163,184,0.1)" };
              return (
                <tr
                  key={`${sub.userId}-${sub.createdAt}`}
                  className="hover:bg-[var(--u2-surface-overlay)] transition-colors"
                  style={i > 0 ? { borderTop: "1px solid var(--u2-border-subtle)" } : undefined}
                >
                  <td className="px-4 py-3">
                    <div className="font-medium text-xs" style={{ color: "var(--u2-text-primary)" }}>{sub.email}</div>
                    <div className="text-[10px] font-mono mt-0.5" style={{ color: "var(--u2-text-muted)" }}>{sub.userId.slice(0, 8)}…</div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className={`text-[10px] ${PLAN_BADGE[sub.planCode] || ""}`}>
                      {sub.planCode.toUpperCase()}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[10px] font-semibold"
                      style={{ color: providerMeta.color, background: providerMeta.bg }}
                    >
                      {providerMeta.label}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                        style={{ background: sub.status === "active" ? "#00ff88" : "#ff3366" }}
                      />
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
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs hidden lg:table-cell" style={{ color: "var(--u2-text-muted)" }}>
                    {formatDate(sub.periodStart)} – {formatDate(sub.periodEnd)}
                  </td>
                  <td className="px-4 py-3 text-xs hidden md:table-cell" style={{ color: "var(--u2-text-muted)" }}>
                    {formatDate(sub.createdAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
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

function FilterChip({
  active,
  onClick,
  children,
  accent,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  accent?: string;
}) {
  const activeColor = accent || "#00f0ff";
  return (
    <button
      onClick={onClick}
      className="px-2.5 py-1 rounded-lg text-xs font-medium border transition-all"
      style={
        active
          ? { background: `${activeColor}15`, borderColor: `${activeColor}40`, color: activeColor }
          : { background: "var(--u2-surface-overlay)", borderColor: "var(--u2-border-subtle)", color: "var(--u2-text-muted)" }
      }
    >
      {children}
    </button>
  );
}
