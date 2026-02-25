"use client";

import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { SignalFeed } from "@/components/SignalFeed";
import WSStatusIndicator from "@/components/WSStatusIndicator";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";

export default function SignalsPage() {
  const { signals, rawSignals, wsStatus, delayMs, isRealtime, planCode } = useSwarmContext();
  const [filter, setFilter] = useState<string>("all");

  const filteredSignals = filter === "all"
    ? signals
    : signals.filter((s) => s.status === filter);

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Navbar />
      <div className="max-w-5xl mx-auto px-4 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold">Signal History</h1>
            <p className="text-sm text-slate-400 mt-1 flex items-center gap-2">
              {signals.length} signals
              {!isRealtime && (
                <span className="text-amber-400 text-xs bg-amber-400/10 px-2 py-0.5 rounded-full">
                  {delayMs >= 3600000 ? "1h delay" : `${Math.round(delayMs / 60000)}m delay`}
                  {" — "}
                  <a href="/pricing" className="underline hover:text-amber-300">
                    Get real-time
                  </a>
                </span>
              )}
              {isRealtime && rawSignals.length !== signals.length && (
                <span className="text-slate-500 text-xs">
                  ({rawSignals.length} total including pending)
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <WSStatusIndicator status={wsStatus} />
            <div className="flex gap-2">
              {["all", "approved", "rejected", "pending", "executed"].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                    filter === f
                      ? "bg-cyan-600 text-white"
                      : "bg-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live indicator bar */}
        {wsStatus === "connected" && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs text-emerald-300 font-medium">
              Live — signals update automatically
            </span>
            {!isRealtime && (
              <span className="ml-auto text-xs text-slate-500">
                Showing signals older than{" "}
                {delayMs >= 3600000 ? "1 hour" : `${Math.round(delayMs / 60000)} minutes`}
              </span>
            )}
          </div>
        )}

        <SignalFeed signals={filteredSignals} />

        {/* Upgrade CTA */}
        {!isRealtime && (
          <div className="mt-8 rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-5 text-center">
            <p className="text-sm text-slate-300 mb-3">
              {planCode === "pro"
                ? "⏱️ Pro plan: signals delayed 5 minutes."
                : "⏳ Free plan: signals delayed 1 hour."}
              {" "}Upgrade to Premium to see signals the moment they are generated.
            </p>
            <a
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:from-cyan-400 hover:to-blue-500 transition-all"
            >
              ⚡ Upgrade for Real-Time Signals
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
