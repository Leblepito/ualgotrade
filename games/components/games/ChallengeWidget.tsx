"use client";

import { useEffect, useState } from "react";
import {
  getChallengesWithProgress,
  claimChallenge,
  getWeekTimeRemaining,
  type ChallengeWithProgress,
} from "@/lib/challenges";
import { vibrate } from "@/lib/touch";
import { useCoinBalance } from "@/hooks/useCoinBalance";

export default function ChallengeWidget() {
  const [challenges, setChallenges] = useState<ChallengeWithProgress[]>([]);
  const [timeLeft, setTimeLeft] = useState("");
  const [claimMsg, setClaimMsg] = useState<string | null>(null);
  const { refresh: refreshBalance } = useCoinBalance();

  useEffect(() => {
    setChallenges(getChallengesWithProgress());
    setTimeLeft(getWeekTimeRemaining());
    const interval = setInterval(() => {
      setTimeLeft(getWeekTimeRemaining());
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  const handleClaim = async (id: string) => {
    const result = claimChallenge(id);
    if (result.success) {
      vibrate(20);
      // TODO: call server /api/wallet/credit when backend API exists
      // For now, refresh balance to reflect any server-side changes
      refreshBalance();
      setClaimMsg(`+${result.reward} u2Coin claimed! (sanal para)`);
      setChallenges(getChallengesWithProgress());
      setTimeout(() => setClaimMsg(null), 3000);
    }
  };

  if (challenges.length === 0) return null;

  const completedCount = challenges.filter((c) => c.completed).length;

  return (
    <div className="glass-panel rounded-2xl p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-sm font-bold text-white">Weekly Challenges</h2>
          <p className="text-[10px] text-slate-500">{completedCount}/{challenges.length} completed</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-yellow-300 font-semibold">{timeLeft}</p>
          <p className="text-[10px] text-slate-500">until reset</p>
        </div>
      </div>

      {claimMsg && (
        <p className="text-xs text-emerald-300 mb-2 animate-fade-in">{claimMsg}</p>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        {challenges.map((c) => {
          const pct = c.target > 0 ? Math.min((c.progress / c.target) * 100, 100) : 0;

          return (
            <div
              key={c.id}
              className={`rounded-xl border p-3 ${
                c.claimed
                  ? "border-emerald-500/20 bg-emerald-500/5"
                  : c.completed
                    ? "border-yellow-500/20 bg-yellow-500/5"
                    : "border-white/[0.06] bg-white/[0.03]"
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg">{c.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{c.title}</p>
                  <p className="text-[10px] text-slate-400 truncate">{c.description}</p>
                </div>
                <span className="text-xs text-yellow-300 font-bold shrink-0">{c.reward}</span>
              </div>

              {/* Progress bar */}
              <div className="h-1.5 bg-slate-800/50 rounded-full overflow-hidden mb-1.5">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    c.completed ? "bg-gradient-to-r from-yellow-400 to-orange-500" : "bg-cyan-500/60"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-500 tabular-nums">{c.progress}/{c.target}</span>
                {c.claimed ? (
                  <span className="text-[10px] text-emerald-300">Claimed</span>
                ) : c.completed ? (
                  <button
                    type="button"
                    onClick={() => handleClaim(c.id)}
                    className="text-xs px-3 py-1.5 rounded-lg bg-yellow-500/20 text-yellow-300 font-bold hover:bg-yellow-500/30 transition-colors min-h-[44px] flex items-center"
                  >
                    Claim
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
