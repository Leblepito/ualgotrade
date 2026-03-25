"use client";

import { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n/context";
import { Navbar } from "@/components/layout/Navbar";
import PredictionCard from "@/components/education/arena/PredictionCard";
import BetSlip from "@/components/education/arena/BetSlip";
import ArenaLeaderboard from "@/components/education/arena/ArenaLeaderboard";
import BetResult from "@/components/education/arena/BetResult";
import RateLimitBadge from "@/components/shared/RateLimitBadge";
import { useCoinBalance } from "@/hooks/useCoinBalance";

const INITIAL_PREDICTIONS = [
  { id: "1", coinSymbol: "BTC", question: "Will BTC be above $100,000 by end of this week?", yesOdds: 62, noOdds: 38, poolSize: 12500, durationMs: 3 * 60 * 60 * 1000, endTime: 0 },
  { id: "2", coinSymbol: "ETH", question: "Will ETH break $4,000 in the next 24 hours?", yesOdds: 45, noOdds: 55, poolSize: 8200, durationMs: 24 * 60 * 60 * 1000, endTime: 0 },
  { id: "3", coinSymbol: "SOL", question: "Will SOL outperform BTC this week?", yesOdds: 55, noOdds: 45, poolSize: 5400, durationMs: 5 * 24 * 60 * 60 * 1000, endTime: 0 },
  { id: "4", coinSymbol: "XRP", question: "Will XRP reach $3 by end of month?", yesOdds: 28, noOdds: 72, poolSize: 3100, durationMs: 10 * 24 * 60 * 60 * 1000, endTime: 0 },
];

// MY_BETS loaded from API — empty until user places bets

export default function ArenaPage() {
  const [activeBet, setActiveBet] = useState<{ id: string; side: "yes" | "no" } | null>(null);
  const [predictions, setPredictions] = useState(INITIAL_PREDICTIONS);
  const [myBets, setMyBets] = useState<{ won: boolean; amount: number; coinSymbol: string; question: string }[]>([]);
  const { data: coinData } = useCoinBalance();
  const { t } = useI18n();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration-safe: must run client-side only
    setPredictions(prev => prev.map(p => ({ ...p, endTime: Date.now() + p.durationMs })));
    // Load user's recent bets from API
    fetch("/api/education/my-bets?limit=4")
      .then(r => r.ok ? r.json() : [])
      .then(data => setMyBets(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  const handleBet = (id: string, side: "yes" | "no") => {
    setActiveBet({ id, side });
  };

  const prediction = activeBet
    ? predictions.find((p) => p.id === activeBet.id)
    : null;

  return (
    <main className="min-h-screen bg-background text-white">
      <Navbar />
      <section className="max-w-6xl mx-auto px-6 py-12">
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--u2-edu-warm)]/10 border border-[var(--u2-edu-warm)]/25 text-[var(--u2-edu-warm)] text-xs font-semibold mb-4">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--u2-edu-warm)] animate-pulse" />
            Prediction Arena
          </div>
          <h1 className="font-display text-3xl font-bold text-white mb-2">Prediction Arena</h1>
          <p className="text-slate-400 text-sm">
            Predict crypto price movements and compete with other traders using u2coin. No real money involved.
          </p>
          <div className="mt-3">
            <RateLimitBadge used={1} total={3} action="predictions" />
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Predictions Grid */}
          <div className="lg:col-span-2 space-y-6">
            <h2 className="text-lg font-bold text-white">Active Predictions</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {predictions.map((pred) => (
                <PredictionCard key={pred.id} {...pred} onBet={handleBet} />
              ))}
            </div>

            {/* Bet Slip */}
            {activeBet && prediction && (
              <BetSlip
                side={activeBet.side}
                odds={activeBet.side === "yes" ? prediction.yesOdds : prediction.noOdds}
                balance={coinData?.balance ?? 0}
                onConfirm={() => setActiveBet(null)}
                onCancel={() => setActiveBet(null)}
              />
            )}

            {/* My Bets */}
            <div>
              <h2 className="text-lg font-bold text-white mb-3">My Recent Bets</h2>
              {myBets.length === 0 ? (
                <div className="rounded-xl bg-card border border-white/[0.08] p-6 text-center">
                  <p className="text-sm text-slate-500">No bets yet. Place your first prediction above!</p>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3">
                  {myBets.map((bet, i) => (
                    <BetResult key={i} {...bet} />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Leaderboard Sidebar */}
          <div>
            <ArenaLeaderboard />
          </div>
        </div>

        {/* Legal Disclaimer */}
        <div className="mt-12 rounded-xl bg-[var(--u2-edu-warm)]/5 border border-[var(--u2-edu-warm)]/10 p-4 text-center">
          <p className="text-xs text-[var(--u2-edu-warm)]/70">
            {t("arena_disclaimer")}
          </p>
        </div>
      </section>
    </main>
  );
}
