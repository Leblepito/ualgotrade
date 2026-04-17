"use client";

import { useEffect, useRef } from "react";

import type { AIEngineStrategyBacktestResult } from "@/types/backtest";

export interface TradeLogEntry {
  entry_price: number;
  exit_price: number;
  side: "long" | "short" | string;
  pnl: number;
  pnl_pct: number;
  entry_time?: string;
  exit_time?: string;
}

export type BacktestResult = AIEngineStrategyBacktestResult & {
  equity_curve?: { i: number; equity: number }[] | { time: string; value: number }[];
  trade_log?: TradeLogEntry[] | AIEngineStrategyBacktestResult["trade_log"];
};

interface BacktestResultsPanelProps {
  backtestResult: BacktestResult;
}

function MetricCard({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3 hover:bg-white/[0.05] transition-colors">
      <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-lg font-bold font-mono-nums ${color || "text-white"}`}>{value}</p>
    </div>
  );
}

export default function BacktestResultsPanel({ backtestResult }: BacktestResultsPanelProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chartRef = useRef<any>(null);

  useEffect(() => {
    if (!chartContainerRef.current || !backtestResult.equity_curve?.length) return;

    let mounted = true;

    (async () => {
      const { createChart, ColorType, AreaSeries } = await import("lightweight-charts");
      if (!mounted || !chartContainerRef.current) return;

      // Clean up previous chart
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }

      const chart = createChart(chartContainerRef.current, {
        width: chartContainerRef.current.clientWidth,
        height: 250,
        layout: {
          background: { type: ColorType.Solid, color: "transparent" },
          textColor: "#64748b",
          fontSize: 11,
        },
        grid: {
          vertLines: { color: "rgba(255,255,255,0.03)" },
          horzLines: { color: "rgba(255,255,255,0.03)" },
        },
        rightPriceScale: {
          borderColor: "rgba(255,255,255,0.06)",
        },
        timeScale: {
          borderColor: "rgba(255,255,255,0.06)",
        },
      });

      const series = chart.addSeries(AreaSeries, {
        topColor: "rgba(0, 240, 255, 0.3)",
        bottomColor: "rgba(0, 240, 255, 0.02)",
        lineColor: "#00f0ff",
        lineWidth: 2,
      });

      const data = backtestResult.equity_curve!.map((pt) => ({
        time: ("time" in pt ? pt.time : String(pt.i)) as string,
        value: "value" in pt ? pt.value : pt.equity,
      }));

      series.setData(data);
      chart.timeScale().fitContent();
      chartRef.current = chart;

      const observer = new ResizeObserver(() => {
        if (chartContainerRef.current) {
          chart.applyOptions({ width: chartContainerRef.current.clientWidth });
        }
      });
      observer.observe(chartContainerRef.current);

      return () => observer.disconnect();
    })();

    return () => {
      mounted = false;
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [backtestResult.equity_curve]);

  const r = backtestResult;

  return (
    <div className="space-y-4">
      <h3 className="text-white font-display font-bold text-sm">Backtest Results</h3>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <MetricCard
          label="Total Return"
          value={`${(r.total_return ?? 0) >= 0 ? "+" : ""}${(r.total_return ?? 0).toFixed(2)}%`}
          color={(r.total_return ?? 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}
        />
        <MetricCard
          label="Sharpe Ratio"
          value={(r.sharpe_ratio ?? 0).toFixed(2)}
          color={(r.sharpe_ratio ?? 0) >= 1 ? "text-[#00ff88]" : (r.sharpe_ratio ?? 0) >= 0 ? "text-[#ffaa00]" : "text-[#ff3366]"}
        />
        <MetricCard
          label="Win Rate"
          value={`${((r.win_rate ?? 0) * 100).toFixed(1)}%`}
          color={(r.win_rate ?? 0) >= 0.5 ? "text-[#00ff88]" : "text-[#ffaa00]"}
        />
        <MetricCard
          label="Max Drawdown"
          value={`${(r.max_drawdown ?? 0).toFixed(2)}%`}
          color="text-[#ff3366]"
        />
        <MetricCard label="Total Trades" value={String(r.total_trades)} />
        <MetricCard
          label="Profit Factor"
          value={(r.profit_factor ?? 0).toFixed(2)}
          color={(r.profit_factor ?? 0) >= 1.5 ? "text-[#00ff88]" : (r.profit_factor ?? 0) >= 1 ? "text-[#ffaa00]" : "text-[#ff3366]"}
        />
      </div>

      {/* Equity Curve */}
      {backtestResult.equity_curve && backtestResult.equity_curve.length > 0 && (
        <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4">
          <p className="text-xs font-bold text-slate-400 mb-3">Equity Curve</p>
          <div ref={chartContainerRef} />
        </div>
      )}

      {/* Trade Log */}
      {backtestResult.trade_log && backtestResult.trade_log.length > 0 && (
        <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden">
          <div className="p-4 border-b border-white/[0.06]">
            <p className="text-xs font-bold text-slate-400">
              Trade Log ({backtestResult.trade_log.length} trades)
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  <th className="text-left text-slate-500 font-medium p-3">Entry</th>
                  <th className="text-left text-slate-500 font-medium p-3">Exit</th>
                  <th className="text-left text-slate-500 font-medium p-3">Side</th>
                  <th className="text-right text-slate-500 font-medium p-3">PnL</th>
                  <th className="text-right text-slate-500 font-medium p-3">PnL%</th>
                </tr>
              </thead>
              <tbody>
                {backtestResult.trade_log.map((trade, i) => (
                  <tr key={i} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                    <td className="p-3 text-slate-400 font-mono">{(trade.entry_price ?? 0).toFixed(2)}</td>
                    <td className="p-3 text-slate-400 font-mono">{(trade.exit_price ?? 0).toFixed(2)}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          trade.side === "long"
                            ? "bg-[#00ff88]/10 text-[#00ff88]"
                            : "bg-[#ff3366]/10 text-[#ff3366]"
                        }`}
                      >
                        {trade.side}
                      </span>
                    </td>
                    <td className={`p-3 text-right font-mono font-bold ${(trade.pnl ?? 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                      {(trade.pnl ?? 0) >= 0 ? "+" : ""}{(trade.pnl ?? 0).toFixed(2)}
                    </td>
                    <td className={`p-3 text-right font-mono ${(trade.pnl_pct ?? 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                      {(trade.pnl_pct ?? 0) >= 0 ? "+" : ""}{(trade.pnl_pct ?? 0).toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
