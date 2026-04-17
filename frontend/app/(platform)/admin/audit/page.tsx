"use client";

import { useState, useEffect, useCallback } from "react";
import { fetcher } from "@/lib/fetcher";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/Button";
import type { AuditLogEntry } from "@/types/admin";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ */
/*  Severity / color config                                             */
/* ------------------------------------------------------------------ */

interface ActionMeta {
  color: string;
  bg: string;
  severity: "info" | "warn" | "danger" | "success";
}

const ACTION_META: Record<string, ActionMeta> = {
  login: { color: "var(--u2-trade-bullish)", bg: "rgba(0,255,136,0.08)", severity: "success" },
  logout: { color: "var(--u2-text-secondary)", bg: "rgba(148,163,184,0.08)", severity: "info" },
  signup: { color: "var(--u2-hero-accent)", bg: "rgba(0,240,255,0.08)", severity: "info" },
  password_reset: { color: "var(--u2-trade-neutral)", bg: "rgba(255,170,0,0.08)", severity: "warn" },
  ban: { color: "var(--u2-trade-bearish)", bg: "rgba(255,51,102,0.1)", severity: "danger" },
  unban: { color: "var(--u2-trade-bullish)", bg: "rgba(0,255,136,0.08)", severity: "success" },
  grant_premium: { color: "var(--u2-trade-neutral)", bg: "rgba(255,170,0,0.08)", severity: "warn" },
  "2fa_setup": { color: "#a855f7", bg: "rgba(168,85,247,0.08)", severity: "info" },
  "2fa_disabled": { color: "var(--u2-trade-bearish)", bg: "rgba(255,51,102,0.08)", severity: "warn" },
  kill_switch_activate: { color: "var(--u2-trade-bearish)", bg: "rgba(255,51,102,0.1)", severity: "danger" },
  kill_switch_deactivate: { color: "var(--u2-trade-bullish)", bg: "rgba(0,255,136,0.08)", severity: "success" },
};

const defaultMeta: ActionMeta = { color: "var(--u2-text-muted)", bg: "rgba(148,163,184,0.06)", severity: "info" };

const SEVERITY_ICONS: Record<string, React.ReactNode> = {
  danger: (
    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
    </svg>
  ),
  warn: (
    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
    </svg>
  ),
  success: (
    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  info: (
    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
    </svg>
  ),
};

/* ------------------------------------------------------------------ */
/*  Export helper                                                       */
/* ------------------------------------------------------------------ */

function exportCSV(entries: AuditLogEntry[]) {
  const headers = ["Time", "Action", "User ID", "Resource", "IP"];
  const rows = entries.map((e) => [
    new Date(e.createdAt).toISOString(),
    e.action,
    e.userId || "",
    e.resourceType ? `${e.resourceType}${e.resourceId ? `:${e.resourceId}` : ""}` : "",
    e.ipAddress || "",
  ]);
  const csv = [headers, ...rows].map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ */
/*  Main Page                                                           */
/* ------------------------------------------------------------------ */

const COMMON_ACTIONS = ["login", "logout", "signup", "password_reset", "ban", "grant_premium", "kill_switch_activate"];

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
      const data = await fetcher<AuditLogEntry[]>(`/api/admin/audit-log?${params}`);
      setEntries(data);
      setHasMore(data.length === 50);
    } catch (err) {
      console.error("[AuditLog] fetch failed:", err);
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter]);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  const dangerCount = entries.filter((e) => ACTION_META[e.action]?.severity === "danger").length;

  return (
    <div className="p-6 lg:p-8">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold font-display mb-1 text-[var(--u2-text-primary)]">
            {t("admin_audit_title")}
          </h1>
          <p className="text-sm text-[var(--u2-text-muted)]">
            All platform events — most recent first
          </p>
        </div>
        <button
          onClick={() => exportCSV(entries)}
          disabled={entries.length === 0}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--u2-border-subtle)] text-[var(--u2-text-muted)] transition-all disabled:opacity-40 hover:bg-[var(--u2-surface-overlay)]"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
          </svg>
          Export CSV
        </button>
      </div>

      {/* Severity summary */}
      {!loading && entries.length > 0 && dangerCount > 0 && (
        <div className="rounded-xl border border-[var(--u2-trade-bearish)]/20 bg-[var(--u2-trade-bearish)]/5 px-4 py-3 mb-5 flex items-center gap-3">
          <svg className="w-4 h-4 text-[var(--u2-trade-bearish)] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <p className="text-sm text-[var(--u2-trade-bearish)]">
            <span className="font-bold">{dangerCount} high-severity</span> event{dangerCount > 1 ? "s" : ""} on this page
          </p>
        </div>
      )}

      {/* Action filter chips */}
      <div className="flex flex-wrap gap-1.5 mb-5">
        <FilterChip active={!actionFilter} onClick={() => { setActionFilter(""); setPage(1); }}>
          All Events
        </FilterChip>
        {COMMON_ACTIONS.map((a) => {
          const meta = ACTION_META[a] || defaultMeta;
          return (
            <FilterChip
              key={a}
              active={actionFilter === a}
              onClick={() => { setActionFilter(a); setPage(1); }}
              accent={actionFilter === a ? meta.color : undefined}
            >
              {a.replace(/_/g, " ")}
            </FilterChip>
          );
        })}
      </div>

      {/* Table */}
      <div
        className="rounded-xl overflow-hidden border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)]"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[600px]">
            <thead>
              <tr className="border-b border-[var(--u2-border-subtle)] bg-[var(--u2-surface-overlay)]">
                <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider w-4 text-[var(--u2-text-muted)]"></th>
                <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider text-[var(--u2-text-muted)]">Time</th>
                <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider text-[var(--u2-text-muted)]">Action</th>
                <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider hidden md:table-cell text-[var(--u2-text-muted)]">User</th>
                <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider hidden lg:table-cell text-[var(--u2-text-muted)]">Resource</th>
                <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider hidden lg:table-cell text-[var(--u2-text-muted)]">IP</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <tr key={i} className={cn(i > 0 && "border-t border-[var(--u2-border-subtle)]")}>
                    {[4, 100, 80, 120, 100, 80].map((w, j) => (
                      <td key={j} className={cn("px-4 py-2.5", j >= 3 && "hidden md:table-cell", j >= 4 && "hidden lg:table-cell")}>
                        <div className="animate-pulse h-3 rounded bg-[var(--u2-surface-overlay)]" style={{ width: `${w}px` }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[var(--u2-text-muted)]">
                    No audit entries found.
                  </td>
                </tr>
              ) : entries.map((entry, i) => {
                const meta = ACTION_META[entry.action] || defaultMeta;
                return (
                  <tr
                    key={entry.id}
                    className={cn("hover:bg-[var(--u2-surface-overlay)] transition-colors", i > 0 && "border-t border-[var(--u2-border-subtle)]")}
                  >
                    <td className="pl-4 py-2.5 pr-0">
                      <span style={{ color: meta.color }}>{SEVERITY_ICONS[meta.severity]}</span>
                    </td>
                    <td className="px-4 py-2.5 text-xs font-mono whitespace-nowrap text-[var(--u2-text-muted)]">
                      {new Date(entry.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold font-mono"
                        style={{ color: meta.color, background: meta.bg }}
                      >
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-xs font-mono hidden md:table-cell text-[var(--u2-text-muted)]">
                      {entry.userId ? entry.userId.slice(0, 8) + "…" : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-xs hidden lg:table-cell text-[var(--u2-text-muted)]">
                      {entry.resourceType
                        ? `${entry.resourceType}${entry.resourceId ? `:${entry.resourceId.slice(0, 8)}` : ""}`
                        : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-mono hidden lg:table-cell text-[var(--u2-text-muted)]">
                      {entry.ipAddress || "—"}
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
        <p className="text-xs text-[var(--u2-text-muted)]">Page {page}</p>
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
  const c = accent || "var(--u2-hero-accent)";
  return (
    <button
      onClick={onClick}
      className="px-2.5 py-1 rounded-lg text-xs font-medium border transition-all"
      style={
        active
          ? { background: `color-mix(in srgb, ${c}, transparent 88%)`, borderColor: `color-mix(in srgb, ${c}, transparent 65%)`, color: c }
          : {
              background: "var(--u2-surface-overlay)",
              borderColor: "var(--u2-border-subtle)",
              color: "var(--u2-text-muted)",
            }
      }
    >
      {children}
    </button>
  );
}
