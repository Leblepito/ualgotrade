"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import { claimDailyBonus, getWalletHistory } from "@/lib/api";
import type { Transaction } from "@/lib/types";

export default function WalletPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const { data: wallet, refresh: refreshBalance } = useCoinBalance();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [bonusMsg, setBonusMsg] = useState<string | null>(null);
  const [bonusError, setBonusError] = useState(false);
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const account = await getMe();
        setMe(account);
      } catch {
        setMe(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!me) return;
    getWalletHistory(1, 50).then((r) => setTransactions(r.transactions)).catch(() => {});
  }, [me, wallet?.balance]);

  const handleClaimBonus = async () => {
    setClaiming(true);
    setBonusMsg(null);
    try {
      const result = await claimDailyBonus();
      setBonusMsg(result.message);
      setBonusError(!result.message.includes("claimed!"));
      await refreshBalance();
    } catch (err) {
      setBonusMsg(err instanceof Error ? err.message : "Failed to claim bonus.");
      setBonusError(true);
    } finally {
      setClaiming(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    setMe(null);
  };

  const userLabel = me?.displayName || me?.email || null;

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteNav userLabel={null} />
        <main className="flex-1 flex items-center justify-center">
          <p className="text-slate-400">Loading...</p>
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (!me) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteNav userLabel={null} />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <p className="text-slate-300 mb-4">Please sign in to access your wallet.</p>
            <Link href="/" className="text-cyan-400 hover:text-cyan-300 underline">Go to Home</Link>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const txTypeLabels: Record<string, string> = {
    signup_bonus: "Signup Bonus",
    daily_bonus: "Daily Bonus",
    bet_place: "Bet Placed",
    bet_win: "Bet Won",
    bet_loss: "Bet Lost",
    tournament_entry: "Tournament Entry",
    tournament_prize: "Tournament Prize",
    refund: "Refund",
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} coinBalance={wallet?.balance} onSignOut={handleSignOut} />

      <main className="flex-1">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 mb-6 animate-fade-in">
            <p className="text-xs uppercase tracking-[0.2em] text-yellow-400/80 mb-2">u2Coin Wallet</p>
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
              <div>
                <p className="text-4xl sm:text-5xl font-bold text-white tabular-nums">
                  {(wallet?.balance ?? 0).toLocaleString()}
                </p>
                <p className="text-sm text-slate-400 mt-1">u2Coin Balance</p>
              </div>
              <button
                type="button"
                onClick={handleClaimBonus}
                disabled={claiming}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-yellow-500 to-orange-500 px-5 py-3 text-sm font-bold text-slate-950 hover:from-yellow-400 hover:to-orange-400 transition-colors disabled:opacity-50"
              >
                {claiming ? "Claiming..." : "Claim Daily Bonus (+500)"}
              </button>
            </div>
            {bonusMsg && (
              <p className={`mt-3 text-sm ${bonusError ? "text-rose-300" : "text-emerald-300"}`}>{bonusMsg}</p>
            )}
          </section>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="glass-card rounded-2xl p-4">
              <p className="text-xs text-slate-400 mb-1">Total Earned</p>
              <p className="text-xl font-bold text-emerald-300 tabular-nums">{(wallet?.totalEarned ?? 0).toLocaleString()}</p>
            </div>
            <div className="glass-card rounded-2xl p-4">
              <p className="text-xs text-slate-400 mb-1">Total Spent</p>
              <p className="text-xl font-bold text-rose-300 tabular-nums">{(wallet?.totalSpent ?? 0).toLocaleString()}</p>
            </div>
          </div>

          <section className="glass-panel rounded-2xl p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-white mb-3">Transaction History</h2>
            {transactions.length === 0 ? (
              <p className="text-sm text-slate-400">No transactions yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-[400px] overflow-y-auto">
                {transactions.map((tx, i) => (
                  <div key={i} className="flex items-center justify-between gap-3 rounded-xl bg-slate-800/40 border border-white/5 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${tx.amount > 0 ? "bg-emerald-400" : "bg-rose-400"}`} />
                      <span className="text-sm text-white">{txTypeLabels[tx.type] ?? tx.type}</span>
                      {tx.description && <span className="text-xs text-slate-500 hidden sm:inline">{tx.description}</span>}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-sm font-semibold tabular-nums ${tx.amount > 0 ? "text-emerald-300" : "text-rose-300"}`}>
                        {tx.amount > 0 ? "+" : ""}{tx.amount.toLocaleString()}
                      </span>
                      <span className="text-xs text-slate-500 tabular-nums w-20 text-right">
                        {new Date(tx.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
