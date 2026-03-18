"use client";

import { useState, useEffect, useCallback } from "react";
import { apiBaseUrl } from "@/lib/publicEnv";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/Button";
import type { AuditLogEntry } from "@/types/admin";

const API_BASE = apiBaseUrl();

const ACTION_COLORS: Record<string, string> = {
  login: "text-[#00ff88]",
  logout: "text-[var(--u2-text-muted)]",
  signup: "text-[#00f0ff]",
  password_reset: "text-[#ffaa00]",
  ban: "text-[#ff3366]",
  grant_premium: "text-[#ffaa00]",
  "2fa_setup": "text-violet-400",
  "2fa_disabled": "text-[#ff3366]",
};

export default function AdminAuditPage() {
  const { t } = useI18n();
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [actionFilter, setActionFilter] = useState("");

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), size: "50" });
    if (actionFilter) params.set("action", actionFilter);

    try {
      const res = await fetch(`${API_BASE}/api/admin/audit-log?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error();
      const data: AuditLogEntry[] = await res.json();
      setEntries(data);
      setHasMore(data.length === 50);
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter]);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  const COMMON_ACTIONS = ["login", "logout", "signup", "password_reset", "ban", "grant_premium"];

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold font-display" style={{ color: "var(--u2-text-primary)" }}>
          {t("admin_audit_title")}
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--u2-text-muted)" }}>
          All platform events — most recent first
        </p>
      </div>

      {/* Action filter chips */}
      <div className="flex flex-wrap gap-2 mb-5">
        <button
          onClick={() => { setActionFilter(""); setPage(1); }}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
            !actionFilter
              ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
              : "border-[var(--u2-border-subtle)] text-[var(--u2-text-muted)] hover:text-[var(--u2-text-primary)]"
          }`}
          style={actionFilter ? { background: "var(--u2-surface-overlay)" } : undefined}
        >
          All
        </button>
        {COMMON_ACTIONS.map((a) => (
          <button
            key={a}
            onClick={() => { setActionFilter(a); setPage(1); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              actionFilter === a
                ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                : "border-[var(--u2-border-subtle)] text-[var(--u2-text-muted)] hover:text-[var(--u2-text-primary)]"
            }`}
            style={actionFilter !== a ? { background: "var(--u2-surface-overlay)" } : undefined}
          >
            {a.replace(/_/g, " ")}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Time</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Action</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>User ID</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Resource</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>IP</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm" style={{ color: "var(--u2-text-muted)" }}>
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-[#00f0ff] border-t-transparent rounded-full animate-spin" />
                    Loading...
                  </div>
                </td>
              </tr>
            ) : entries.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm" style={{ color: "var(--u2-text-muted)" }}>
                  No audit entries found.
                </td>
              </tr>
            ) : entries.map((entry, i) => (
              <tr
                key={entry.id}
                style={i > 0 ? { borderTop: "1px solid var(--u2-border-subtle)" } : undefined}
              >
                <td className="px-4 py-2.5 text-xs font-mono" style={{ color: "var(--u2-text-muted)" }}>
                  {new Date(entry.createdAt).toLocaleString()}
                </td>
                <td className={`px-4 py-2.5 text-xs font-mono font-medium ${ACTION_COLORS[entry.action] || "text-[var(--u2-text-primary)]"}`}>
                  {entry.action}
                </td>
                <td className="px-4 py-2.5 text-xs font-mono" style={{ color: "var(--u2-text-muted)" }}>
                  {entry.userId ? entry.userId.slice(0, 8) + "…" : "—"}
                </td>
                <td className="px-4 py-2.5 text-xs" style={{ color: "var(--u2-text-muted)" }}>
                  {entry.resourceType ? `${entry.resourceType}${entry.resourceId ? `:${entry.resourceId.slice(0, 8)}` : ""}` : "—"}
                </td>
                <td className="px-4 py-2.5 text-xs font-mono" style={{ color: "var(--u2-text-muted)" }}>
                  {entry.ipAddress || "—"}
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
