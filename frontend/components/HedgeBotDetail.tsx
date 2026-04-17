"use client";

import { useState, useEffect, useCallback } from "react";
import { fetcher, postApi } from "@/lib/fetcher";

/* ================================================================== */
/*  Types                                                               */
/* ================================================================== */

interface HedgeBotDetailProps {
  isAdmin: boolean;
  cooperativeMode?: boolean;
  onSelectBot?: (botId: string) => void;
}

interface HedgePosition {
  trade_id: string;
  symbol: string;
  direction: string;
  position_side: string;
  entry_price: number;
  quantity: number;
  stop_loss: number;
  take_profit: number;
  take_profit_2: number;
  tp2_order_id: number;
  _original_qty: number;
  status: string;
  sl_order_id: number;
  tp_order_id: number;
}

interface HedgeBotStatus {
  is_running: boolean;
  mode: string;
  portfolio_usdt: number;
  total_pnl: number;
  total_pnl_pct: number;
  win_rate: number;
  win_count: number;
  loss_count: number;
  active_hedges: HedgePosition[];
  config?: {
    max_positions: number;
    min_funding_rate: number;
    position_pct: number;
    sl_pct: number;
    tp_pct: number;
  };
}

/* ================================================================== */
/*  API helpers                                                         */
/* ================================================================== */

async function fetchHedgeStatus(): Promise<HedgeBotStatus | null> {
  try {
    return await fetcher<HedgeBotStatus>("/api/bot?action=status&botId=hedge");
  } catch {
    return null;
  }
}

async function startHedgeBot(): Promise<boolean> {
  try {
    await postApi("/api/bot?action=start&botId=hedge", {});
    return true;
  } catch {
    return false;
  }
}

async function stopHedgeBot(): Promise<boolean> {
  try {
    await postApi("/api/bot?action=stop&botId=hedge", {});
    return true;
  } catch {
    return false;
  }
}

/* ================================================================== */
/*  Stat Card                                                           */
/* ================================================================== */

function StatCard({
  label,
  value,
  accent = "cyan",
  delay = 0,
}: {
  label: string;
  value: string;
  accent?: "cyan" | "green" | "purple";
  delay?: number;
}) {
  const borderColorMap = {
    cyan: "border-t-[#00f0ff]",
    green: "border-t-[#00ff88]",
    purple: "border-t-[#a855f7]",
  };
  const textColorMap = {
    cyan: "text-[#00f0ff]",
    green: "text-[#00ff88]",
    purple: "text-[#a855f7]",
  };

  return (
    <div
      className={`bg-[#0d1117] border border-white/[0.06] border-t-2 ${borderColorMap[accent]} rounded-lg p-3`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <p className="text-[10px] uppercase tracking-wider text-slate-500 font-medium">
        {label}
      </p>
      <p className={`text-lg font-bold font-mono-nums mt-0.5 ${textColorMap[accent]}`}>
        {value}
      </p>
    </div>
  );
}

/* ================================================================== */
/*  Main Component                                                      */
/* ================================================================== */

export default function HedgeBotDetail({ isAdmin, cooperativeMode, onSelectBot }: HedgeBotDetailProps) {
  const [status, setStatus] = useState<HedgeBotStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);

  const refresh = useCallback(async () => {
    const data = await fetchHedgeStatus();
    if (data) {
      setStatus(data);
      setError(null);
    } else if (!status) {
      // Only set error if we never loaded successfully
      setError("Unable to reach hedge bot API");
    }
    setLoading(false);
  }, [status]);

  // Fetch on mount + every 30s
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    const iv = setInterval(refresh, 30_000);
    return () => clearInterval(iv);
  }, [refresh]);

  const handleToggle = async () => {
    if (!status || toggling) return;
    setToggling(true);
    const ok = status.is_running ? await stopHedgeBot() : await startHedgeBot();
    if (ok) await refresh();
    setToggling(false);
  };

  /* ---- Cooperative Mode redirect ---- */
  if (cooperativeMode) {
    return (
      <div className="text-center py-12">
        <p className="text-sm text-zinc-400 mb-2">
          Hedge Bot is running in Cooperative Mode alongside EW-SMC Trader.
        </p>
        <p className="text-[10px] text-zinc-600 mb-5">
          All metrics, positions, and controls are unified in the EW-SMC dashboard.
        </p>
        <button
          onClick={() => onSelectBot?.("ew-smc")}
          className="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-bold rounded-lg transition-colors"
        >
          View Unified Dashboard
        </button>
      </div>
    );
  }

  /* ---- Loading ---- */
  if (loading) {
    return (
      <div
        className="rounded-lg p-8 text-center"
        style={{
          background: "var(--u2-surface-raised)",
          border: "1px solid var(--u2-border-subtle)",
          backdropFilter: `blur(var(--u2-glass-blur))`,
        }}
      >
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-white/[0.04] rounded w-1/3 mx-auto" />
          <div className="h-8 bg-white/[0.04] rounded w-1/2 mx-auto" />
          <div className="h-4 bg-white/[0.04] rounded w-2/3 mx-auto" />
        </div>
        <p className="text-sm mt-4" style={{ color: "var(--u2-text-muted)" }}>
          Loading hedge bot status...
        </p>
      </div>
    );
  }

  /* ---- Error ---- */
  if (error && !status) {
    return (
      <div
        className="rounded-lg p-8 text-center"
        style={{
          background: "var(--u2-surface-raised)",
          border: "1px solid var(--u2-border-subtle)",
        }}
      >
        <p className="text-sm" style={{ color: "var(--u2-danger)" }}>
          {error}
        </p>
        <button
          onClick={() => {
            setLoading(true);
            refresh();
          }}
          className="mt-3 px-4 py-1.5 rounded text-xs font-medium transition-colors"
          style={{
            background: "var(--u2-primary-muted)",
            color: "var(--u2-primary-light)",
            border: "1px solid var(--u2-primary-border)",
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  const s = status!;
  const isRunning = s.is_running;
  const _pnlColor = s.total_pnl >= 0 ? "#00ff88" : "#ff3366";
  const config = s.config ?? {
    max_positions: 5,
    min_funding_rate: 0.01,
    position_pct: 10,
    sl_pct: 3,
    tp_pct: 2,
  };

  return (
    <div className="space-y-4">
      {/* ── Header ── */}
      <div
        className="rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        style={{
          background: "var(--u2-surface-raised)",
          border: "1px solid var(--u2-border-subtle)",
          backdropFilter: `blur(var(--u2-glass-blur))`,
        }}
      >
        <div>
          <h2
            className="text-lg font-bold font-display flex items-center gap-2"
            style={{ color: "var(--u2-text-primary)" }}
          >
            {"\uD83D\uDEE1\uFE0F"} Hedge Bot &mdash; Range Hedge
          </h2>
          <div className="flex items-center gap-3 mt-1 text-xs">
            <span className="flex items-center gap-1.5">
              <span
                className="inline-block w-2 h-2 rounded-full"
                style={{
                  background: isRunning ? "#00ff88" : "#ff3366",
                  boxShadow: isRunning
                    ? "0 0 6px rgba(0,255,136,0.5)"
                    : "0 0 6px rgba(255,51,102,0.5)",
                }}
              />
              <span style={{ color: "var(--u2-text-secondary)" }}>
                {isRunning ? "Running" : "Stopped"}
              </span>
            </span>
            <span style={{ color: "var(--u2-text-muted)" }}>|</span>
            <span style={{ color: "var(--u2-text-secondary)" }}>
              Mode:{" "}
              <span className="font-medium" style={{ color: "var(--u2-primary-light)" }}>
                {s.mode || "Paper"}
              </span>
            </span>
          </div>
        </div>

        {isAdmin && (
          <button
            onClick={handleToggle}
            disabled={toggling}
            className="px-4 py-2 rounded-md text-xs font-bold font-display uppercase tracking-wider transition-all disabled:opacity-50"
            style={{
              background: isRunning ? "var(--u2-danger-bg)" : "var(--u2-success-bg)",
              color: isRunning ? "var(--u2-danger)" : "var(--u2-success)",
              border: `1px solid ${isRunning ? "var(--u2-danger)" : "var(--u2-success)"}`,
            }}
          >
            {toggling ? "..." : isRunning ? "Stop Bot" : "Start Bot"}
          </button>
        )}
        {!isAdmin && (
          <div className="text-xs text-center" style={{ color: "var(--u2-text-muted)" }}>
            Bot kontrolü sadece admin tarafından yapılabilir
          </div>
        )}
      </div>

      {/* ── Stats Row ── */}
      <div className="grid grid-cols-3 gap-3">
        <StatCard
          label="Portfolio"
          value={`$${s.portfolio_usdt?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? "0.00"}`}
          accent="cyan"
          delay={0}
        />
        <StatCard
          label="Total PnL"
          value={`${(s.total_pnl ?? 0) >= 0 ? "+" : ""}$${s.total_pnl?.toFixed(2) ?? "0.00"}`}
          accent={(s.total_pnl ?? 0) >= 0 ? "green" : "cyan"}
          delay={50}
        />
        <StatCard
          label="Win Rate"
          value={`${(s.win_rate ?? 0).toFixed(0)}%`}
          accent="purple"
          delay={100}
        />
      </div>

      {/* ── Strategy Explainer ── */}
      <div
        className="rounded-lg p-5"
        style={{
          background: "var(--u2-surface-raised)",
          border: "1px solid var(--u2-border-subtle)",
          backdropFilter: `blur(var(--u2-glass-blur))`,
        }}
      >
        <h3
          className="text-sm font-bold font-display mb-1"
          style={{ color: "var(--u2-primary-light)" }}
        >
          Strategy: Range-Based Hedge (Long + Short)
        </h3>
        <p className="text-xs mb-3" style={{ color: "var(--u2-text-muted)" }}>
          Open simultaneous LONG and SHORT positions at key support/resistance levels using Binance Futures hedge mode.
        </p>
        <div className="space-y-1.5">
          {[
            "Detect support/resistance range for each symbol",
            "Price at support zone → open LONG position",
            "Price at resistance zone → open SHORT position",
            "Both positions can be open simultaneously (hedge mode)",
            "SL/TP placed independently for each direction",
          ].map((step, i) => (
            <div
              key={i}
              className="flex items-start gap-2 text-xs"
              style={{ color: "var(--u2-text-secondary)" }}
            >
              <span
                className="flex-shrink-0 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold mt-0.5"
                style={{
                  background: "var(--u2-primary-muted)",
                  color: "var(--u2-primary-light)",
                  border: "1px solid var(--u2-primary-border)",
                }}
              >
                {i + 1}
              </span>
              <span>{step}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Active Hedges Table ── */}
      <div
        className="rounded-lg overflow-hidden"
        style={{
          background: "var(--u2-surface-raised)",
          border: "1px solid var(--u2-border-subtle)",
        }}
      >
        <div className="px-4 py-3" style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
          <h3
            className="text-sm font-bold font-display"
            style={{ color: "var(--u2-text-primary)" }}
          >
            Active Hedges
          </h3>
        </div>

        {(s.active_hedges?.length ?? 0) === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-xs" style={{ color: "var(--u2-text-muted)" }}>
              No active hedge positions
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}>
                  {["Symbol", "Direction", "Qty", "Entry", "SL", "TP1 / TP2", "Orders", "Status"].map(
                    (h) => (
                      <th
                        key={h}
                        className="px-3 py-2 text-left text-[10px] uppercase tracking-wider font-medium"
                        style={{ color: "var(--u2-text-muted)" }}
                      >
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {s.active_hedges.map((h, i) => (
                  <tr
                    key={i}
                    className="hover:bg-[#00f0ff]/[0.02] transition-colors"
                    style={{ borderBottom: "1px solid var(--u2-border-subtle)" }}
                  >
                    <td className="px-3 py-2 font-bold font-mono-nums" style={{ color: "var(--u2-text-primary)" }}>
                      {h.symbol}
                    </td>
                    <td className="px-3 py-2 font-mono-nums" style={{ color: h.direction === "LONG" ? "#00ff88" : "#ff3366" }}>
                      {h.direction}
                    </td>
                    <td className="px-3 py-2 font-mono-nums" style={{ color: "var(--u2-text-secondary)" }}>
                      {h.quantity}
                    </td>
                    <td className="px-3 py-2 font-mono-nums" style={{ color: "var(--u2-text-secondary)" }}>
                      ${h.entry_price?.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 font-mono-nums" style={{ color: "#ff3366" }}>
                      ${h.stop_loss?.toFixed(4)}
                    </td>
                    <td className="px-3 py-2 font-mono-nums">
                      <span style={{ color: "#00ff88" }}>
                        TP1: ${h.take_profit?.toFixed(4)}{" "}
                        <span className="text-[10px]" style={{ color: "var(--u2-text-muted)" }}>(EQ)</span>
                      </span>
                      {h.take_profit_2 > 0 && (
                        <>
                          <br />
                          <span style={{ color: "#a855f7" }}>
                            TP2: ${h.take_profit_2?.toFixed(4)}{" "}
                            <span className="text-[10px]" style={{ color: "var(--u2-text-muted)" }}>(OTE)</span>
                          </span>
                        </>
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono-nums text-[10px]" style={{ color: "var(--u2-text-secondary)" }}>
                      {h.sl_order_id > 0 ? "\u2705 SL" : "\u26A0\uFE0F No SL"}
                      {" | "}
                      {h.tp_order_id > 0 ? "\u2705 TP1" : "\u26A0\uFE0F No TP1"}
                      {h.tp2_order_id > 0 && " \u2705 TP2"}
                    </td>
                    <td className="px-3 py-2 font-mono-nums" style={{ color: "var(--u2-text-secondary)" }}>
                      {h.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Config (Admin Only) ── */}
      {isAdmin && (
        <div
          className="rounded-lg p-4"
          style={{
            background: "var(--u2-surface-raised)",
            border: "1px solid var(--u2-border-subtle)",
            backdropFilter: `blur(var(--u2-glass-blur))`,
          }}
        >
          <h3
            className="text-sm font-bold font-display mb-3 flex items-center gap-2"
            style={{ color: "var(--u2-text-primary)" }}
          >
            <span
              className="text-[9px] px-1.5 py-0.5 rounded font-medium uppercase tracking-wider"
              style={{
                background: "var(--u2-accent-muted)",
                color: "var(--u2-accent)",
                border: "1px solid rgba(168,85,247,0.3)",
              }}
            >
              Admin
            </span>
            Configuration
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Max Positions", value: String(config.max_positions) },
              { label: "Position Size", value: `${config.position_pct || 10}%` },
              { label: "Stop Loss", value: `${config.sl_pct}%` },
              { label: "Take Profit", value: `${config.tp_pct}%` },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded p-2.5"
                style={{
                  background: "rgba(0,0,0,0.3)",
                  border: "1px solid var(--u2-border-subtle)",
                }}
              >
                <p
                  className="text-[10px] uppercase tracking-wider font-medium"
                  style={{ color: "var(--u2-text-muted)" }}
                >
                  {item.label}
                </p>
                <p
                  className="text-sm font-bold font-mono-nums mt-0.5"
                  style={{ color: "var(--u2-text-primary)" }}
                >
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
