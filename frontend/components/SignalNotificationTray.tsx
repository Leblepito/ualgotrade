"use client";

import { useState } from "react";
import Link from "next/link";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */

function directionColor(direction: string) {
  if (direction === "LONG")  return "text-[#00ff88] border-[#00ff88]/30 bg-[#00ff88]/10";
  if (direction === "SHORT") return "text-[#ff3366] border-[#ff3366]/30 bg-[#ff3366]/10";
  return "text-[#ffaa00] border-[#ffaa00]/30 bg-[#ffaa00]/10";
}

function directionArrow(direction: string) {
  if (direction === "LONG")  return "↑";
  if (direction === "SHORT") return "↓";
  return "→";
}

function formatDelay(ms: number): string {
  if (ms === 0) return "";
  if (ms >= 3600000) return `${Math.round(ms / 3600000)}h delay`;
  return `${Math.round(ms / 60000)}m delay`;
}

function isNew(createdAt: string): boolean {
  return Date.now() - new Date(createdAt).getTime() < 60000;
}

/* ------------------------------------------------------------------ */
/*  Component                                                           */
/* ------------------------------------------------------------------ */

export function SignalNotificationTray() {
  const {
    signals,
    signalToasts,
    alertToasts,
    dismissSignalToast,
    dismissAlertToast,
    wsStatus,
    killSwitch,
    planCode,
    delayMs,
    isRealtime,
  } = useSwarmContext();

  const [open, setOpen] = useState(false);
  const recentSignals = signals.slice(0, 5);
  const hasToasts = signalToasts.length > 0 || alertToasts.length > 0;

  /* ---- Connection dot ---- */
  const dotColor =
    wsStatus === "connected"    ? "bg-[#00ff88]"  :
    wsStatus === "connecting"   ? "bg-[#ffaa00] animate-pulse" :
    wsStatus === "error"        ? "bg-[#ff3366]"     :
                                   "bg-slate-500";

  /* ---- Kill switch banner ---- */
  if (killSwitch) {
    return (
      <div role="alert" aria-live="assertive" className="fixed bottom-24 right-6 z-40 w-72 rounded-lg border border-[#ff3366]/50 bg-rose-950/90 px-4 py-3 shadow-2xl backdrop-blur-sm">
        <div className="flex items-center gap-2 text-rose-300">
          <span className="text-xl">⚠️</span>
          <div>
            <div className="text-sm font-bold font-display">Kill Switch Active</div>
            <div className="text-[11px] text-[#ff3366]">All AI trading halted</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-24 right-6 z-40 flex flex-col items-end gap-2" role="region" aria-label="Signal notifications">

      {/* ---- Alert toasts ---- */}
      {alertToasts.map((toast) => (
        <div
          key={toast.id}
          role="alert"
          aria-live="assertive"
          className="w-72 rounded-lg border border-[#ff3366]/30 bg-[#0d1117]/95 px-4 py-3 shadow-2xl backdrop-blur-sm flex items-start gap-3 animate-slide-in"
        >
          <span className="text-lg mt-0.5">🚨</span>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold text-rose-300 uppercase tracking-wide">
              Risk Alert — {toast.level}
            </div>
            <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{toast.message}</p>
          </div>
          <button
            onClick={() => dismissAlertToast(toast.id)}
            aria-label="Dismiss alert"
            className="text-slate-400 hover:text-white ml-1 mt-0.5 shrink-0"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      ))}

      {/* ---- New-signal toasts (premium only) ---- */}
      {signalToasts.map((toast) => (
        <div
          key={toast.id}
          role="alert"
          aria-live="polite"
          className={`w-72 rounded-lg border px-4 py-3 shadow-2xl backdrop-blur-sm flex items-start gap-3 bg-[#0d1117]/95 animate-slide-in ${directionColor(toast.signal.direction)}`}
        >
          <span className="text-xl font-bold mt-0.5">
            {directionArrow(toast.signal.direction)}
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold">{toast.signal.symbol}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/[0.04]">
                {toast.signal.timeframe}
              </span>
              <span className="text-[10px] text-slate-400 font-mono-nums">
                {Math.round(toast.signal.confidence * 100)}%
              </span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              {toast.signal.direction} · via {toast.signal.source_agent}
            </div>
          </div>
          <button
            onClick={() => dismissSignalToast(toast.id)}
            aria-label="Dismiss signal"
            className="text-slate-400 hover:text-white ml-1 mt-0.5 shrink-0"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      ))}

      {/* ---- Tray toggle button ---- */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Signal tray: ${recentSignals.length} recent signals`}
        className="relative flex items-center gap-2 rounded-full border border-white/[0.06] bg-[#0d1117]/90 px-3 py-2 text-xs font-medium text-slate-400 shadow-xl backdrop-blur-sm hover:border-white/20 hover:text-white transition-all"
      >
        {/* Connection indicator */}
        <span className={`h-2 w-2 rounded-full ${dotColor}`} />
        <span>Signals</span>
        {recentSignals.length > 0 && (
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#00f0ff] text-[9px] font-bold text-white font-mono-nums">
            {recentSignals.length}
          </span>
        )}
        {hasToasts && (
          <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-[#ff3366] animate-pulse" />
        )}
        <svg
          className={`w-3 h-3 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
        </svg>
      </button>

      {/* ---- Expanded tray ---- */}
      {open && (
        <div className="w-72 rounded-2xl border border-white/[0.06] bg-[#0d1117]/95 shadow-2xl backdrop-blur-sm overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${dotColor}`} />
              <span className="text-xs font-semibold text-white font-display">Live Signals</span>
              {!isRealtime && (
                <span className="text-[9px] text-[#ffaa00] bg-[#ffaa00]/10 px-1.5 py-0.5 rounded-full">
                  {formatDelay(delayMs)}
                </span>
              )}
            </div>
            <Link
              href="/signals"
              className="text-[10px] text-[#00f0ff] hover:text-[#00f0ff]/80 transition-colors"
              onClick={() => setOpen(false)}
            >
              View all →
            </Link>
          </div>

          {/* Signal list */}
          <div className="max-h-64 overflow-y-auto">
            {recentSignals.length === 0 ? (
              <div className="px-4 py-6 text-center text-slate-400 text-xs">
                No recent signals
              </div>
            ) : (
              recentSignals.map((sig) => (
                <div
                  key={sig.id}
                  className="flex items-center gap-3 px-4 py-2.5 border-b border-white/[0.06] last:border-0 hover:bg-white/[0.02] transition-colors"
                >
                  <div className={`text-sm font-bold w-5 text-center ${
                    sig.direction === "LONG" ? "text-[#00ff88]" :
                    sig.direction === "SHORT" ? "text-[#ff3366]" : "text-[#ffaa00]"
                  }`}>
                    {directionArrow(sig.direction)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-white">{sig.symbol}</span>
                      {isNew(sig.created_at) && (
                        <span className="text-[9px] font-bold text-[#00f0ff] bg-[#00f0ff]/10 px-1 py-0.5 rounded animate-pulse">
                          NEW
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {sig.timeframe} · <span className="font-mono-nums">{Math.round(sig.confidence * 100)}%</span> confidence
                    </div>
                  </div>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                    sig.status === "approved" ? "bg-[#00ff88]/20 text-[#00ff88]" :
                    sig.status === "rejected" ? "bg-[#ff3366]/20 text-[#ff3366]" :
                    sig.status === "executed" ? "bg-blue-500/20 text-blue-300" :
                    "bg-slate-500/20 text-slate-400"
                  }`}>
                    {sig.status}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Upgrade CTA for non-premium users */}
          {!isRealtime && (
            <div className="px-4 py-3 bg-gradient-to-r from-[#00f0ff]/10 to-blue-500/10 border-t border-white/[0.06]">
              <p className="text-[10px] text-slate-400 mb-1.5">
                {planCode === "pro"
                  ? "🕐 Signals delayed 5 minutes on Pro plan."
                  : "⏳ Signals delayed 1 hour on Free plan."}
              </p>
              <Link
                href="/pricing"
                className="block text-center text-[11px] font-semibold text-[#00f0ff] hover:text-[#00f0ff]/80 transition-colors"
                onClick={() => setOpen(false)}
              >
                Upgrade to Premium for real-time signals →
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
