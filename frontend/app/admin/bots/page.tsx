"use client";

import { useState, useEffect, useCallback } from "react";
import { apiBaseUrl } from "@/lib/publicEnv";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

const API_BASE = apiBaseUrl();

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
      const res = await fetch(`${API_BASE}/api/admin/bots?page=${page}&size=50`, { credentials: "include" });
      if (!res.ok) throw new Error();
      const data: ActiveBotSub[] = await res.json();
      setBots(data);
      setHasMore(data.length === 50);
    } catch {
      setBots([]);
    } finally {
      setLoading(false);
    }
  }, [page]);

  const fetchKillSwitch = useCallback(async () => {
    setKsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/kill-switch`, { credentials: "include" });
      if (!res.ok) throw new Error();
      const data: KillSwitchState = await res.json();
      setKs(data);
    } catch {
      setKs(null);
    } finally {
      setKsLoading(false);
    }
  }, []);

  useEffect(() => { fetchBots(); }, [fetchBots]);
  useEffect(() => { fetchKillSwitch(); }, [fetchKillSwitch]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(id);
  }, [toast]);

  const handleToggleKillSwitch = async () => {
    if (!ks) return;
    const next = !ks.active;
    const reason = next ? prompt("Reason for activating kill switch (optional):") ?? undefined : undefined;
    if (next && reason === null) return; // user cancelled prompt

    setKsActing(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/kill-switch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ active: next, reason: reason || null, level: next ? "red" : "green" }),
      });
      if (!res.ok) throw new Error();
      setToast({ msg: next ? "Kill switch ACTIVATED — all trading halted." : "Kill switch deactivated.", ok: next ? false : true });
      fetchKillSwitch();
    } catch {
      setToast({ msg: "Failed to toggle kill switch.", ok: false });
    } finally {
      setKsActing(false);
    }
  };

  const ksLevel = ks?.level ?? "green";
  const ksActive = ks?.active ?? false;

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold font-display" style={{ color: "var(--u2-text-primary)" }}>
          {t("admin_bots_title")}
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--u2-text-muted)" }}>
          Active bot subscriptions and system-wide kill switch control
        </p>
      </div>

      {/* Kill Switch Control */}
      <div
        className={`rounded-lg p-5 mb-6 ${ksActive ? "border-[#ff3366]/40 bg-[#ff3366]/5" : "border-[#00ff88]/20 bg-[#00ff88]/5"}`}
        style={{ border: `1px solid ${ksActive ? "rgba(255,51,102,0.3)" : "rgba(0,255,136,0.2)"}` }}
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${ksActive ? "text-[#ff3366]" : "text-[#00ff88]"}`}
              >
                <span className={`h-2 w-2 rounded-full ${ksActive ? "bg-[#ff3366] animate-pulse" : "bg-[#00ff88]"}`} />
                Kill Switch — {ksActive ? `ACTIVE (${ksLevel.toUpperCase()})` : "INACTIVE"}
              </span>
            </div>
            {ksLoading ? (
              <p className="text-xs" style={{ color: "var(--u2-text-muted)" }}>Loading state…</p>
            ) : ks ? (
              <p className="text-xs" style={{ color: "var(--u2-text-muted)" }}>
                {ksActive
                  ? `Activated by ${ks.activatedBy ?? "unknown"}${ks.reason ? ` — "${ks.reason}"` : ""}${ks.activatedAt ? ` at ${new Date(ks.activatedAt).toLocaleString()}` : ""}`
                  : "All bots running normally."}
              </p>
            ) : (
              <p className="text-xs text-[#ff3366]">Unable to fetch kill switch state.</p>
            )}
          </div>
          <button
            onClick={handleToggleKillSwitch}
            disabled={ksActing || ksLoading}
            className={`px-4 py-2 rounded-lg text-sm font-bold border transition-colors disabled:opacity-50 ${
              ksActive
                ? "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10 hover:bg-[#00ff88]/20"
                : "border-[#ff3366]/30 text-[#ff3366] bg-[#ff3366]/10 hover:bg-[#ff3366]/20"
            }`}
          >
            {ksActing ? "…" : ksActive ? "Deactivate" : "Activate Kill Switch"}
          </button>
        </div>
      </div>

      {/* Active Bot Subscriptions */}
      <div
        className="rounded-lg overflow-hidden"
        style={{ border: "1px solid var(--u2-border-subtle)", background: "var(--u2-surface-raised)" }}
      >
        <div className="px-4 py-3" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
          <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>
            Active Bot Subscriptions
          </h2>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>User</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Bot</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Status</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Started</th>
              <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider" style={{ color: "var(--u2-text-muted)" }}>Expires</th>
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
            ) : bots.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm" style={{ color: "var(--u2-text-muted)" }}>
                  No active bot subscriptions.
                </td>
              </tr>
            ) : bots.map((bot, i) => (
              <tr
                key={`${bot.userId}-${bot.botName}`}
                style={i > 0 ? { borderTop: "1px solid var(--u2-border-subtle)" } : undefined}
              >
                <td className="px-4 py-2.5">
                  <div className="text-xs font-medium" style={{ color: "var(--u2-text-primary)" }}>{bot.email}</div>
                  <div className="text-[10px] font-mono mt-0.5" style={{ color: "var(--u2-text-muted)" }}>{bot.userId.slice(0, 8)}…</div>
                </td>
                <td className="px-4 py-2.5 text-xs font-medium" style={{ color: "var(--u2-text-primary)" }}>
                  {bot.botName}
                </td>
                <td className="px-4 py-2.5">
                  <Badge variant="outline" className="border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10 text-[10px]">
                    {bot.status}
                  </Badge>
                </td>
                <td className="px-4 py-2.5 text-xs" style={{ color: "var(--u2-text-muted)" }}>
                  {new Date(bot.startedAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-2.5 text-xs" style={{ color: "var(--u2-text-muted)" }}>
                  {bot.expiresAt ? new Date(bot.expiresAt).toLocaleDateString() : "—"}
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
