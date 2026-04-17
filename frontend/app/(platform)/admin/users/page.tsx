"use client";

import { useState, useEffect, useCallback } from "react";
import { fetcher, postApi } from "@/lib/fetcher";
import { useI18n } from "@/lib/i18n/context";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import type { AdminUser } from "@/types/admin";

type PlanFilter = "all" | "free" | "starter" | "pro" | "premium";
type StatusFilter = "all" | "active" | "banned" | "unverified";

/* ------------------------------------------------------------------ */
/*  User Detail Modal                                                   */
/* ------------------------------------------------------------------ */

function UserDetailModal({
  user,
  onClose,
  onBan,
  onGrantPremium,
  actionLoading,
}: {
  user: AdminUser;
  onClose: () => void;
  onBan: (user: AdminUser) => void;
  onGrantPremium: (user: AdminUser) => void;
  actionLoading: string | null;
}) {
  const planBadgeStyle: Record<string, string> = {
    premium: "border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/10",
    pro: "border-[#00f0ff]/30 text-[#00f0ff] bg-[#00f0ff]/10",
    starter: "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10",
    free: "border-[var(--u2-border-subtle)] text-[var(--u2-text-muted)]",
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative w-full max-w-md rounded-xl shadow-2xl"
        style={{ background: "var(--u2-surface-raised)", border: "1px solid var(--u2-border-subtle)" }}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-5" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#00f0ff] to-blue-500 flex items-center justify-center text-lg font-bold text-black flex-shrink-0">
              {((user.displayName || user.email)?.[0] || "?").toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-bold" style={{ color: "var(--u2-text-primary)" }}>
                {user.displayName || "Unnamed user"}
              </h2>
              <p className="text-xs" style={{ color: "var(--u2-text-muted)" }}>{user.email}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors hover:bg-[var(--u2-surface-overlay)]"
            style={{ color: "var(--u2-text-muted)" }}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Plan", value: <Badge variant="outline" className={`text-[10px] ${planBadgeStyle[user.planCode] || ""}`}>{user.planCode.toUpperCase()}</Badge> },
              {
                label: "Status",
                value: user.isBanned ? (
                  <Badge variant="outline" className="border-[#ff3366]/30 text-[#ff3366] bg-[#ff3366]/10 text-[10px]">Banned</Badge>
                ) : user.isEmailVerified ? (
                  <Badge variant="outline" className="border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10 text-[10px]">Active</Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px]">Unverified</Badge>
                ),
              },
              { label: "2FA", value: <span className={`text-xs font-medium ${user.twoFactorEnabled ? "text-[#00ff88]" : "text-[var(--u2-text-muted)]"}`}>{user.twoFactorEnabled ? "Enabled" : "Off"}</span> },
            ].map((s) => (
              <div key={s.label} className="rounded-lg p-3 text-center" style={{ background: "var(--u2-surface-overlay)", border: "1px solid var(--u2-border-subtle)" }}>
                <p className="text-[10px] mb-1.5 uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>{s.label}</p>
                <div>{s.value}</div>
              </div>
            ))}
          </div>

          {/* Info rows */}
          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-2" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
              <span style={{ color: "var(--u2-text-muted)" }}>User ID</span>
              <span className="font-mono text-xs" style={{ color: "var(--u2-text-secondary)" }}>{user.id.slice(0, 16)}…</span>
            </div>
            <div className="flex justify-between py-2" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
              <span style={{ color: "var(--u2-text-muted)" }}>Joined</span>
              <span style={{ color: "var(--u2-text-secondary)" }}>{new Date(user.createdAt).toLocaleString()}</span>
            </div>
            {user.roles && user.roles.length > 0 && (
              <div className="flex justify-between py-2" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
                <span style={{ color: "var(--u2-text-muted)" }}>Roles</span>
                <div className="flex gap-1">
                  {user.roles.map((r) => (
                    <Badge key={r} variant="outline" className="text-[10px] border-violet-400/30 text-violet-300">{r}</Badge>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            {user.planCode !== "premium" && (
              <button
                onClick={() => onGrantPremium(user)}
                disabled={actionLoading === `premium-${user.id}`}
                className="flex-1 py-2 rounded-lg text-xs font-semibold border border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/5 hover:bg-[#ffaa00]/10 transition-colors disabled:opacity-50"
              >
                {actionLoading === `premium-${user.id}` ? "Granting…" : "Grant Premium"}
              </button>
            )}
            <button
              onClick={() => onBan(user)}
              disabled={actionLoading === user.id}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-50 ${
                user.isBanned
                  ? "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/5 hover:bg-[#00ff88]/10"
                  : "border-[#ff3366]/30 text-[#ff3366] bg-[#ff3366]/5 hover:bg-[#ff3366]/10"
              }`}
            >
              {actionLoading === user.id ? "…" : user.isBanned ? "Unban User" : "Ban User"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Page                                                           */
/* ------------------------------------------------------------------ */

export default function AdminUsersPage() {
  const { t } = useI18n();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [planFilter, setPlanFilter] = useState<PlanFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), size: "25" });
    if (search) params.set("search", search);
    if (planFilter !== "all") params.set("plan", planFilter);
    if (statusFilter === "banned") params.set("banned", "true");
    if (statusFilter === "unverified") params.set("unverified", "true");

    try {
      const data = await fetcher<{ users: AdminUser[]; total: number; totalPages: number }>(`/api/admin/users?${params}`);
      setUsers(data.users);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (err) {
      console.error("[UsersAdmin] users fetch failed:", err);
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, planFilter, statusFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(id);
  }, [toast]);

  const handleSearch = () => { setSearch(searchInput); setPage(1); };

  const handleBan = async (user: AdminUser) => {
    if (!confirm(user.isBanned ? t("admin_confirm_unban") : t("admin_confirm_ban"))) return;
    setActionLoading(user.id);
    try {
      await postApi(`/api/admin/users/${user.id}/ban`, { ban: !user.isBanned, reason: user.isBanned ? null : "Admin action" });
      setToast({ msg: user.isBanned ? "User unbanned." : "User banned.", ok: true });
      fetchUsers();
      setSelectedUser(null);
    } catch (err) {
      console.error("[UsersAdmin] ban action failed:", err);
      setToast({ msg: "Action failed.", ok: false });
    } finally {
      setActionLoading(null);
    }
  };

  const handleGrantPremium = async (user: AdminUser) => {
    setActionLoading(`premium-${user.id}`);
    try {
      await postApi("/api/admin/grant-premium", { email: user.email });
      setToast({ msg: `Premium granted to ${user.email}`, ok: true });
      fetchUsers();
      setSelectedUser(null);
    } catch (err) {
      console.error("[UsersAdmin] grant premium failed:", err);
      setToast({ msg: "Failed to grant premium.", ok: false });
    } finally {
      setActionLoading(null);
    }
  };

  const planBadgeClass = (plan: string) => {
    if (plan === "premium") return "border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/10";
    if (plan === "pro") return "border-[#00f0ff]/30 text-[#00f0ff] bg-[#00f0ff]/10";
    if (plan === "starter") return "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10";
    return "";
  };

  const PLAN_FILTERS: { value: PlanFilter; label: string }[] = [
    { value: "all", label: "All Plans" },
    { value: "free", label: "Free" },
    { value: "pro", label: "Pro" },
    { value: "premium", label: "Premium" },
  ];

  const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
    { value: "all", label: "All Status" },
    { value: "active", label: "Active" },
    { value: "banned", label: "Banned" },
    { value: "unverified", label: "Unverified" },
  ];

  return (
    <div className="p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold font-display mb-1" style={{ color: "var(--u2-text-primary)" }}>
          {t("admin_users_title")}
        </h1>
        <p className="text-sm" style={{ color: "var(--u2-text-muted)" }}>
          {total.toLocaleString()} total users — click any row for details
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        {/* Search */}
        <div className="flex gap-2 flex-1 min-w-0">
          <Input
            placeholder={t("admin_user_search_placeholder")}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            className="flex-1"
          />
          <Button variant="default" size="default" onClick={handleSearch}>Search</Button>
        </div>
        {/* Plan filter */}
        <div className="flex gap-1.5 flex-wrap">
          {PLAN_FILTERS.map((f) => (
            <FilterChip
              key={f.value}
              active={planFilter === f.value}
              onClick={() => { setPlanFilter(f.value); setPage(1); }}
            >
              {f.label}
            </FilterChip>
          ))}
        </div>
        {/* Status filter */}
        <div className="flex gap-1.5 flex-wrap">
          {STATUS_FILTERS.map((f) => (
            <FilterChip
              key={f.value}
              active={statusFilter === f.value}
              onClick={() => { setStatusFilter(f.value); setPage(1); }}
            >
              {f.label}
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
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider hidden md:table-cell" style={{ color: "var(--u2-text-muted)" }}>Joined</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Status</th>
              <th className="px-4 py-3 w-8" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i} style={i > 0 ? { borderTop: "1px solid var(--u2-border-subtle)" } : undefined}>
                  <td className="px-4 py-3">
                    <div className="animate-pulse flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full" style={{ background: "var(--u2-surface-overlay)" }} />
                      <div className="space-y-1.5">
                        <div className="h-3 w-32 rounded" style={{ background: "var(--u2-surface-overlay)" }} />
                        <div className="h-2.5 w-20 rounded" style={{ background: "var(--u2-surface-overlay)" }} />
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3"><div className="animate-pulse h-5 w-12 rounded" style={{ background: "var(--u2-surface-overlay)" }} /></td>
                  <td className="px-4 py-3 hidden md:table-cell"><div className="animate-pulse h-3 w-20 rounded" style={{ background: "var(--u2-surface-overlay)" }} /></td>
                  <td className="px-4 py-3"><div className="animate-pulse h-5 w-14 rounded" style={{ background: "var(--u2-surface-overlay)" }} /></td>
                  <td className="px-4 py-3" />
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-sm" style={{ color: "var(--u2-text-muted)" }}>
                  <div className="flex flex-col items-center gap-2">
                    <svg className="w-8 h-8 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
                    </svg>
                    No users found matching your filters.
                  </div>
                </td>
              </tr>
            ) : (
              users.map((user, i) => (
                <tr
                  key={user.id}
                  style={i > 0 ? { borderTop: "1px solid var(--u2-border-subtle)" } : undefined}
                  className={`cursor-pointer transition-colors hover:bg-[var(--u2-surface-overlay)] ${user.isBanned ? "opacity-60" : ""}`}
                  onClick={() => setSelectedUser(user)}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#00f0ff]/20 to-blue-500/20 border border-[#00f0ff]/20 flex items-center justify-center text-[11px] font-bold flex-shrink-0" style={{ color: "#00f0ff" }}>
                        {((user.displayName || user.email)?.[0] || "?").toUpperCase()}
                      </div>
                      <div>
                        <div className="font-medium text-sm" style={{ color: "var(--u2-text-primary)" }}>
                          {user.displayName || <span style={{ color: "var(--u2-text-muted)" }}>—</span>}
                        </div>
                        <div className="text-xs" style={{ color: "var(--u2-text-muted)" }}>{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className={`text-[10px] ${planBadgeClass(user.planCode)}`}>
                      {user.planCode.toUpperCase()}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs hidden md:table-cell" style={{ color: "var(--u2-text-muted)" }}>
                    {new Date(user.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    {user.isBanned ? (
                      <Badge variant="outline" className="border-[#ff3366]/30 text-[#ff3366] bg-[#ff3366]/10 text-[10px]">Banned</Badge>
                    ) : user.isEmailVerified ? (
                      <Badge variant="outline" className="border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10 text-[10px]">Active</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px]">Unverified</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} style={{ color: "var(--u2-text-muted)" }}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-xs" style={{ color: "var(--u2-text-muted)" }}>
            Page {page} of {totalPages} ({total.toLocaleString()} total)
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
              Previous
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
              Next
            </Button>
          </div>
        </div>
      )}

      {/* User Detail Modal */}
      {selectedUser && (
        <UserDetailModal
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
          onBan={handleBan}
          onGrantPremium={handleGrantPremium}
          actionLoading={actionLoading}
        />
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-xl border px-5 py-3 text-sm shadow-2xl ${
            toast.ok
              ? "border-[#00ff88]/20 bg-[#00ff88]/10 text-[#00ff88]"
              : "border-[#ff3366]/20 bg-[#ff3366]/10 text-[#ff3366]"
          }`}
        >
          {toast.ok ? (
            <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
          )}
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
        active
          ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
          : "border-[var(--u2-border-subtle)] text-[var(--u2-text-muted)] hover:text-[var(--u2-text-primary)] hover:border-[var(--u2-border-default)]"
      }`}
      style={!active ? { background: "var(--u2-surface-overlay)" } : undefined}
    >
      {children}
    </button>
  );
}
