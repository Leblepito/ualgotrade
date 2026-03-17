"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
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
    <div className="min-h-screen bg-[var(--u2-surface-base)] bot-grid-bg text-[var(--u2-text-primary)]">
      <Navbar />
      <div className="max-w-7xl mx-auto px-3 py-4 sm:px-4 sm:py-6 md:px-6 md:py-8">

        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-5 sm:mb-8">
          <div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold font-display">AI Agent Swarm</h1>
            <p className="text-xs sm:text-sm text-[var(--u2-text-secondary)] mt-1 flex flex-wrap items-center gap-2 sm:gap-3">
              Real-time multi-agent trading intelligence
              {!isRealtime && (
                <span className="text-[#ffaa00] text-xs bg-[#ffaa00]/10 px-2 py-0.5 rounded-full font-mono-nums">
                  {delayMs >= 3600000 ? "1h delayed" : `${Math.round(delayMs / 60000)}m delayed`}
                  {" · "}
                  <a href="/pricing" className="underline hover:text-[#ffaa00]">
                    Upgrade for real-time
                  </a>
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <WSStatusIndicator status={wsStatus} />
            {dataSource === "rest" && swarmStatus && (
              <span className="text-[10px] text-[#ffaa00] bg-[#ffaa00]/10 px-2 py-0.5 rounded-full font-mono-nums">
                REST polling
              </span>
            )}
            <button
              type="button"
              onClick={handleScan}
              disabled={scanning || (!swarmStatus)}
              aria-label="Trigger manual market scan"
              className="px-3 py-1.5 sm:px-4 sm:py-2 bg-[#00f0ff] hover:bg-[#00f0ff]/80 disabled:bg-slate-800 text-black text-xs sm:text-sm font-bold font-display rounded-lg transition-colors"
            >
              {scanning ? "Scanning..." : "Scan Now"}
            </button>
          </div>
        </div>

        {/* Kill switch banner */}
        {killSwitch && (
          <div className="mb-6 rounded-lg border border-[#ff3366]/20 bg-[#ff3366]/[0.03] px-4 py-3 flex items-center gap-3">
            <span className="text-2xl" aria-hidden="true">&#9888;&#65039;</span>
            <div>
              <div className="text-sm font-bold text-[#ff3366] font-display">Kill Switch Activated</div>
              <div className="text-xs text-[#ff3366]/80">All AI trading positions halted pending review.</div>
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
            <h2 className="text-[10px] font-bold text-[var(--u2-text-muted)] uppercase tracking-widest font-display">
              Agents
              {swarmStatus?.agents.length ? (
                <span className="ml-2 text-[10px] text-[#00ff88] normal-case font-normal">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#00ff88] animate-live-dot mr-1" aria-hidden="true" /> {swarmStatus.agents.filter((a) => a.status === "alive").length} alive
                </span>
              ) : null}
            </h2>
            {swarmStatus?.agents.length ? (
              swarmStatus.agents.map((agent) => (
                <AgentStatusCard key={agent.name} agent={agent} />
              ))
            ) : (
              <div className="rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] p-4 text-center text-[var(--u2-text-muted)] text-xs">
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
                <h2 className="text-[10px] font-bold text-[var(--u2-text-muted)] uppercase tracking-widest font-display">
                  Recent Signals
                  {signals.length > 0 && (
                    <span className="ml-2 text-[10px] text-[var(--u2-text-muted)] normal-case font-normal font-mono-nums">
                      ({signals.length})
                    </span>
                  )}
                </h2>
                <a href="/signals" className="text-xs text-[#00f0ff] hover:text-[#00f0ff]/80 transition-colors font-display">
                  View all &#8594;
                </a>
              </div>
              <SignalFeed signals={signals.slice(0, 10)} />
            </section>
          </div>
        </div>

        {/* Non-premium upgrade nudge */}
        {!isRealtime && (
          <div className="mt-8 rounded-lg border border-[#00f0ff]/20 bg-[#00f0ff]/[0.03] p-5 text-center">
            <p className="text-sm text-[var(--u2-text-secondary)] mb-3">
              {planCode === "pro"
                ? "You're on Pro — signals are delayed 5 minutes. Upgrade to Premium for real-time AI signals."
                : "Free plan signals are delayed 1 hour. Unlock live AI trading signals with Pro or Premium."}
            </p>
            <a
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-lg bg-[#00f0ff] px-6 py-2.5 text-sm font-bold text-black font-display hover:bg-[#00f0ff]/80 transition-all"
            >
              Upgrade for Real-Time Access
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
