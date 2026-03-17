"use client";

import { useEffect, useState, useCallback } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/Footer";
import { BacktestSettings } from "@/components/BacktestSettings";
import { BacktestResults } from "@/components/BacktestResults";
import type { BacktestResult, BacktestFormState, IndicatorInfo } from "@/types/backtest";
import { DEFAULT_FORM_STATE, formStateToRequest } from "@/types/backtest";
import { postAuthed } from "@/lib/auth";
import { useUser } from "@/hooks/useUser";
import { UpgradeModal } from "@/components/UpgradeModal";
import { apiBaseUrl } from "@/lib/publicEnv";

export default function BacktestClient() {
  const [formState, setFormState] = useState<BacktestFormState>(DEFAULT_FORM_STATE);
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [strategies, setStrategies] = useState<IndicatorInfo[]>([]);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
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
      const request = formStateToRequest(formState);
      const data = await postAuthed<BacktestResult>("/api/Backtest/run", request);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      setResult(null);
    } finally {
      setIsLoading(false);
    }
  }, [canRunBacktest, formState]);

  return (
    <div className="flex flex-col min-h-screen bg-[var(--u2-surface-base)] bot-grid-bg">
      <Navbar />

      <main className="flex-grow px-2 py-4 sm:px-4 md:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-bold text-[var(--u2-text-primary)] mb-2 font-display">
              Backtest Engine
            </h1>
            <p className="text-[var(--u2-text-secondary)] text-sm sm:text-base">
              Test your trading strategies with historical data. Configure parameters and analyze performance.
            </p>
          </div>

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
                  <h3 className="mt-4 text-lg font-semibold text-[var(--u2-text-secondary)] font-display">Backtest is locked</h3>
                  <p className="mt-2 text-sm text-[var(--u2-text-muted)] max-w-md">
                    Backtests are available on Pro/Premium plans. Upgrade to unlock runs and higher daily limits.
                  </p>
                  <button
                    type="button"
                    onClick={() => setUpgradeOpen(true)}
                    className="mt-5 rounded-lg bg-[#00f0ff] px-4 py-2.5 text-sm font-bold text-black font-display hover:bg-[#00f0ff]/80 transition-colors"
                  >
                    See plans
                  </button>
                </div>
              ) : isLoading ? (
                <div className="flex flex-col items-center justify-center h-96 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)]">
                  <div className="relative">
                    <div className="w-16 h-16 border-4 border-[#00f0ff]/20 rounded-full"></div>
                    <div className="absolute top-0 left-0 w-16 h-16 border-4 border-[#00f0ff] rounded-full border-t-transparent animate-spin"></div>
                  </div>
                  <p className="mt-4 text-[var(--u2-text-secondary)] font-display">Running backtest...</p>
                  <p className="mt-1 text-[var(--u2-text-muted)] text-sm">This may take a few moments</p>
                </div>
              ) : result ? (
                <BacktestResults result={result} />
              ) : (
                <div className="flex flex-col items-center justify-center h-96 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)]">
                  <svg className="w-16 h-16 text-slate-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  <h3 className="mt-4 text-lg font-medium text-[var(--u2-text-secondary)] font-display">No Backtest Results</h3>
                  <p className="mt-2 text-[var(--u2-text-muted)] text-sm text-center max-w-sm">
                    Configure your backtest parameters on the left and click &quot;Run Backtest&quot; to see results.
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
        title="Unlock Backtests"
        description="Backtests are a Pro/Premium feature. Upgrade to access daily backtest runs and keep your research workflow fast."
        onClose={() => setUpgradeOpen(false)}
      />
    </div>
  );
}
