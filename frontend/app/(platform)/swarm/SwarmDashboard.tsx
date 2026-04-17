"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetcher, postApi } from "@/lib/fetcher";
import { Navbar } from "@/components/layout/Navbar";
import { AgentStatusCard as AgentStatusCardLegacy } from "@/components/AgentStatusCard";
import { AgentStatusCard } from "@/components/swarm/AgentStatusCard";
import { ConsensusViewer } from "@/components/swarm/ConsensusViewer";
import { ActivityFeed } from "@/components/swarm/ActivityFeed";
import { PortfolioSummaryBar } from "@/components/PortfolioSummaryBar";
import { RiskGauge } from "@/components/RiskGauge";
import { SignalFeed } from "@/components/SignalFeed";
import { SwarmTopology } from "@/components/SwarmTopology";
import WSStatusIndicator from "@/components/WSStatusIndicator";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";
import type { SwarmStatus, TradingSignal, PortfolioSnapshot } from "@/types/swarm";
import { MetricCell } from "@/components/shared/MetricCell";

/* ── Types ──────────────────────────────────────────────── */

interface ActivityEntry {
  id: string;
  agent: string;
  action: string;
  symbol?: string;
  ts: number;
}

/* ── Live Metrics Strip ─────────────────────────────────── */

interface LiveMetricsStripProps {
  totalSignalsToday: number;
  activePositions: number;
  winRate: number | null;
  totalPnl: number | null;
  totalPnlPct: number | null;
}

function LiveMetricsStrip({
  totalSignalsToday,
  activePositions,
  winRate,
  totalPnl,
  totalPnlPct,
}: LiveMetricsStripProps) {
  const pnlPositive = (totalPnl ?? 0) >= 0;

  return (
    <div className="flex flex-wrap items-center gap-px mb-6 rounded-lg overflow-hidden border border-white/[0.06] bg-[#0d1117]">
      <MetricCell
        label="Sinyaller (Bugün)"
        value={totalSignalsToday.toLocaleString()}
        accent="#00f0ff"
      />
      <MetricCell
        label="Aktif Pozisyon"
        value={activePositions.toString()}
        accent={activePositions > 0 ? "#ffaa00" : "#64748b"}
      />
      <MetricCell
        label="Win Rate"
        value={winRate != null ? `${(winRate * 100).toFixed(1)}%` : "--"}
        accent={winRate != null && winRate >= 0.5 ? "#00ff88" : "#ff3366"}
      />
      <MetricCell
        label="Portfolio P&L"
        value={
          totalPnl != null && totalPnlPct != null
            ? `${pnlPositive ? "+" : ""}${totalPnlPct.toFixed(2)}%`
            : "--"
        }
        subValue={
          totalPnl != null
            ? `${pnlPositive ? "+" : ""}$${Math.abs(totalPnl).toFixed(2)}`
            : undefined
        }
        accent={pnlPositive ? "#00ff88" : "#ff3366"}
      />
    </div>
  );
}

// MetricCell imported from @/components/shared/MetricCell

/* ── Signal Strength Heatmap (compact) ─────────────────── */

interface SignalHeatmapCompactProps {
  signals: TradingSignal[];
}

function SignalHeatmapCompact({ signals }: SignalHeatmapCompactProps) {
  const heatmapData = useMemo(() => {
    const bySymbol = new Map<string, TradingSignal>();
    for (const sig of signals) {
      if (sig.status === "rejected" || sig.status === "expired") continue;
      const existing = bySymbol.get(sig.symbol);
      if (!existing || sig.confidence > existing.confidence) {
        bySymbol.set(sig.symbol, sig);
      }
    }
    return Array.from(bySymbol.values())
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 12);
  }, [signals]);

  if (!heatmapData.length) return null;

  return (
    <div className="rounded-lg border border-white/[0.06] bg-[#0d1117] p-3 mb-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 font-display">
          Signal Heatmap
        </span>
        <a
          href="/signals"
          className="text-[9px] text-[#00f0ff] hover:text-[#00d4e0] font-display transition-colors"
        >
          Tumu &rarr;
        </a>
      </div>
      <div className="grid grid-cols-4 sm:grid-cols-6 gap-1">
        {heatmapData.map((sig) => {
          const confPct = Math.round(sig.confidence * 100);
          const isLong = sig.direction === "LONG";
          const isShort = sig.direction === "SHORT";
          const dirColor = isLong ? "#00ff88" : isShort ? "#ff3366" : "#ffaa00";
          const bgAlpha = isLong
            ? "rgba(0,255,136,0.05)"
            : isShort
              ? "rgba(255,51,102,0.05)"
              : "rgba(255,170,0,0.05)";
          const borderColor = isLong
            ? "rgba(0,255,136,0.2)"
            : isShort
              ? "rgba(255,51,102,0.2)"
              : "rgba(255,170,0,0.2)";

          return (
            <div
              key={sig.id}
              className="rounded p-1.5 flex flex-col gap-0.5"
              style={{ background: bgAlpha, border: `1px solid ${borderColor}` }}
              title={`${sig.symbol} — ${sig.direction} ${confPct}% (${sig.status})`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold font-mono-nums text-white truncate">
                  {sig.symbol.replace("USDT", "")}
                </span>
                <span
                  className="text-[8px] font-bold font-display"
                  style={{ color: dirColor }}
                >
                  {sig.direction === "NEUTRAL" ? "N" : sig.direction === "LONG" ? "L" : "S"}
                </span>
              </div>
              <div className="h-0.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${confPct}%`, background: dirColor, opacity: 0.75 }}
                />
              </div>
              <span className="text-[8px] font-mono-nums" style={{ color: dirColor }}>
                {confPct}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Compact Signal Card with prominent sentiment ───────── */

interface SignalSentimentBadgeProps {
  momentum: number;
}

function SignalSentimentBadge({ momentum }: SignalSentimentBadgeProps) {
  const isPositive = momentum > 0;
  const abs = Math.abs(momentum);
  const intensity = abs > 0.5 ? "strong" : abs > 0.25 ? "moderate" : "weak";

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold ${
        isPositive
          ? "bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20"
          : "bg-[#ff3366]/10 text-[#ff3366] border border-[#ff3366]/20"
      }`}
      title={`Sentiment ${intensity}: ${isPositive ? "+" : ""}${momentum.toFixed(3)}`}
    >
      {isPositive ? "▲" : "▼"} SENT {abs.toFixed(2)}
    </span>
  );
}

/* ── Agent Activity Timeline ────────────────────────────── */

interface AgentActivityTimelineProps {
  signals: TradingSignal[];
  agentNames: string[];
}

function AgentActivityTimeline({ signals, agentNames }: AgentActivityTimelineProps) {
  const entries = useMemo<ActivityEntry[]>(() => {
    const fromSignals: ActivityEntry[] = signals.slice(0, 20).map((sig) => ({
      id: `sig-${sig.id}`,
      agent: sig.source_agent,
      action:
        sig.status === "executed"
          ? "pozisyon actı"
          : sig.status === "approved"
            ? "sinyal onaylandı"
            : sig.status === "rejected"
              ? "sinyal reddedildi"
              : "sinyal uretildi",
      symbol: sig.symbol.replace("USDT", ""),
      ts: new Date(sig.created_at).getTime(),
    }));

    // Synthetic heartbeat entries from alive agents (fill timeline if few signals)
    const heartbeatEntries: ActivityEntry[] = agentNames.slice(0, 3).map((name, i) => ({
      id: `hb-${name}`,
      agent: name,
      action: "tarama tamamlandi",
      // eslint-disable-next-line react-hooks/purity
      ts: Date.now() - (i + 1) * 45_000,
    }));

    return [...fromSignals, ...heartbeatEntries]
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 12);
  }, [signals, agentNames]);

  if (!entries.length) return null;

  return (
    <div className="rounded-lg border border-white/[0.06] bg-[#0d1117] overflow-hidden">
      <div className="px-4 py-2.5 border-b border-white/[0.04]">
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 font-display">
          Agent Aktivite
        </span>
      </div>
      <div className="overflow-y-auto max-h-48 divide-y divide-white/[0.03]">
        {entries.map((entry) => (
          <ActivityRow key={entry.id} entry={entry} />
        ))}
      </div>
    </div>
  );
}

function ActivityRow({ entry }: { entry: ActivityEntry }) {
  const timeSince = formatTimeSince(entry.ts);
  const agentLabel = entry.agent.replace(/_/g, " ");

  return (
    <div className="flex items-center gap-2.5 px-4 py-2 hover:bg-white/[0.02] transition-colors">
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#00f0ff]/50"
        aria-hidden="true"
      />
      <span className="text-[10px] font-bold text-slate-400 capitalize font-display min-w-[80px] truncate">
        {agentLabel}
      </span>
      <span className="text-[10px] text-slate-400 flex-1 truncate">
        {entry.action}
        {entry.symbol && (
          <span className="ml-1 text-[#00f0ff]/60 font-mono-nums">{entry.symbol}</span>
        )}
      </span>
      <span className="text-[9px] text-slate-500 font-mono-nums shrink-0">{timeSince}</span>
    </div>
  );
}

function formatTimeSince(ts: number): string {
  const seconds = Math.floor((Date.now() - ts) / 1000);
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}

/* ── Static agent cards for the 3 primary agents ───────── */

const PRIMARY_AGENTS = [
  { name: "AlphaScout", role: "Market opportunity scanner", key: "alpha_scout" },
  { name: "TechnicalAnalyst", role: "Chart pattern recognition", key: "technical_analyst" },
  { name: "RiskSentinel", role: "Position risk management", key: "risk_sentinel" },
] as const;

/* ── Main Dashboard ─────────────────────────────────────── */

export default function SwarmDashboard() {
  const {
    swarmStatus: wsSwarmStatus,
    signals: wsSignals,
    wsStatus,
    killSwitch: wsKillSwitch,
    delayMs,
    isRealtime,
    planCode,
  } = useSwarmContext();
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
      fetcher<SwarmStatus>("/api/swarm?action=status").catch(() => null),
      fetcher<{ signals: TradingSignal[] }>("/api/swarm?action=signals&limit=20").catch(() => null),
      fetcher<Record<string, unknown>>("/api/swarm?action=bot-status").catch(() => null),
    ]);

    if (statusRes.status === "fulfilled" && statusRes.value) {
      setRestSwarmStatus(statusRes.value);
    }

    if (signalsRes.status === "fulfilled" && signalsRes.value?.signals) {
      setRestSignals(signalsRes.value.signals);
    }

    if (botRes.status === "fulfilled" && botRes.value) {
      const bot = botRes.value as Record<string, number | null>;
      setPortfolio({
        date: new Date().toISOString(),
        total_value: (bot.portfolio_usdt ?? 0) + (bot.total_pnl || 0),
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
      await postApi("/api/swarm?action=scan", { symbols: ["BTCUSDT", "ETHUSDT"] });
      setTimeout(fetchRestData, 1500);
    } catch (err) {
      console.error("Scan failed:", err);
    } finally {
      setScanning(false);
    }
  };

  // Signals with meaningful sentiment momentum
  const signalsWithSentiment = useMemo(
    () => signals.filter((s) => s.sentiment_momentum != null && Math.abs(s.sentiment_momentum) > 0.1),
    [signals]
  );

  const agentNames = useMemo(
    () => (swarmStatus?.agents ?? []).map((a) => a.name),
    [swarmStatus]
  );

  // Build agent card data from swarm status
  const agentCardData = useMemo(() => {
    return PRIMARY_AGENTS.map((pa) => {
      const agentInfo = swarmStatus?.agents.find(a => a.name === pa.key);
      return {
        name: pa.name,
        role: pa.role,
        status: agentInfo?.status === "alive" ? "active" as const : agentInfo?.status === "dead" ? "error" as const : "idle" as const,
        signalCount: signals.filter(s => s.source_agent === pa.key).length,
        accuracy: 0,
        lastActive: agentInfo?.last_heartbeat
          ? formatTimeSince(new Date(agentInfo.last_heartbeat).getTime())
          : "—",
      };
    });
  }, [swarmStatus, signals]);

  // Build consensus data from latest approved signal
  const latestApprovedSignal = useMemo(
    () => signals.find(s => s.status === "approved" || s.status === "executed"),
    [signals]
  );

  const [consensusData, setConsensusData] = useState<{ votes?: Array<{ agent: string; vote: "approve" | "reject" | "abstain"; confidence: number }> } | null>(null);

  useEffect(() => {
    if (!latestApprovedSignal?.id) return;
    fetcher<{ votes?: Array<{ agent: string; vote: "approve" | "reject" | "abstain"; confidence: number }> }>(`/api/swarm?action=consensus&signal_id=${latestApprovedSignal.id}`)
      .then(data => {
        if (data) setConsensusData(data);
      })
      .catch(() => {});
  }, [latestApprovedSignal?.id]);

  return (
    <div className="min-h-screen bg-[var(--u2-surface-base)] bot-grid-bg text-[var(--u2-text-primary)]">
      <Navbar />

      {/* Portfolio summary bar */}
      <PortfolioSummaryBar />

      <div className="max-w-7xl mx-auto px-3 py-4 sm:px-4 sm:py-6 md:px-6 md:py-8">

        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-5 sm:mb-6">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-bold font-display">AI Agent Swarm</h1>
              {/* Live / delayed badge */}
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold font-display ${
                isRealtime
                  ? "bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20"
                  : "bg-[#ffaa00]/10 text-[#ffaa00] border border-[#ffaa00]/20"
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isRealtime ? "bg-[#00ff88] animate-live-dot" : "bg-[#ffaa00]"}`} />
                {isRealtime ? "LIVE" : "DELAYED"}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--u2-text-secondary)] flex flex-wrap items-center gap-2 sm:gap-3">
              Multi-agent trading intelligence — {swarmStatus?.agents.filter(a => a.status === "alive").length ?? 0} of {swarmStatus?.agents.length ?? 0} agents active
              {!isRealtime && (
                <span className="text-[#ffaa00] text-xs font-mono-nums">
                  {delayMs >= 3600000 ? "1h delayed" : `${Math.round(delayMs / 60000)}m delayed`}
                  {" · "}
                  <a href="/pricing" className="underline hover:text-[#ffaa00]">
                    Upgrade
                  </a>
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <WSStatusIndicator status={wsStatus} />
            {dataSource === "rest" && swarmStatus && (
              <span className="text-[10px] text-[#ffaa00] bg-[#ffaa00]/10 px-2 py-0.5 rounded-full font-mono-nums border border-[#ffaa00]/20">
                REST
              </span>
            )}
            <button
              type="button"
              onClick={handleScan}
              disabled={scanning || (!swarmStatus)}
              aria-label="Trigger manual market scan"
              className="group px-3 py-1.5 sm:px-4 sm:py-2 bg-[#00f0ff] hover:bg-[#00f0ff]/80 disabled:bg-slate-800 disabled:text-slate-500 text-black text-xs sm:text-sm font-bold font-display rounded-lg transition-all flex items-center gap-1.5"
            >
              {scanning ? (
                <>
                  <span className="w-3 h-3 rounded-full border border-black/30 border-t-black/80 animate-spin" />
                  Scanning...
                </>
              ) : (
                <>
                  <span className="text-base leading-none">&#9654;</span>
                  Scan Now
                </>
              )}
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

        {/* Live Metrics Strip */}
        <LiveMetricsStrip
          totalSignalsToday={swarmStatus?.total_signals_today || 0}
          activePositions={swarmStatus?.active_positions || 0}
          winRate={portfolio?.win_rate ?? null}
          totalPnl={portfolio?.total_pnl ?? null}
          totalPnlPct={portfolio?.total_pnl_pct ?? null}
        />

        {/* Main Grid: 2-column on desktop — left agents+consensus, right activity */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 md:gap-4 lg:gap-6">

          {/* Left column: Agents + Consensus + Risk */}
          <div className="lg:col-span-1 space-y-4">

            {/* Primary agent status cards */}
            <section aria-label="Primary AI Agents">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[10px] font-bold text-[var(--u2-text-muted)] uppercase tracking-widest font-display">
                  Core Agents
                </h2>
                {swarmStatus?.agents.length ? (
                  <div className="flex items-center gap-3 text-[10px]">
                    <span className="flex items-center gap-1 text-[#00ff88]">
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#00ff88] animate-live-dot" aria-hidden="true" />
                      {swarmStatus.agents.filter((a) => a.status === "alive").length} alive
                    </span>
                  </div>
                ) : null}
              </div>
              <div className="space-y-3">
                {agentCardData.map(card => (
                  <AgentStatusCard key={card.name} {...card} />
                ))}
              </div>
            </section>

            {/* Consensus viewer for latest signal */}
            {latestApprovedSignal && consensusData?.votes && (
              <section aria-label="Latest Signal Consensus">
                <h2 className="text-[10px] font-bold text-[var(--u2-text-muted)] uppercase tracking-widest font-display mb-3">
                  Latest Consensus
                </h2>
                <ConsensusViewer
                  signalId={latestApprovedSignal.id}
                  symbol={latestApprovedSignal.symbol}
                  direction={latestApprovedSignal.direction}
                  votes={consensusData.votes}
                  weightedConfidence={latestApprovedSignal.confidence}
                  approved={latestApprovedSignal.status === "approved" || latestApprovedSignal.status === "executed"}
                />
              </section>
            )}

            {/* Risk gauge */}
            <RiskGauge
              killSwitchActive={killSwitch}
              activePositions={swarmStatus?.active_positions || 0}
            />

            {/* All agents (legacy detailed view) */}
            {swarmStatus?.agents.length ? (
              <section aria-label="All Agents">
                <h2 className="text-[10px] font-bold text-[var(--u2-text-muted)] uppercase tracking-widest font-display mb-3">
                  All Agents
                </h2>
                <div className="space-y-3">
                  {swarmStatus.agents.map((agent) => (
                    <AgentStatusCardLegacy key={agent.name} agent={agent} />
                  ))}
                </div>
              </section>
            ) : (
              <div className="rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] p-6 text-center">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <span className="w-2 h-2 rounded-full bg-[#00f0ff]/40 animate-live-dot" />
                  <span className="w-2 h-2 rounded-full bg-[#6366f1]/40 animate-live-dot" style={{ animationDelay: "0.3s" }} />
                  <span className="w-2 h-2 rounded-full bg-[#7c3aed]/40 animate-live-dot" style={{ animationDelay: "0.6s" }} />
                </div>
                <p className="text-[var(--u2-text-muted)] text-xs">
                  {wsStatus === "connecting" ? "Connecting to swarm..." : "Loading agents..."}
                </p>
              </div>
            )}
          </div>

          {/* Right column: Topology + Heatmap + Activity Feed + Signals */}
          <div className="lg:col-span-2 space-y-4 lg:space-y-6">
            <SwarmTopology agents={swarmStatus?.agents || []} />

            {/* Compact Signal Heatmap */}
            <SignalHeatmapCompact signals={signals} />

            {/* Real-time Activity Feed */}
            <section aria-label="Real-time Activity">
              <h2 className="text-[10px] font-bold text-[var(--u2-text-muted)] uppercase tracking-widest font-display mb-3">
                Live Activity
              </h2>
              <div className="rounded-lg border border-white/[0.06] bg-[#0d1117] p-3">
                <ActivityFeed />
              </div>
            </section>

            {/* Agent Activity Timeline */}
            <AgentActivityTimeline signals={signals} agentNames={agentNames} />

            {/* Recent Signals */}
            <section aria-label="Recent Signals">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <h2 className="text-[10px] font-bold text-[var(--u2-text-muted)] uppercase tracking-widest font-display">
                    Recent Signals
                    {signals.length > 0 && (
                      <span className="ml-2 text-[10px] text-[var(--u2-text-muted)] normal-case font-normal font-mono-nums">
                        ({signals.length})
                      </span>
                    )}
                  </h2>
                  {/* Sentiment momentum summary badge */}
                  {signalsWithSentiment.length > 0 && (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#a855f7]/10 text-[#a855f7] border border-[#a855f7]/20 font-mono-nums"
                      title={`${signalsWithSentiment.length} signal with active sentiment momentum`}
                    >
                      SENT {signalsWithSentiment.length}
                    </span>
                  )}
                </div>
                <a href="/signals" className="text-xs text-[#00f0ff] hover:text-[#00f0ff]/80 transition-colors font-display">
                  View all &#8594;
                </a>
              </div>

              {/* Prominent sentiment signals strip */}
              {signalsWithSentiment.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {signalsWithSentiment.slice(0, 6).map((sig) => (
                    <div
                      key={`sent-${sig.id}`}
                      className="flex items-center gap-1.5 px-2 py-1 rounded border border-white/[0.06] bg-[#0d1117]"
                    >
                      <span
                        className={`text-[9px] font-bold font-mono-nums ${
                          sig.direction === "LONG" ? "text-[#00ff88]" : "text-[#ff3366]"
                        }`}
                      >
                        {sig.symbol.replace("USDT", "")}
                      </span>
                      <SignalSentimentBadge momentum={sig.sentiment_momentum!} />
                    </div>
                  ))}
                </div>
              )}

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
                : planCode === "starter"
                  ? "You're on Starter — signals are delayed 15 minutes. Upgrade to Pro or Premium for faster signals."
                  : "Free plan signals are delayed 1 hour. Upgrade to Starter or higher for faster AI signals."}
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
