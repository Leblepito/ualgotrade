"use client";

import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { AgentStatusCard } from "@/components/AgentStatusCard";
import { RiskGauge } from "@/components/RiskGauge";
import { SignalFeed } from "@/components/SignalFeed";
import { SwarmTopology } from "@/components/SwarmTopology";
import { PortfolioSummary } from "@/components/PortfolioSummary";
import WSStatusIndicator from "@/components/WSStatusIndicator";
import { triggerScan } from "@/lib/swarm";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";

export default function SwarmDashboard() {
  const { swarmStatus, signals, wsStatus, killSwitch, delayMs, isRealtime, planCode } =
    useSwarmContext();
  const [scanning, setScanning] = useState(false);

  const handleScan = async () => {
    if (!isRealtime) return; // only premium can trigger manual scans
    setScanning(true);
    try {
      await triggerScan();
    } catch (err) {
      console.error("Scan failed:", err);
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Navbar />
      <div className="max-w-7xl mx-auto px-3 py-4 sm:px-4 sm:py-6 md:px-6 md:py-8">

        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-5 sm:mb-8">
          <div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold">AI Agent Swarm</h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 flex flex-wrap items-center gap-2 sm:gap-3">
              Real-time multi-agent trading intelligence
              {!isRealtime && (
                <span className="text-amber-400 text-xs bg-amber-400/10 px-2 py-0.5 rounded-full">
                  {delayMs >= 3600000 ? "1h delayed" : `${Math.round(delayMs / 60000)}m delayed`}
                  {" · "}
                  <a href="/pricing" className="underline hover:text-amber-300">
                    Upgrade for real-time
                  </a>
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <WSStatusIndicator status={wsStatus} />
            {isRealtime && (
              <button
                onClick={handleScan}
                disabled={scanning || wsStatus !== "connected"}
                aria-label="Trigger manual market scan"
                className="px-3 py-1.5 sm:px-4 sm:py-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-700 text-white text-xs sm:text-sm font-medium rounded-lg transition-colors"
              >
                {scanning ? "Scanning..." : "Scan Now"}
              </button>
            )}
          </div>
        </div>

        {/* Kill switch banner */}
        {killSwitch && (
          <div className="mb-6 rounded-xl border border-rose-500/50 bg-rose-950/50 px-4 py-3 flex items-center gap-3">
            <span className="text-2xl">⚠️</span>
            <div>
              <div className="text-sm font-bold text-rose-300">Kill Switch Activated</div>
              <div className="text-xs text-rose-400">All AI trading positions halted pending review.</div>
            </div>
          </div>
        )}

        {/* Portfolio Summary */}
        <div className="mb-6">
          <PortfolioSummary
            latest={null}
            totalSignalsToday={swarmStatus?.total_signals_today || 0}
          />
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 lg:gap-6">

          {/* Left: Agents + Risk */}
          <section aria-label="AI Agents" className="space-y-3 md:space-y-4">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
              Agents
              {wsStatus === "connected" && (
                <span className="ml-2 text-[10px] text-emerald-400 normal-case font-normal">
                  <span aria-hidden="true">●</span> live
                </span>
              )}
            </h2>
            {swarmStatus?.agents.length ? (
              swarmStatus.agents.map((agent) => (
                <AgentStatusCard key={agent.name} agent={agent} />
              ))
            ) : (
              <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-center text-slate-500 text-xs">
                {wsStatus === "connecting" ? "Connecting to swarm..." : "No agents connected"}
              </div>
            )}
            <RiskGauge
              killSwitchActive={killSwitch}
              activePositions={swarmStatus?.active_positions || 0}
            />
          </section>

          {/* Center: Topology + Signals */}
          <div className="md:col-span-1 lg:col-span-2 space-y-4 lg:space-y-6">
            <SwarmTopology agents={swarmStatus?.agents || []} />

            <section aria-label="Recent Signals">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
                  Recent Signals
                </h2>
                <a href="/signals" className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors">
                  View all →
                </a>
              </div>
              <SignalFeed signals={signals} />
            </section>
          </div>
        </div>

        {/* Non-premium upgrade nudge */}
        {!isRealtime && (
          <div className="mt-8 rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-5 text-center">
            <p className="text-sm text-slate-300 mb-3">
              {planCode === "pro"
                ? "⏱️ You're on Pro — signals are delayed 5 minutes. Upgrade to Premium for real-time AI signals."
                : "⏳ Free plan signals are delayed 1 hour. Unlock live AI trading signals with Pro or Premium."}
            </p>
            <a
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:from-cyan-400 hover:to-blue-500 transition-all"
            >
              ⚡ Upgrade for Real-Time Access
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
