"use client";

export interface BotCardProps {
  id: string;
  name: string;
  description: string;
  market: string;
  icon: string;
  status: "running" | "stopped" | "error" | "loading";
  totalPnl?: number;
  totalPnlPct?: number;
  winRate?: number;
  openPositions?: number;
  isSelected: boolean;
  isAdmin: boolean;
  /** True when this card represents the Hedge Bot acting as a cooperative enhancement */
  isCooperativeEnhancement?: boolean;
  /** True when EW-SMC cooperative mode is currently active */
  cooperativeActive?: boolean;
  /** When true the start/stop toggle is suppressed */
  toggleDisabled?: boolean;
  onSelect: () => void;
  onToggle?: () => void;
}

const statusConfig = {
  running: { label: "Running", dotClass: "bg-[#00ff88] animate-live-dot" },
  stopped: { label: "Stopped", dotClass: "bg-slate-500" },
  error: { label: "Error", dotClass: "bg-[#ff3366]" },
  loading: { label: "Loading", dotClass: "bg-[#00f0ff] animate-pulse" },
};

export function BotCard({
  id: _id,
  name,
  description,
  market,
  icon,
  status,
  totalPnl,
  totalPnlPct,
  winRate,
  openPositions,
  isSelected,
  isAdmin,
  isCooperativeEnhancement = false,
  cooperativeActive = false,
  toggleDisabled = false,
  onSelect,
  onToggle,
}: BotCardProps) {
  const cfg = statusConfig[status];
  const pnlPositive = (totalPnl ?? 0) >= 0;

  // Cooperative enhancement cards show a special status instead of the raw bot status
  const cooperativeStatusLabel = cooperativeActive ? "Active" : "Available";
  const cooperativeStatusDot = cooperativeActive
    ? "bg-[#00ff88] animate-live-dot"
    : "bg-amber-400";

  return (
    <button
      type="button"
      onClick={onSelect}
      className="w-full text-left rounded-xl p-5 transition-all duration-200 hover:scale-[1.01] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]/50"
      style={{
        background: "var(--u2-surface-raised, #0d1117)",
        border: isSelected
          ? "2px solid var(--u2-accent, #00f0ff)"
          : "1px solid var(--u2-border-subtle, rgba(255,255,255,0.06))",
        boxShadow: isSelected
          ? "0 0 20px rgba(0, 240, 255, 0.08)"
          : "none",
        padding: isSelected ? "19px" : "20px", // compensate 2px vs 1px border
      }}
    >
      {/* Header row */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <span className="text-2xl" role="img" aria-label={name}>
            {icon}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3
                className="text-sm font-bold font-display"
                style={{ color: "var(--u2-text-primary, #ffffff)" }}
              >
                {name}
              </h3>
              {/* Cooperative Enhancement badge */}
              {isCooperativeEnhancement && (
                <span
                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full uppercase tracking-wide"
                  style={{
                    background: "rgba(0, 240, 255, 0.10)",
                    color: "#00f0ff",
                    border: "1px solid rgba(0, 240, 255, 0.25)",
                  }}
                >
                  Cooperative
                </span>
              )}
            </div>
            <p
              className="text-xs mt-0.5"
              style={{ color: "var(--u2-text-muted, #64748b)" }}
            >
              {market}
            </p>
          </div>
        </div>

        {/* Status badge — cooperative cards show Active/Available */}
        <div
          className="flex items-center gap-1.5 px-2 py-1 rounded-full"
          style={{
            background: "var(--u2-surface-base, #010409)",
          }}
        >
          {isCooperativeEnhancement ? (
            <>
              <div className={`w-2 h-2 rounded-full ${cooperativeStatusDot}`} />
              <span
                className="text-xs capitalize"
                style={{ color: "var(--u2-text-muted, #94a3b8)" }}
              >
                {cooperativeStatusLabel}
              </span>
            </>
          ) : (
            <>
              <div className={`w-2 h-2 rounded-full ${cfg.dotClass}`} />
              <span
                className="text-xs capitalize"
                style={{ color: "var(--u2-text-muted, #94a3b8)" }}
              >
                {cfg.label}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Description */}
      <p
        className="text-xs mb-4 line-clamp-2"
        style={{ color: "var(--u2-text-secondary, #94a3b8)" }}
      >
        {description}
      </p>

      {/* Cooperative enhancement call-to-action note */}
      {isCooperativeEnhancement && (
        <p
          className="text-[10px] mb-3 italic"
          style={{ color: "#00f0ff", opacity: 0.7 }}
        >
          Managed via EW-SMC Trader — click to view unified dashboard
        </p>
      )}

      {/* Metrics row */}
      <div
        className="grid grid-cols-3 gap-3 pt-3"
        style={{
          borderTop: "1px solid var(--u2-border-subtle, rgba(255,255,255,0.06))",
        }}
      >
        <div>
          <p
            className="text-[10px] uppercase tracking-wider mb-0.5"
            style={{ color: "var(--u2-text-muted, #64748b)" }}
          >
            PnL
          </p>
          <p
            className="text-sm font-semibold font-mono-nums"
            style={{ color: pnlPositive ? "#00ff88" : "#ff3366" }}
          >
            {totalPnl != null
              ? `${pnlPositive ? "+" : ""}${totalPnl.toFixed(2)}`
              : "—"}
            {totalPnlPct != null && (
              <span className="text-[10px] ml-1 opacity-70">
                ({pnlPositive ? "+" : ""}{totalPnlPct.toFixed(1)}%)
              </span>
            )}
          </p>
        </div>
        <div>
          <p
            className="text-[10px] uppercase tracking-wider mb-0.5"
            style={{ color: "var(--u2-text-muted, #64748b)" }}
          >
            Win Rate
          </p>
          <p
            className="text-sm font-semibold font-mono-nums"
            style={{ color: "var(--u2-text-primary, #ffffff)" }}
          >
            {winRate != null ? `${winRate.toFixed(1)}%` : "—"}
          </p>
        </div>
        <div>
          <p
            className="text-[10px] uppercase tracking-wider mb-0.5"
            style={{ color: "var(--u2-text-muted, #64748b)" }}
          >
            Open
          </p>
          <p
            className="text-sm font-semibold font-mono-nums"
            style={{ color: "var(--u2-text-primary, #ffffff)" }}
          >
            {openPositions != null ? openPositions : "—"}
          </p>
        </div>
      </div>

      {/* Admin toggle — hidden on cooperative enhancement cards when cooperative mode is active */}
      {isAdmin && onToggle && !toggleDisabled && (status === "running" || status === "stopped") && (
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
            className="text-xs px-3 py-1.5 rounded-lg font-medium transition-colors"
            style={{
              background:
                status === "running"
                  ? "rgba(255, 51, 102, 0.12)"
                  : "rgba(0, 255, 136, 0.12)",
              color: status === "running" ? "#ff3366" : "#00ff88",
              border:
                status === "running"
                  ? "1px solid rgba(255, 51, 102, 0.2)"
                  : "1px solid rgba(0, 255, 136, 0.2)",
            }}
          >
            {status === "running" ? "Stop" : "Start"}
          </button>
        </div>
      )}
      {/* Cooperative mode active — explain why toggle is hidden */}
      {isAdmin && isCooperativeEnhancement && toggleDisabled && (
        <div className="mt-4 text-[10px] text-center" style={{ color: "#00f0ff", opacity: 0.6 }}>
          Controlled by EW-SMC cooperative start/stop
        </div>
      )}
      {!isAdmin && (
        <div className="mt-4 text-xs text-muted-foreground text-center" style={{ color: "var(--u2-text-muted, #64748b)" }}>
          Bot kontrolü sadece admin tarafından yapılabilir
        </div>
      )}
    </button>
  );
}
