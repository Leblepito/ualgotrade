"use client";

import { useState, useCallback } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/Footer";
import { BacktestSettings } from "@/components/BacktestSettings";
import dynamic from "next/dynamic";
const BacktestResults = dynamic(
  () => import("@/components/BacktestResults").then((m) => m.BacktestResults),
  { loading: () => <div className="animate-pulse bg-white/[0.03] rounded-xl h-64" /> },
);
import type { BacktestResult, BacktestFormState, IndicatorInfo } from "@/types/backtest";
import { DEFAULT_FORM_STATE, formStateToRequest } from "@/types/backtest";
import { postAuthed } from "@/lib/auth";
import { useUser } from "@/hooks/useUser";
import { UpgradeModal } from "@/components/UpgradeModal";
import { useI18n } from "@/lib/i18n/useI18n";

interface CompareEntry {
  label: string;
  formState: BacktestFormState;
  result?: BacktestResult;
  running?: boolean;
  error?: string;
}

export default function BacktestClient() {
  const { t } = useI18n();
  const [formState, setFormState] = useState<BacktestFormState>(DEFAULT_FORM_STATE);
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [strategies, setStrategies] = useState<IndicatorInfo[]>([]);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [compareQueue, setCompareQueue] = useState<CompareEntry[]>([]);
  const [compareRunning, setCompareRunning] = useState(false);
  const { user } = useUser();

  const maxBacktestsPerDay = user?.maxBacktestsPerDay || 0;
  const canRunBacktest = maxBacktestsPerDay > 0;
  const backtestLimitText = canRunBacktest ? `Limit: ${maxBacktestsPerDay}/day` : "Pro/Premium required";

  const handleRunBacktest = useCallback(async () => {
    if (!canRunBacktest) {
      setUpgradeOpen(true);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      // SMC Efloud strategies → AI Engine (not .NET backend)
      if (formState.indicatorType?.startsWith("smc-")) {
        const params = formState.parameters ?? {};
        const res = await fetch("/api/smc-scanner", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            symbol: formState.symbol || "BTCUSDT",
            htf: params.htf || "1h",
            mtf: params.mtf || "15m",
            entry_tf: params.entry_tf || "5m",
            initial_balance: formState.initialWallet || 10000,
            position_size_pct: formState.positionSizePercent || 10,
            min_confluence: params.min_confluence || "50",
          }),
          signal: AbortSignal.timeout(120_000),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          throw new Error(
            errData?.message || errData?.error || `AI Engine servisi yanıt vermedi (${res.status})`
          );
        }
        const smcResult = await res.json();
        // Map AI Engine response to BacktestResult format
        setResult({
          initialBalance: smcResult.initial_balance,
          finalBalance: smcResult.final_balance,
          totalPnL: smcResult.total_pnl,
          totalPnLPercent: smcResult.total_pnl_pct,
          winRate: (smcResult.win_rate ?? 0) / 100,
          totalTrades: smcResult.total_trades,
          winningTrades: smcResult.wins,
          losingTrades: smcResult.losses,
          maxDrawdown: 0,
          maxDrawdownPercent: smcResult.max_drawdown_pct ?? 0,
          sharpeRatio: 0,
          profitFactor: smcResult.wins > 0 && smcResult.losses > 0 ? smcResult.wins / smcResult.losses : 0,
          averageWin: 0, averageLoss: 0, averageWinPercent: 0, averageLossPercent: 0,
          largestWin: 0, largestLoss: 0, totalFeesPaid: 0, averageHoldingPeriod: "",
          trades: (smcResult.trades ?? []).map((t: Record<string, unknown>, i: number) => ({
            id: i + 1, direction: t.direction as "LONG" | "SHORT",
            entryDate: String(t.timestamp ?? ""), entryPrice: Number(t.entry ?? 0),
            exitDate: "", exitPrice: 0, stopLoss: 0, takeProfit: 0,
            positionSize: 0, quantity: 0,
            pnL: Number(t.pnl ?? 0), pnLPercent: 0, fees: 0,
            exitReason: (t.result === "WIN" ? "TP" : "SL") as "TP" | "SL",
            balanceAfter: Number(t.balance ?? 0), signalSource: "SMC+Efloud",
            holdingPeriodMinutes: 0,
          })),
          equityCurve: (smcResult.trades ?? []).map((t: Record<string, unknown>, i: number) => ({
            timestamp: String(t.timestamp ?? ""), balance: Number(t.balance ?? 0), index: i,
          })),
          symbol: smcResult.symbol ?? formState.symbol ?? "BTCUSDT",
          timeframe: formState.timeframe || "1h",
          startDate: "", endDate: "",
          strategyUsed: `SMC + Efloud v2.1 (${smcResult.chain ?? ""})`,
        } as BacktestResult);
      } else {
        const request = formStateToRequest(formState);
        const data = await postAuthed<BacktestResult>("/api/Backtest/run", request);
        setResult(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("backtest.failed"));
      setResult(null);
    } finally {
      setIsLoading(false);
    }
  }, [canRunBacktest, formState]);

  const handleAddToCompare = useCallback(() => {
    if (!canRunBacktest) { setUpgradeOpen(true); return; }
    if (compareQueue.length >= 3) return;
    const label = `${formState.indicatorType ?? "Strategy"} ${compareQueue.length + 1}`;
    setCompareQueue((prev) => [...prev, { label, formState: { ...formState } }]);
  }, [canRunBacktest, compareQueue.length, formState]);

  const handleRunAll = useCallback(async () => {
    if (!canRunBacktest) { setUpgradeOpen(true); return; }
    setCompareRunning(true);
    setError(null);
    // Mark all as running
    setCompareQueue((prev) => prev.map((e) => ({ ...e, running: true, error: undefined })));
    // Run sequentially so each card updates individually
    for (let i = 0; i < compareQueue.length; i++) {
      const entry = compareQueue[i];
      try {
        const request = formStateToRequest(entry.formState);
        const data = await postAuthed<BacktestResult>("/api/Backtest/run", request);
        setCompareQueue((prev) =>
          prev.map((e, j) => j === i ? { ...e, result: data, running: false } : e)
        );
      } catch (err) {
        setCompareQueue((prev) =>
          prev.map((e, j) => j === i ? { ...e, running: false, error: err instanceof Error ? err.message : "Failed" } : e)
        );
      }
    }
    setCompareRunning(false);
  }, [canRunBacktest, compareQueue]);

  return (
    <div className="flex flex-col min-h-screen bg-[var(--u2-surface-base)] trading-grid-bg">
      <Navbar />

      <main className="flex-grow px-2 py-4 sm:px-4 md:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#00f0ff]/20 bg-[#00f0ff]/[0.03] px-3 py-1 text-[11px] font-semibold text-[#00f0ff] mb-3">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00f0ff] animate-pulse" />
                {t("backtest.badge")}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2 font-display">
                {t("backtest.title")}
              </h1>
              <p className="text-slate-400 text-sm sm:text-base">
                {t("backtest.subtitle")}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => { setCompareMode((v) => !v); setCompareQueue([]); }}
                className={`px-3 py-1.5 rounded text-xs font-bold font-display border transition-all ${
                  compareMode
                    ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                    : "hover:opacity-80"
                }`}
                style={!compareMode ? { borderColor: "var(--u2-border-subtle)", background: "var(--u2-surface-raised)", color: "var(--u2-text-muted)" } : undefined}
              >
                {compareMode ? t("backtest.exitCompare") : t("backtest.compareMode")}
              </button>
            </div>
          </div>

          {/* Compare Mode Banner */}
          {compareMode && (
            <div className="mb-5 rounded-lg border border-[#00f0ff]/20 bg-[#00f0ff]/[0.03] p-4">
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                <div className="flex-1">
                  <p className="text-xs font-bold text-[#00f0ff] font-display mb-1">
                    {t("backtest.compareTitle")}
                  </p>
                  <p className="text-[10px] text-slate-500 mb-3">
                    Configure a strategy, click &quot;Add to Queue&quot;, then change settings and add another. When ready, click &quot;Run All&quot;.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {compareQueue.map((entry, i) => (
                      <div key={i} className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border transition-all ${
                        entry.running ? "bg-[#ffaa00]/10 border-[#ffaa00]/30 animate-pulse"
                          : entry.error ? "bg-[#ff3366]/10 border-[#ff3366]/20"
                          : entry.result ? "bg-[#00ff88]/10 border-[#00ff88]/20"
                          : "bg-[#00f0ff]/10 border-[#00f0ff]/20"
                      }`}>
                        {entry.running && (
                          <span className="h-2.5 w-2.5 rounded-full border-2 border-[#ffaa00] border-t-transparent animate-spin shrink-0" />
                        )}
                        {entry.result && !entry.running && (
                          <span className="text-[#00ff88] text-[10px]">✓</span>
                        )}
                        {entry.error && (
                          <span className="text-[#ff3366] text-[10px]">!</span>
                        )}
                        <span className={`text-[10px] font-mono-nums font-bold ${
                          entry.running ? "text-[#ffaa00]" : entry.error ? "text-[#ff3366]" : entry.result ? "text-[#00ff88]" : "text-[#00f0ff]"
                        }`}>
                          {entry.label}
                        </span>
                        {entry.result && (
                          <span className={`text-[9px] font-mono-nums ml-0.5 ${(entry.result.totalPnLPercent ?? 0) >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                            {(entry.result.totalPnLPercent ?? 0) >= 0 ? "+" : ""}{(entry.result.totalPnLPercent ?? 0).toFixed(1)}%
                          </span>
                        )}
                        {entry.error && (
                          <span className="text-[9px] text-[#ff3366]/70 max-w-[100px] truncate" title={entry.error}>
                            {entry.error}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setCompareQueue((prev) => prev.filter((_, j) => j !== i))}
                          disabled={compareRunning}
                          className="text-slate-400 hover:text-[#ff3366] text-xs leading-none ml-1 disabled:opacity-30"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    {compareQueue.length === 0 && (
                      <span className="text-[10px] text-slate-400 italic">{t("backtest.queueEmpty")}</span>
                    )}
                  </div>
                  {compareRunning && (
                    <div className="mt-3">
                      <div className="flex items-center justify-between text-[10px] mb-1.5" style={{ color: "var(--u2-text-muted)" }}>
                        <span>{t("backtest.runningStrategies")}</span>
                        <span className="font-mono-nums">{compareQueue.filter((e) => e.result || e.error).length}/{compareQueue.length}</span>
                      </div>
                      <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#00f0ff] transition-all duration-500"
                          style={{ width: `${(compareQueue.filter((e) => e.result || e.error).length / compareQueue.length) * 100}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleAddToCompare}
                    disabled={compareQueue.length >= 3 || compareRunning}
                    className="px-3 py-1.5 rounded text-xs font-bold font-display border border-[#00f0ff]/30 text-[#00f0ff] hover:bg-[#00f0ff]/10 disabled:opacity-40 transition-all"
                  >
                    + Add ({compareQueue.length}/3)
                  </button>
                  {compareQueue.length >= 2 && (
                    <button
                      type="button"
                      onClick={handleRunAll}
                      disabled={compareRunning}
                      className="px-3 py-1.5 rounded text-xs font-bold font-display bg-[#00f0ff] text-black hover:bg-[#00d4e0] disabled:opacity-50 transition-all flex items-center gap-1.5"
                    >
                      {compareRunning && <span className="h-3 w-3 border-2 border-black/30 border-t-transparent rounded-full animate-spin" />}
                      {compareRunning ? t("backtest.running") : t("backtest.runAll")}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6">
            <div className="lg:col-span-4 xl:col-span-3">
              <BacktestSettings
                formState={formState}
                setFormState={setFormState}
                onRunBacktest={handleRunBacktest}
                isLoading={isLoading}
                strategies={strategies}
                setStrategies={setStrategies}
                canRunBacktest={canRunBacktest}
                backtestLimitText={backtestLimitText}
              />
            </div>

            <div className="lg:col-span-8 xl:col-span-9">
              {error && (
                <div className="mb-4 p-4 rounded-lg bg-[#ff3366]/10 border border-[#ff3366]/20 text-[#ff3366]">
                  <div className="flex items-center gap-2">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>{error}</span>
                  </div>
                </div>
              )}

              {!canRunBacktest ? (
                <div className="flex flex-col items-center justify-center h-96 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] px-6 text-center">
                  <div className="w-14 h-14 rounded-lg border border-[#00f0ff]/20 bg-[#00f0ff]/10 flex items-center justify-center text-[#00f0ff]">
                    <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11V7a4 4 0 00-8 0v4m0 0h8m-8 0v8a2 2 0 002 2h4a2 2 0 002-2v-8" />
                    </svg>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-[var(--u2-text-secondary)] font-display">{t("backtest.locked")}</h3>
                  <p className="mt-2 text-sm text-[var(--u2-text-muted)] max-w-md">
                    {t("backtest.lockedDesc")}
                  </p>
                  <button
                    type="button"
                    onClick={() => setUpgradeOpen(true)}
                    className="mt-5 rounded-lg bg-[#00f0ff] px-4 py-2.5 text-sm font-bold text-black font-display hover:bg-[#00f0ff]/80 transition-colors"
                  >
                    {t("backtest.seePlans")}
                  </button>
                </div>
              ) : isLoading ? (
                <div className="flex flex-col items-center justify-center h-96 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)]">
                  <div className="relative">
                    <div className="w-16 h-16 border-4 border-[#00f0ff]/20 rounded-full"></div>
                    <div className="absolute top-0 left-0 w-16 h-16 border-4 border-[#00f0ff] rounded-full border-t-transparent animate-spin"></div>
                  </div>
                  <p className="mt-4 text-[var(--u2-text-secondary)] font-display">{t("backtest.runningBacktest")}</p>
                  <p className="mt-1 text-[var(--u2-text-muted)] text-sm">{t("backtest.runningDesc")}</p>
                </div>
              ) : compareMode && compareQueue.some((e) => e.result) ? (
                <CompareTable entries={compareQueue} />
              ) : result ? (
                <BacktestResults result={result} />
              ) : (
                <div className="flex flex-col items-center justify-center h-96 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)]">
                  <svg className="w-16 h-16 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  <h3 className="mt-4 text-lg font-medium text-[var(--u2-text-secondary)] font-display">{t("backtest.noResults")}</h3>
                  <p className="mt-2 text-[var(--u2-text-muted)] text-sm text-center max-w-sm">
                    {t("backtest.noResultsDesc")}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />

      <UpgradeModal
        open={upgradeOpen}
        title={t("backtest.upgradeTitle")}
        description={t("backtest.upgradeDesc")}
        onClose={() => setUpgradeOpen(false)}
      />
    </div>
  );
}

/* ── Compare Table ─────────────────────────────────────────────────── */

function CompareTable({ entries }: { entries: CompareEntry[] }) {
  const { t } = useI18n();
  const withResults = entries.filter((e) => e.result);
  if (!withResults.length) return null;

  const metrics: { key: keyof BacktestResult; label: string; format: (v: number) => string; higher?: boolean }[] = [
    { key: "totalPnLPercent", label: "Total Return", format: (v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`, higher: true },
    { key: "winRate", label: "Win Rate", format: (v) => `${(v * 100).toFixed(1)}%`, higher: true },
    { key: "sharpeRatio", label: "Sharpe Ratio", format: (v) => v.toFixed(2), higher: true },
    { key: "profitFactor", label: "Profit Factor", format: (v) => v.toFixed(2), higher: true },
    { key: "maxDrawdownPercent", label: "Max Drawdown", format: (v) => `${v.toFixed(2)}%`, higher: false },
    { key: "totalTrades", label: "Total Trades", format: (v) => String(Math.round(v)) },
  ];

  return (
    <div className="rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--u2-border-subtle)]">
        <h3 className="text-sm font-bold font-display text-[var(--u2-text-primary)]">{t("backtest.comparison")}</h3>
        <p className="text-[10px] text-[var(--u2-text-muted)] mt-0.5">{t("backtest.comparedCount", { count: withResults.length })}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm" role="table" aria-label="Backtest comparison results">
          <thead>
            <tr className="border-b border-[var(--u2-border-subtle)]">
              <th className="text-left px-4 py-2.5 text-xs text-[var(--u2-text-muted)] font-medium font-display">Metric</th>
              {withResults.map((entry, i) => (
                <th key={i} className="text-right px-4 py-2.5 text-xs text-[#00f0ff] font-medium font-display">
                  {entry.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {metrics.map((metric) => {
              const values = withResults.map((e) => e.result![metric.key] as number);
              const best = metric.higher != null
                ? (metric.higher ? Math.max(...values) : Math.min(...values))
                : null;

              return (
                <tr key={metric.key} className="border-b border-[var(--u2-border-subtle)] last:border-0 hover:bg-[#00f0ff]/[0.01]">
                  <td className="px-4 py-2 text-[var(--u2-text-muted)] text-xs font-display font-medium">{metric.label}</td>
                  {withResults.map((entry, i) => {
                    const v = entry.result![metric.key] as number;
                    const isBest = best != null && v === best;
                    const isReturn = metric.key === "totalPnLPercent";
                    const isDD = metric.key === "maxDrawdownPercent";
                    return (
                      <td key={i} className={`px-4 py-2 text-right font-mono-nums text-xs font-bold ${
                        isBest ? "text-[#00ff88]" : isReturn ? (v >= 0 ? "text-[#00ff88]" : "text-[#ff3366]") : isDD ? "text-[#ff3366]" : "text-[var(--u2-text-primary)]"
                      }`}>
                        {metric.format(v)}
                        {isBest && <span className="ml-1 text-[8px]">★</span>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
