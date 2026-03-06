"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { AgentStatusCard } from "@/components/AgentStatusCard";
import { RiskGauge } from "@/components/RiskGauge";
import { SignalFeed } from "@/components/SignalFeed";
import { SwarmTopology } from "@/components/SwarmTopology";
import { PortfolioSummary } from "@/components/PortfolioSummary";
import WSStatusIndicator from "@/components/WSStatusIndicator";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";
import type { SwarmStatus, TradingSignal, PortfolioSnapshot } from "@/types/swarm";

export default function SwarmDashboard() {
  const { swarmStatus: wsSwarmStatus, signals: wsSignals, wsStatus, killSwitch: wsKillSwitch, delayMs, isRealtime, planCode } =
    useSwarmContext();
  const [scanning, setScanning] = useState(false);

  // REST fallback state
  const [restSwarmStatus, setRestSwarmStatus] = useState<SwarmStatus | null>(null);
  const [restSignals, setRestSignals] = useState<TradingSignal[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioSnapshot | null>(null);
  const [dataSource, setDataSource] = useState<"ws" | "rest">("rest");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Use WS data when connected, otherwise REST
  const isWsConnected = wsStatus === "connected";
  const swarmStatus = isWsConnected && wsSwarmStatus ? wsSwarmStatus : restSwarmStatus;
  const signals = isWsConnected && wsSignals.length > 0 ? wsSignals : restSignals;
  const killSwitch = isWsConnected ? wsKillSwitch : (restSwarmStatus?.kill_switch_active ?? false);

  // Fetch all REST data
  const fetchRestData = useCallback(async () => {
    const [statusRes, signalsRes, botRes] = await Promise.allSettled([
      fetch("/api/swarm?action=status").then((r) => r.ok ? r.json() : null),
      fetch("/api/swarm?action=signals&limit=20").then((r) => r.ok ? r.json() : null),
      fetch("/api/swarm?action=bot-status").then((r) => r.ok ? r.json() : null),
    ]);

    if (statusRes.status === "fulfilled" && statusRes.value) {
      setRestSwarmStatus(statusRes.value as SwarmStatus);
    }

    if (signalsRes.status === "fulfilled" && signalsRes.value?.signals) {
      setRestSignals(signalsRes.value.signals);
    }

    if (botRes.status === "fulfilled" && botRes.value) {
      const bot = botRes.value;
      setPortfolio({
        date: new Date().toISOString(),
        total_value: bot.portfolio_usdt + (bot.total_pnl || 0),
        total_pnl: bot.total_pnl || 0,
        total_pnl_pct: bot.total_pnl_pct || 0,
        win_rate: bot.win_rate != null ? bot.win_rate / 100 : null,
        sharpe_ratio: null,
        max_drawdown: bot.current_drawdown_pct ? -bot.current_drawdown_pct : null,
      });
    }
  }, []);

  // Initial fetch + polling
  useEffect(() => {
    fetchRestData();
    pollRef.current = setInterval(fetchRestData, 15_000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [fetchRestData]);

  // Track data source for display
  useEffect(() => {
    setDataSource(isWsConnected && wsSwarmStatus ? "ws" : "rest");
  }, [isWsConnected, wsSwarmStatus]);

  const handleScan = async () => {
    setScanning(true);
    try {
      const res = await fetch("/api/swarm?action=scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbols: ["BTCUSDT", "ETHUSDT"] }),
      });
      if (res.ok) {
        // Refresh signals after scan
        setTimeout(fetchRestData, 1500);
      }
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
                  {" \u00b7 "}
                  <a href="/pricing" className="underline hover:text-amber-300">
                    Upgrade for real-time
                  </a>
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <WSStatusIndicator status={wsStatus} />
            {dataSource === "rest" && swarmStatus && (
              <span className="text-[10px] text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full">
                REST polling
              </span>
            )}
            <button
              type="button"
              onClick={handleScan}
              disabled={scanning || (!swarmStatus)}
              aria-label="Trigger manual market scan"
              className="px-3 py-1.5 sm:px-4 sm:py-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-700 text-white text-xs sm:text-sm font-medium rounded-lg transition-colors"
            >
              {scanning ? "Scanning..." : "Scan Now"}
            </button>
          </div>
        </div>

        {/* Kill switch banner */}
        {killSwitch && (
          <div className="mb-6 rounded-xl border border-rose-500/50 bg-rose-950/50 px-4 py-3 flex items-center gap-3">
            <span className="text-2xl" aria-hidden="true">&#9888;&#65039;</span>
            <div>
              <div className="text-sm font-bold text-rose-300">Kill Switch Activated</div>
              <div className="text-xs text-rose-400">All AI trading positions halted pending review.</div>
            </div>
          </div>
        )}

        {/* Portfolio Summary */}
        <div className="mb-6">
          <PortfolioSummary
            latest={portfolio}
            totalSignalsToday={swarmStatus?.total_signals_today || 0}
          />
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 lg:gap-6">

          {/* Left: Agents + Risk */}
          <section aria-label="AI Agents" className="space-y-3 md:space-y-4">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
              Agents
              {swarmStatus?.agents.length ? (
                <span className="ml-2 text-[10px] text-emerald-400 normal-case font-normal">
                  <span aria-hidden="true">&#9679;</span> {swarmStatus.agents.filter((a) => a.status === "alive").length} alive
                </span>
              ) : null}
            </h2>
            {swarmStatus?.agents.length ? (
              swarmStatus.agents.map((agent) => (
                <AgentStatusCard key={agent.name} agent={agent} />
              ))
            ) : (
              <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-center text-slate-500 text-xs">
                {wsStatus === "connecting" ? "Connecting to swarm..." : "Loading agents..."}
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
                  {signals.length > 0 && (
                    <span className="ml-2 text-[10px] text-slate-500 normal-case font-normal">
                      ({signals.length})
                    </span>
                  )}
                </h2>
                <a href="/signals" className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors">
                  View all &#8594;
                </a>
              </div>
              <SignalFeed signals={signals.slice(0, 10)} />
            </section>
          </div>
        </div>

        {/* Non-premium upgrade nudge */}
        {!isRealtime && (
          <div className="mt-8 rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-5 text-center">
            <p className="text-sm text-slate-300 mb-3">
              {planCode === "pro"
                ? "You're on Pro \u2014 signals are delayed 5 minutes. Upgrade to Premium for real-time AI signals."
                : "Free plan signals are delayed 1 hour. Unlock live AI trading signals with Pro or Premium."}
            </p>
            <a
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:from-cyan-400 hover:to-blue-500 transition-all"
            >
              Upgrade for Real-Time Access
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
