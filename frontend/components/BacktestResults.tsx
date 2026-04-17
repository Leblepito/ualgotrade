"use client";

import { useState } from "react";
import type { BacktestResult } from "@/types/backtest";
import { formatCurrency, formatPercent } from "@/types/backtest";
import { EquityChart } from "@/components/EquityChart";
import { TradeTable } from "@/components/TradeTable";

/* ── Grade helpers ─────────────────────────────────────── */

type Grade = "A" | "B" | "C" | "D" | "F";
type Verdict = "DEPLOY" | "PAPER_TRADE" | "OPTIMIZE" | "REJECT";

function computeGrade(result: BacktestResult): { grade: Grade; verdict: Verdict } {
  const { totalTrades, sharpeRatio, profitFactor, maxDrawdownPercent, winRate } = result;
  if ((totalTrades ?? 0) < 5) return { grade: "F", verdict: "REJECT" };
  let score = 0;
  const sharpe = sharpeRatio ?? 0;
  const pf = profitFactor ?? 0;
  const dd = maxDrawdownPercent ?? 0;
  const wr = (winRate ?? 0) * 100; // winRate is 0-1 in BacktestResult
  if (sharpe >= 2.0) score += 3; else if (sharpe >= 1.5) score += 2; else if (sharpe >= 1.0) score += 1;
  if (pf >= 2.0) score += 3; else if (pf >= 1.5) score += 2; else if (pf >= 1.0) score += 1;
  if (dd <= 10) score += 2; else if (dd <= 20) score += 1;
  if (wr >= 60) score += 2; else if (wr >= 50) score += 1;
  if (score >= 8) return { grade: "A", verdict: "DEPLOY" };
  if (score >= 6) return { grade: "B", verdict: "PAPER_TRADE" };
  if (score >= 4) return { grade: "C", verdict: "OPTIMIZE" };
  if (score >= 2) return { grade: "D", verdict: "OPTIMIZE" };
  return { grade: "F", verdict: "REJECT" };
}

const GRADE_STYLE: Record<Grade, string> = {
  A: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  B: "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
  C: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  D: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  F: "bg-rose-500/15 text-rose-400 border-rose-500/30",
};

const VERDICT_STYLE: Record<Verdict, string> = {
  DEPLOY:      "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  PAPER_TRADE: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  OPTIMIZE:    "bg-amber-500/10 text-amber-400 border-amber-500/20",
  REJECT:      "bg-rose-500/10 text-rose-400 border-rose-500/20",
};

interface BacktestResultsProps {
  result: BacktestResult;
}

type TabId = "overview" | "trades" | "equity";

export function BacktestResults({ result }: BacktestResultsProps) {
  const [activeTab, setActiveTab] = useState<TabId>("overview");

  const isProfitable = result.totalPnL >= 0;
  const { grade, verdict } = computeGrade(result);

  const tabs: { id: TabId; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "equity", label: "Equity Curve" },
    { id: "trades", label: `Trades (${result.totalTrades})` },
  ];

  return (
    <div className="rounded-lg border border-white/[0.06] bg-[#0d1117] overflow-hidden">
      <div className="px-4 py-4 border-b border-white/[0.06] bg-white/[0.02]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* Grade badge */}
            <div className={`flex items-center justify-center w-12 h-12 rounded-xl border-2 text-2xl font-black shrink-0 ${GRADE_STYLE[grade]}`}>
              {grade}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <h2 className="font-semibold text-white font-display">Backtest Results</h2>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${VERDICT_STYLE[verdict]}`}>
                  {verdict.replace("_", " ")}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono-nums">
                {result.symbol} | {result.timeframe} | {result.strategyUsed}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-xs text-slate-400 font-display">Final Balance</div>
              <div className="text-lg font-bold text-white font-mono-nums">{formatCurrency(result.finalBalance)}</div>
            </div>
            <div className={`px-3 py-1.5 rounded-lg ${isProfitable ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>
              <div className="text-xs opacity-80 font-display">P&L</div>
              <div className="font-bold font-mono-nums">{formatPercent(result.totalPnLPercent)}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="border-b border-white/[0.06]">
        <div className="flex">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-sm font-medium transition-colors relative font-display ${
                activeTab === tab.id
                  ? "text-[#00f0ff]"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {tab.label}
              {activeTab === tab.id && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00f0ff]" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4">
        {activeTab === "overview" && <OverviewTab result={result} />}
        {activeTab === "equity" && <EquityChart equityCurve={result.equityCurve} />}
        {activeTab === "trades" && <TradeTable trades={result.trades} />}
      </div>
    </div>
  );
}

function OverviewTab({ result }: { result: BacktestResult }) {
  const isProfitable = result.totalPnL >= 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        <MetricCard
          label="Total P&L"
          value={formatCurrency(result.totalPnL)}
          subValue={formatPercent(result.totalPnLPercent)}
          positive={isProfitable}
        />
        <MetricCard
          label="Win Rate"
          value={`${(result.winRate ?? 0).toFixed(1)}%`}
          subValue={`${result.winningTrades}W / ${result.losingTrades}L`}
          positive={(result.winRate ?? 0) >= 50}
        />
        <MetricCard
          label="Profit Factor"
          value={(result.profitFactor ?? 0).toFixed(2)}
          subValue="Gross Profit / Gross Loss"
          positive={(result.profitFactor ?? 0) >= 1}
        />
        <MetricCard
          label="Max Drawdown"
          value={formatCurrency(result.maxDrawdown)}
          subValue={`${(result.maxDrawdownPercent ?? 0).toFixed(2)}%`}
          positive={false}
          isNegativeMetric
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
          <h3 className="text-sm font-medium text-slate-400 mb-3 font-display">Trading Statistics</h3>
          <div className="space-y-2.5">
            <StatRow label="Total Trades" value={result.totalTrades.toString()} />
            <StatRow label="Winning Trades" value={result.winningTrades.toString()} valueColor="text-[#00ff88]" />
            <StatRow label="Losing Trades" value={result.losingTrades.toString()} valueColor="text-[#ff3366]" />
            <StatRow label="Avg. Holding Period" value={result.averageHoldingPeriod} />
            <StatRow label="Total Fees Paid" value={formatCurrency(result.totalFeesPaid)} />
          </div>
        </div>

        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
          <h3 className="text-sm font-medium text-slate-400 mb-3 font-display">Win/Loss Analysis</h3>
          <div className="space-y-2.5">
            <StatRow label="Average Win" value={formatCurrency(result.averageWin)} valueColor="text-[#00ff88]" />
            <StatRow label="Average Loss" value={formatCurrency(result.averageLoss)} valueColor="text-[#ff3366]" />
            <StatRow label="Largest Win" value={formatCurrency(result.largestWin)} valueColor="text-[#00ff88]" />
            <StatRow label="Largest Loss" value={formatCurrency(result.largestLoss)} valueColor="text-[#ff3366]" />
            <StatRow label="Sharpe Ratio" value={(result.sharpeRatio ?? 0).toFixed(2)} />
            <StatRow label="Sortino Ratio" value="—" />
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
        <h3 className="text-sm font-medium text-slate-400 mb-3 font-display">Trade Distribution</h3>
        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400 font-display">Win Rate</span>
              <span className="text-slate-400 font-mono-nums">{(result.winRate ?? 0).toFixed(1)}%</span>
            </div>
            <div className="h-3 bg-[#0d1117] rounded-full overflow-hidden flex">
              <div
                className="h-full bg-[#00ff88]"
                style={{ width: `${result.winRate ?? 0}%` }}
              />
              <div
                className="h-full bg-[#ff3366]"
                style={{ width: `${100 - (result.winRate ?? 0)}%` }}
              />
            </div>
            <div className="flex justify-between text-xs mt-1">
              <span className="text-[#00ff88] font-mono-nums">{result.winningTrades} wins</span>
              <span className="text-[#ff3366] font-mono-nums">{result.losingTrades} losses</span>
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.06]">
            <div className="text-xs text-slate-400 mb-2 font-display">Exit Reasons</div>
            <div className="flex gap-4">
              {["TP", "SL", "Signal", "EndOfData"].map((reason) => {
                const count = result.trades.filter((t) => t.exitReason === reason).length;
                if (count === 0) return null;
                return (
                  <div key={reason} className="text-center">
                    <div className="text-lg font-semibold text-white font-mono-nums">{count}</div>
                    <div className="text-xs text-slate-400 font-display">{reason}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  subValue,
  positive,
  isNegativeMetric = false,
}: {
  label: string;
  value: string;
  subValue: string;
  positive: boolean;
  isNegativeMetric?: boolean;
}) {
  const colorClass = isNegativeMetric
    ? "text-[#ff3366]"
    : positive
    ? "text-[#00ff88]"
    : "text-[#ff3366]";

  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
      <div className="text-xs text-slate-400 mb-1 font-display">{label}</div>
      <div className={`text-lg font-bold font-mono-nums ${colorClass}`}>{value}</div>
      <div className="text-xs text-slate-400 mt-0.5 font-mono-nums">{subValue}</div>
    </div>
  );
}

function StatRow({
  label,
  value,
  valueColor = "text-white",
}: {
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-sm text-slate-400">{label}</span>
      <span className={`text-sm font-medium font-mono-nums ${valueColor}`}>{value}</span>
    </div>
  );
}
