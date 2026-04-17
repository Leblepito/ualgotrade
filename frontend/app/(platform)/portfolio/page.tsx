"use client";

import { useEffect, useState } from "react";
import { EquityCurveLarge } from "@/components/EquityCurveLarge";
import { getPerformance } from "@/lib/swarm";
import type { PerformanceData } from "@/types/swarm";
import { useI18n } from "@/lib/i18n/context";
import { tw } from "@/lib/design-tokens";
import { cn } from "@/lib/cn";
import { fetcher } from "@/lib/fetcher";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */
interface ExchangeConnection {
  id: string;
  exchange: string;
  label: string | null;
  is_testnet: boolean;
  balance_snapshot: number | null;
  status: string;
  last_verified_at: string | null;
}

interface ExchangePosition {
  symbol: string;
  side: string;
  positionSide: string;
  quantity: number;
  entryPrice: number;
  unrealizedPnl: number;
  exchange: string;
}

/* ------------------------------------------------------------------ */
/*  Exchange badge colors                                              */
/* ------------------------------------------------------------------ */
const EXCHANGE_STYLES: Record<string, { bg: string; text: string; dot: string }> = {
  binance: { bg: "bg-yellow-500/10", text: "text-yellow-400", dot: "bg-yellow-400" },
  bybit: { bg: "bg-orange-500/10", text: "text-orange-400", dot: "bg-orange-400" },
  okx: { bg: "bg-slate-400/10", text: "text-slate-300", dot: "bg-slate-300" },
  kucoin: { bg: "bg-green-500/10", text: "text-green-400", dot: "bg-green-400" },
  bitget: { bg: "bg-blue-500/10", text: "text-blue-400", dot: "bg-blue-400" },
};

export default function PortfolioPage() {
  const { t } = useI18n();
  const [performance, setPerformance] = useState<PerformanceData | null>(null);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [exchanges, setExchanges] = useState<ExchangeConnection[]>([]);
  const [positions, setPositions] = useState<ExchangePosition[]>([]);

  // Fetch performance data
  useEffect(() => {
    const fetchPerformance = async () => {
      try {
        const data = await getPerformance(days);
        setPerformance(data);
      } catch (err) {
        console.error("Failed to fetch performance:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchPerformance();
  }, [days]);

  // Fetch connected exchanges + positions
  useEffect(() => {
    const fetchExchangeData = async () => {
      try {
        const [exchData, posData] = await Promise.allSettled([
          fetcher<ExchangeConnection[]>("/api/bot-deploy/exchange/list"),
          fetcher<{ positions?: ExchangePosition[] }>("/api/bot?action=positions"),
        ]);
        if (exchData.status === "fulfilled") setExchanges(exchData.value || []);
        if (posData.status === "fulfilled" && posData.value?.positions) {
          setPositions(posData.value.positions.filter((p) => Math.abs(p.quantity ?? 0) > 0));
        }
      } catch { /* silent */ }
    };
    fetchExchangeData();
  }, []);

  const latest = performance?.data?.length
    ? performance.data[performance.data.length - 1]
    : null;

  // Group positions by exchange for unified display
  const positionsByExchange = positions.reduce<Record<string, ExchangePosition[]>>((acc, p) => {
    const ex = p.exchange || "binance";
    if (!acc[ex]) acc[ex] = [];
    acc[ex].push(p);
    return acc;
  }, {});

  // Detect hedge pairs (same symbol, opposite sides)
  const hedgePairs = positions.reduce<{ long: ExchangePosition; short: ExchangePosition }[]>((acc, p) => {
    if (p.side === "BUY" || p.positionSide === "LONG") {
      const short = positions.find(
        (s) => s.symbol === p.symbol && (s.side === "SELL" || s.positionSide === "SHORT") && s !== p
      );
      if (short) acc.push({ long: p, short });
    }
    return acc;
  }, []);

  // Calculate total portfolio value across exchanges
  const totalBalance = exchanges.reduce((sum, ex) => sum + (ex.balance_snapshot ?? 0), 0);

  if (loading) {
    return (
      <div className="min-h-screen trading-grid-bg flex items-center justify-center" style={{ background: "var(--u2-trade-surface, #0a0a0f)" }}>
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 border-2 border-[#00f0ff]/40 border-t-[#00f0ff] rounded-full animate-spin" />
          <span className="text-[10px] text-slate-500 uppercase tracking-widest">{t("portfolio_loading")}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen trading-grid-bg text-white" style={{ background: "var(--u2-trade-surface, #0a0a0f)" }}>
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                {t("portfolio_overview").split(" ").length > 1 ? (
                  <>{t("portfolio_overview").split(" ")[0]} <span className="text-[#00f0ff]">{t("portfolio_overview").split(" ").slice(1).join(" ")}</span></>
                ) : (
                  <span className="text-[#00f0ff]">{t("portfolio_overview")}</span>
                )}
              </h1>
              {/* Live dot indicator */}
              <span className="flex items-center gap-1 text-[10px] text-[#00ff88]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00ff88] animate-live-dot" />
                Live
              </span>
            </div>
            <p className="text-[10px] text-slate-500 mt-0.5 uppercase tracking-wider">
              Unified multi-exchange portfolio
            </p>
          </div>
          <div className="flex gap-1.5">
            {[7, 30, 90, 365].map((d) => (
              <button
                key={d}
                onClick={() => { setDays(d); setLoading(true); }}
                className={`px-3 py-1.5 text-[10px] font-bold font-mono-nums rounded-lg border transition-all duration-150 ${
                  days === d
                    ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                    : "border-white/[0.06] bg-white/[0.03] text-slate-500 hover:text-slate-300 hover:border-white/[0.12]"
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>

        {/* Connected Exchanges Bar */}
        {exchanges.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {exchanges.map((ex) => {
              const style = EXCHANGE_STYLES[ex.exchange] || EXCHANGE_STYLES.binance;
              return (
                <div key={ex.id} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/[0.06] ${style.bg}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${ex.status === "active" ? `${style.dot} animate-live-dot` : "bg-slate-600"}`} />
                  <span className={`text-xs font-medium ${style.text}`}>
                    {ex.label || ex.exchange}
                  </span>
                  {ex.balance_snapshot != null && (
                    <span className="text-xs text-slate-400 font-mono tabular-nums">
                      ${ex.balance_snapshot.toLocaleString()}
                    </span>
                  )}
                  {ex.is_testnet && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#ffaa00]/10 text-[#ffaa00]">TEST</span>
                  )}
                </div>
              );
            })}
            {totalBalance > 0 && exchanges.length > 1 && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#00f0ff]/20 bg-[#00f0ff]/5">
                <span className="text-xs font-bold text-[#00f0ff]">Total</span>
                <span className="text-xs font-bold text-white font-mono tabular-nums">
                  ${totalBalance.toLocaleString()}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6" aria-live="polite">
          <StatBox label={t("portfolio_total_value")} value={latest ? `$${latest.total_value.toLocaleString()}` : totalBalance > 0 ? `$${totalBalance.toLocaleString()}` : "--"} />
          <StatBox
            label={t("portfolio_pnl")}
            value={latest ? `${(latest.total_pnl ?? 0) >= 0 ? "+" : ""}${(latest.total_pnl_pct ?? 0).toFixed(2)}%` : "--"}
            color={latest && (latest.total_pnl ?? 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}
          />
          <StatBox label={t("portfolio_win_rate")} value={latest?.win_rate != null ? `${(latest.win_rate * 100).toFixed(1)}%` : "--"} />
          <StatBox label={t("portfolio_sharpe_ratio")} value={latest?.sharpe_ratio != null ? latest.sharpe_ratio.toFixed(2) : "--"} />
        </div>

        {/* Equity Curve */}
        <div className={cn(tw.card, "p-4 mb-4")}>
          <h2 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">{t("portfolio_equity_curve")}</h2>
          <EquityCurveLarge data={performance?.data || []} />
        </div>

        {/* Hedge/Arbitrage Pairs */}
        {hedgePairs.length > 0 && (
          <div className={cn(tw.card, "p-4 mb-4")}>
            <div className="flex items-center gap-2 mb-3">
              <h2 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Hedge / Arbitrage Positions</h2>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#a855f7]/10 text-[#a855f7] border border-[#a855f7]/20">
                Delta-Neutral
              </span>
            </div>
            <div className="space-y-2">
              {hedgePairs.map((pair, i) => {
                const netPnl = (pair.long.unrealizedPnl ?? 0) + (pair.short.unrealizedPnl ?? 0);
                return (
                  <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-white">{pair.long.symbol}</span>
                      <span className="flex items-center gap-1">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#00ff88]/15 text-[#00ff88] font-bold">LONG</span>
                        <span className="text-[10px] text-slate-500">+</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#ff3366]/15 text-[#ff3366] font-bold">SHORT</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-xs tabular-nums">
                      <span className="text-slate-400">
                        Net: <span className={netPnl >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}>${netPnl.toFixed(2)}</span>
                      </span>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#a855f7] animate-live-dot" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Positions by Exchange */}
        {Object.keys(positionsByExchange).length > 0 && (
          <div className={cn(tw.card, "p-4 mb-4")}>
            <h2 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">
              Open Positions
            </h2>
            {Object.entries(positionsByExchange).map(([exchange, exPositions]) => {
              const style = EXCHANGE_STYLES[exchange] || EXCHANGE_STYLES.binance;
              return (
                <div key={exchange} className="mb-4 last:mb-0">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${style.dot} animate-live-dot`} />
                    <span className={`text-xs font-bold ${style.text} uppercase`}>{exchange}</span>
                    <span className="text-[10px] text-slate-500">{exPositions.length} positions</span>
                  </div>
                  <div className="space-y-1.5">
                    {exPositions.map((pos, i) => (
                      <div key={i} className="flex items-center justify-between p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-semibold text-white">{pos.symbol}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                            pos.side === "BUY" || pos.positionSide === "LONG"
                              ? "bg-[#00ff88]/15 text-[#00ff88]"
                              : "bg-[#ff3366]/15 text-[#ff3366]"
                          }`}>
                            {pos.positionSide || pos.side}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs tabular-nums">
                          <span className="text-slate-400">Qty: {Math.abs(pos.quantity).toFixed(4)}</span>
                          <span className="text-slate-400">Entry: ${pos.entryPrice?.toFixed(2)}</span>
                          <span className={(pos.unrealizedPnl ?? 0) >= 0 ? "text-[#00ff88] font-bold" : "text-[#ff3366] font-bold"}>
                            {(pos.unrealizedPnl ?? 0) >= 0 ? "+" : ""}${(pos.unrealizedPnl ?? 0).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Allocation + Exposure Section */}
        {latest && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div className={cn(tw.card, "p-4")}>
              <h2 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">{t("portfolio_allocation")}</h2>
              <div className="space-y-2">
                <AllocationBar label="USDT" percentage={75} color="bg-[#00f0ff]" />
                <AllocationBar label="BTC" percentage={15} color="bg-[#ffaa00]" />
                <AllocationBar label="ETH" percentage={7} color="bg-[#00ff88]" />
                <AllocationBar label="Other" percentage={3} color="bg-slate-600" />
              </div>
            </div>

            <div className={cn(tw.card, "p-4")}>
              <h2 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">{t("portfolio_exposure")}</h2>
              <div className="space-y-2">
                <ExposureBar label="BTC" current={18} max={25} />
                <ExposureBar label="ETH" current={12} max={25} />
                <ExposureBar label="SOL" current={5} max={25} />
              </div>
              <p className="text-[9px] text-slate-400 mt-3 font-mono-nums">Max per asset: 25%</p>
            </div>
          </div>
        )}

        {/* Max Drawdown */}
        {latest?.max_drawdown != null && (
          <div className={cn(tw.card, "p-4")}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">{t("portfolio_max_drawdown")}</span>
              <span className="text-sm font-bold text-[#ff3366] font-mono-nums">
                {(latest.max_drawdown * 100).toFixed(2)}%
              </span>
            </div>
            <div className="mt-2 w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#ff3366] transition-all duration-300"
                style={{ width: `${Math.min(latest.max_drawdown * 100 / 20 * 100, 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatBox({ label, value, color = "text-white" }: { label: string; value: string; color?: string }) {
  return (
    <div className={cn(tw.card, "p-3 hover:border-white/[0.12] transition-colors duration-150")}>
      <p className="text-[10px] text-slate-500 mb-1 uppercase tracking-wider font-medium">{label}</p>
      <p className={`text-lg font-bold font-mono-nums ${color}`}>{value}</p>
    </div>
  );
}

function AllocationBar({ label, percentage, color }: { label: string; percentage: number; color: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-[10px] text-slate-400 font-mono-nums w-12">{label}</span>
      <div className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden">
        <div
          className={`h-full rounded-full ${color} transition-all duration-300`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <span className="text-[10px] text-slate-400 font-mono-nums w-10 text-right">{percentage}%</span>
    </div>
  );
}

function ExposureBar({ label, current, max }: { label: string; current: number; max: number }) {
  const pct = (current / max) * 100;
  const isOverExposed = current > max * 0.8;
  return (
    <div className="flex items-center gap-3">
      <span className="text-[10px] text-slate-400 font-mono-nums w-12">{label}</span>
      <div className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden relative">
        <div
          className={`h-full rounded-full transition-all duration-300 ${isOverExposed ? "bg-[#ffaa00]" : "bg-[#00f0ff]"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={`text-[10px] font-mono-nums w-14 text-right ${isOverExposed ? "text-[#ffaa00]" : "text-slate-400"}`}>
        {current}%/{max}%
      </span>
    </div>
  );
}
