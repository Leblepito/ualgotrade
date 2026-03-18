"use client";

import { useState, useEffect, useCallback } from "react";
import { apiBaseUrl } from "@/lib/publicEnv";
import { useI18n } from "@/lib/i18n/context";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import type { AdminUser } from "@/types/admin";

const API_BASE = apiBaseUrl();

type PlanFilter = "all" | "free" | "pro" | "premium";

export default function AdminUsersPage() {
  const { t } = useI18n();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [planFilter, setPlanFilter] = useState<PlanFilter>("all");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), size: "25" });
    if (search) params.set("search", search);
    if (planFilter !== "all") params.set("plan", planFilter);

    try {
      const res = await fetch(`${API_BASE}/api/admin/users?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error(`${res.status}`);
      const data = await res.json();
      setUsers(data.users);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, planFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(id);
  }, [toast]);

  const handleSearch = () => {
    setSearch(searchInput);
    setPage(1);
  };

  const handleBan = async (user: AdminUser) => {
    if (!confirm(user.isBanned ? t("admin_confirm_unban") : t("admin_confirm_ban"))) return;
    setActionLoading(user.id);
    try {
      const res = await fetch(`${API_BASE}/api/admin/users/${user.id}/ban`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ban: !user.isBanned, reason: user.isBanned ? null : "Admin action" }),
      });
      if (!res.ok) throw new Error();
      setToast({ msg: user.isBanned ? "User unbanned." : "User banned.", ok: true });
      fetchUsers();
    } catch {
      setToast({ msg: "Action failed.", ok: false });
    } finally {
      setActionLoading(null);
    }
  };

  const handleGrantPremium = async (user: AdminUser) => {
    setActionLoading(`premium-${user.id}`);
    try {
      const res = await fetch(`${API_BASE}/api/admin/grant-premium`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: user.email }),
      });
      if (!res.ok) throw new Error();
      setToast({ msg: `Premium granted to ${user.email}`, ok: true });
      fetchUsers();
    } catch {
      setToast({ msg: "Failed to grant premium.", ok: false });
    } finally {
      setActionLoading(null);
    }
  };

  const planBadgeClass = (plan: string) => {
    if (plan === "premium") return "border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/10";
    if (plan === "pro") return "border-[#00f0ff]/30 text-[#00f0ff] bg-[#00f0ff]/10";
    return "";
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold font-display" style={{ color: "var(--u2-text-primary)" }}>
          {t("admin_users_title")}
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--u2-text-muted)" }}>
          {total.toLocaleString()} users total
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="flex gap-2 flex-1 min-w-64">
          <Input
            placeholder={t("admin_user_search_placeholder")}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            className="flex-1"
          />
          <Button variant="default" size="default" onClick={handleSearch}>Search</Button>
        </div>
        <div className="flex gap-2">
          {(["all", "free", "pro", "premium"] as PlanFilter[]).map((p) => (
            <button
              key={p}
              onClick={() => { setPlanFilter(p); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                planFilter === p
                  ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                  : "border-[var(--u2-border-subtle)] text-[var(--u2-text-muted)] hover:text-[var(--u2-text-primary)]"
              }`}
              style={planFilter !== p ? { background: "var(--u2-surface-overlay)" } : undefined}
            >
              {p === "all" ? "All Plans" : p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>User</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Plan</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Joined</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Status</th>
              <th className="px-4 py-3" />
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
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm" style={{ color: "var(--u2-text-muted)" }}>
                  No users found.
                </td>
              </tr>
            ) : users.map((user, i) => (
              <tr
                key={user.id}
                style={i > 0 ? { borderTop: "1px solid var(--u2-border-subtle)" } : undefined}
                className={user.isBanned ? "opacity-60" : ""}
              >
                <td className="px-4 py-3">
                  <div className="font-medium" style={{ color: "var(--u2-text-primary)" }}>{user.email}</div>
                  {user.displayName && (
                    <div className="text-xs mt-0.5" style={{ color: "var(--u2-text-muted)" }}>{user.displayName}</div>
                  )}
                </td>
                <td className="px-4 py-3">
                  <Badge variant="outline" className={`text-[10px] ${planBadgeClass(user.planCode)}`}>
                    {user.planCode.toUpperCase()}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-xs" style={{ color: "var(--u2-text-muted)" }}>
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
                  <div className="flex items-center gap-2 justify-end">
                    {user.planCode !== "premium" && (
                      <button
                        onClick={() => handleGrantPremium(user)}
                        disabled={actionLoading === `premium-${user.id}`}
                        className="text-[10px] px-2 py-1 rounded border border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/5 hover:bg-[#ffaa00]/10 transition-colors disabled:opacity-50"
                      >
                        {t("admin_user_grant_premium")}
                      </button>
                    )}
                    <button
                      onClick={() => handleBan(user)}
                      disabled={actionLoading === user.id}
                      className={`text-[10px] px-2 py-1 rounded border transition-colors disabled:opacity-50 ${
                        user.isBanned
                          ? "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/5 hover:bg-[#00ff88]/10"
                          : "border-[#ff3366]/30 text-[#ff3366] bg-[#ff3366]/5 hover:bg-[#ff3366]/10"
                      }`}
                    >
                      {user.isBanned ? t("admin_user_unban") : t("admin_user_ban")}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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

      {/* Toast */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 rounded-lg border px-5 py-3 text-sm shadow-xl ${
          toast.ok
            ? "border-[#00ff88]/20 bg-[#00ff88]/10 text-[#00ff88]"
            : "border-[#ff3366]/20 bg-[#ff3366]/10 text-[#ff3366]"
        }`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
