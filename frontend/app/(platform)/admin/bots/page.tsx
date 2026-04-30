"use client";

import { useState, useEffect, useCallback } from "react";
import { fetcher, postApi } from "@/lib/fetcher";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EfloudConfigPanel } from "./EfloudConfigPanel";

interface ActiveBotSub {
  userId: string;
  email: string;
  botName: string;
  status: string;
  startedAt: string;
  expiresAt: string | null;
}

interface KillSwitchState {
  active: boolean;
  level: string;
  reason: string | null;
  activatedBy: string | null;
  activatedAt: string | null;
}

/* ------------------------------------------------------------------ */
/*  Kill Switch Banner                                                  */
/* ------------------------------------------------------------------ */

function KillSwitchBanner({
  ks,
  loading,
  acting,
  onToggle,
}: {
  ks: KillSwitchState | null;
  loading: boolean;
  acting: boolean;
  onToggle: () => void;
}) {
  const isActive = ks?.active ?? false;

  return (
    <div
      className={`rounded-xl p-5 mb-6 transition-colors relative overflow-hidden`}
      style={{
        background: isActive ? "rgba(255,51,102,0.04)" : "rgba(0,255,136,0.03)",
        border: `1px solid ${isActive ? "rgba(255,51,102,0.3)" : "rgba(0,255,136,0.15)"}`,
      }}
    >
      {isActive && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(ellipse at top left, rgba(255,51,102,0.08), transparent 60%)" }}
        />
      )}
      <div className="flex items-center justify-between relative z-10">
        <div className="flex items-start gap-4">
          {/* Icon */}
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${isActive ? "bg-[#ff3366]/15" : "bg-[#00ff88]/10"}`}
          >
            {isActive ? (
              <svg className="w-5 h-5 text-[#ff3366]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M11.412 15.655L9.75 21.75l3.745-4.012M9.257 13.5H3.75l2.659-2.849m2.048-2.194L14.25 2.25 12 10.5h8.25l-4.707 5.043M6.75 15.75L4.875 17.625M14.25 9.75L16.5 7.5M3.75 3.75l16.5 16.5" />
              </svg>
            ) : (
              <svg className="w-5 h-5 text-[#00ff88]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
              </svg>
            )}
          </div>

          <div>
            <div className="flex items-center gap-2.5 mb-0.5">
              <span className={`text-sm font-bold ${isActive ? "text-[#ff3366]" : "text-[#00ff88]"}`}>
                Kill Switch — {isActive ? "ACTIVE" : "INACTIVE"}
              </span>
              {isActive && (
                <span className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#ff3366]/10 text-[#ff3366] border border-[#ff3366]/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#ff3366] animate-pulse" />
                  TRADING HALTED
                </span>
              )}
            </div>
            {loading ? (
              <p className="text-xs" style={{ color: "var(--u2-text-muted)" }}>Loading state…</p>
            ) : ks ? (
              <p className="text-xs" style={{ color: "var(--u2-text-muted)" }}>
                {isActive
                  ? `Activated by ${ks.activatedBy ?? "unknown"}${ks.reason ? ` — "${ks.reason}"` : ""}${ks.activatedAt ? ` · ${new Date(ks.activatedAt).toLocaleString()}` : ""}`
                  : "All bots operating normally. No restrictions active."}
              </p>
            ) : (
              <p className="text-xs text-[#ff3366]">Could not fetch kill switch state.</p>
            )}
          </div>
        </div>

        <button
          onClick={onToggle}
          disabled={acting || loading}
          className={`px-5 py-2.5 rounded-xl text-sm font-bold border transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-[0.98] ${
            isActive
              ? "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10 hover:bg-[#00ff88]/20"
              : "border-[#ff3366]/30 text-[#ff3366] bg-[#ff3366]/10 hover:bg-[#ff3366]/20"
          }`}
        >
          {acting ? (
            <div className="flex items-center gap-2">
              <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              Processing…
            </div>
          ) : isActive ? (
            "Deactivate Kill Switch"
          ) : (
            "Activate Kill Switch"
          )}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Page                                                           */
/* ------------------------------------------------------------------ */

export default function AdminBotsPage() {
  const { t } = useI18n();
  const [bots, setBots] = useState<ActiveBotSub[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);

  const [ks, setKs] = useState<KillSwitchState | null>(null);
  const [ksLoading, setKsLoading] = useState(true);
  const [ksActing, setKsActing] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const fetchBots = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetcher<ActiveBotSub[]>(`/api/admin/bots?page=${page}&size=50`);
      setBots(data);
      setHasMore(data.length === 50);
    } catch (err) {
      console.error("[BotsAdmin] bots fetch failed:", err);
      setBots([]);
    } finally {
      setLoading(false);
    }
  }, [page]);

  const fetchKillSwitch = useCallback(async () => {
    setKsLoading(true);
    try {
      setKs(await fetcher<KillSwitchState>("/api/admin/kill-switch"));
    } catch (err) {
      console.error("[BotsAdmin] kill-switch fetch failed:", err);
      setKs(null);
    } finally {
      setKsLoading(false);
    }
  }, []);

  useEffect(() => { fetchBots(); }, [fetchBots]);
  useEffect(() => { fetchKillSwitch(); }, [fetchKillSwitch]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  const handleToggleKillSwitch = async () => {
    if (!ks) return;
    const next = !ks.active;
    let reason: string | null = null;
    if (next) {
      const input = prompt("Reason for activating kill switch (optional):");
      if (input === null) return; // user cancelled
      reason = input || null;
    }
    setKsActing(true);
    try {
      await postApi("/api/admin/kill-switch", { active: next, reason, level: next ? "red" : "green" });
      setToast({
        msg: next ? "Kill switch ACTIVATED — all trading halted." : "Kill switch deactivated.",
        ok: !next,
      });
      fetchKillSwitch();
    } catch (err) {
      console.error("[BotsAdmin] kill-switch toggle failed:", err);
      setToast({ msg: "Failed to toggle kill switch.", ok: false });
    } finally {
      setKsActing(false);
    }
  };

  // Status color for bots
  const statusBadge = (status: string) => {
    if (status === "active" || status === "running")
      return "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10";
    if (status === "stopped" || status === "paused")
      return "border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/10";
    return "border-[#ff3366]/30 text-[#ff3366] bg-[#ff3366]/10";
  };

  const activeBots = bots.filter((b) => b.status === "active" || b.status === "running").length;

  return (
    <div className="p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold font-display mb-1" style={{ color: "var(--u2-text-primary)" }}>
          {t("admin_bots_title")}
        </h1>
        <p className="text-sm" style={{ color: "var(--u2-text-muted)" }}>
          Active bot subscriptions and system-wide kill switch control
        </p>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: "Total Bots", value: loading ? "—" : bots.length, color: "#00f0ff" },
          { label: "Running", value: loading ? "—" : activeBots, color: "#00ff88" },
          { label: "Kill Switch", value: ksLoading ? "—" : ks?.active ? "ACTIVE" : "Off", color: ks?.active ? "#ff3366" : "#00ff88" },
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

      {/* Kill Switch Banner */}
      <KillSwitchBanner
        ks={ks}
        loading={ksLoading}
        acting={ksActing}
        onToggle={handleToggleKillSwitch}
      />

      {/* Strategy + risk config panel (Faz 4 of efloud integration) */}
      <EfloudConfigPanel />

      {/* Bot Table */}
      <div
        className="rounded-xl overflow-hidden"
        style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}
      >
        <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-overlay)" }}>
          <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>
            Active Bot Subscriptions
          </h2>
          <button
            onClick={fetchBots}
            disabled={loading}
            className="text-[10px] flex items-center gap-1.5 transition-opacity hover:opacity-80 disabled:opacity-50"
            style={{ color: "var(--u2-text-muted)" }}
          >
            <svg className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[600px]">
          <thead>
            <tr style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>User</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Bot</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Status</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider hidden md:table-cell" style={{ color: "var(--u2-text-muted)" }}>Started</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider hidden md:table-cell" style={{ color: "var(--u2-text-muted)" }}>Expires</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} style={i > 0 ? { borderTop: "1px solid var(--u2-border-subtle)" } : undefined}>
                  {[1, 2, 3, 4, 5].map((j) => (
                    <td key={j} className={`px-4 py-3 ${j >= 4 ? "hidden md:table-cell" : ""}`}>
                      <div className="animate-pulse h-3 rounded" style={{ background: "var(--u2-surface-overlay)", width: j === 1 ? "120px" : "80px" }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : bots.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm" style={{ color: "var(--u2-text-muted)" }}>
                  <div className="flex flex-col items-center gap-2">
                    <svg className="w-8 h-8 opacity-25" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8.25 3v1.5M4.5 8.25H3m18 0h-1.5M4.5 12H3m18 0h-1.5m-15 3.75H3m18 0h-1.5M8.25 19.5V21M12 3v1.5m0 15V21m3.75-18v1.5m0 15V21m-9-1.5h10.5a2.25 2.25 0 002.25-2.25V6.75a2.25 2.25 0 00-2.25-2.25H6.75A2.25 2.25 0 004.5 6.75v10.5a2.25 2.25 0 002.25 2.25zm.75-12h9v9h-9v-9z" />
                    </svg>
                    No active bot subscriptions.
                  </div>
                </td>
              </tr>
            ) : bots.map((bot, i) => (
              <tr
                key={`${bot.userId}-${bot.botName}`}
                className="hover:bg-[var(--u2-surface-overlay)] transition-colors"
                style={i > 0 ? { borderTop: "1px solid var(--u2-border-subtle)" } : undefined}
              >
                <td className="px-4 py-3">
                  <div className="font-medium text-xs" style={{ color: "var(--u2-text-primary)" }}>{bot.email}</div>
                  <div className="text-[10px] font-mono mt-0.5" style={{ color: "var(--u2-text-muted)" }}>{bot.userId.slice(0, 8)}…</div>
                </td>
                <td className="px-4 py-3">
                  <span className="text-xs font-semibold" style={{ color: "var(--u2-text-primary)" }}>{bot.botName}</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{
                        background: bot.status === "active" || bot.status === "running" ? "#00ff88" : "#ffaa00",
                        boxShadow: bot.status === "active" || bot.status === "running" ? "0 0 6px #00ff88" : "none",
                      }}
                    />
                    <Badge variant="outline" className={`text-[10px] ${statusBadge(bot.status)}`}>
                      {bot.status}
                    </Badge>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs hidden md:table-cell" style={{ color: "var(--u2-text-muted)" }}>
                  {new Date(bot.startedAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-3 text-xs hidden md:table-cell" style={{ color: "var(--u2-text-muted)" }}>
                  {bot.expiresAt ? new Date(bot.expiresAt).toLocaleDateString() : <span className="text-[#00ff88]">Never</span>}
                </td>
              </tr>
            ))}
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

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-xl border px-5 py-3 text-sm shadow-2xl ${
            toast.ok
              ? "border-[#00ff88]/20 bg-[#00ff88]/10 text-[#00ff88]"
              : "border-[#ff3366]/20 bg-[#ff3366]/10 text-[#ff3366]"
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
