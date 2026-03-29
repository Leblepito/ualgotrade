"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import { claimDailyBonus, getWalletHistory } from "@/lib/api";
import type { Transaction } from "@/lib/types";
import GlobalProgress from "@/components/games/GlobalProgress";
import { checkAchievements, type AchievementWithState } from "@/lib/achievements";
import { getXPState } from "@/lib/xp";
import { SHOP_ITEMS, ownsItem, purchaseItem, type ShopItem } from "@/lib/shop";
import { vibrate } from "@/lib/touch";

const TX_LABELS: Record<string, string> = {
  signup_bonus: "Signup Bonus",
  daily_bonus: "Daily Bonus",
  bet_place: "Bet Placed",
  bet_win: "Bet Won",
  bet_loss: "Bet Lost",
  tournament_entry: "Tournament Entry",
  tournament_prize: "Tournament Prize",
  refund: "Refund",
  prediction_place: "Prediction Placed",
  prediction_win: "Prediction Won",
  prediction_loss: "Prediction Lost",
  xp_reward: "XP Reward",
  game_reward: "Game Reward",
};

const EARN_TYPES = new Set(["signup_bonus", "daily_bonus", "bet_win", "tournament_prize", "refund", "prediction_win", "xp_reward", "game_reward"]);
const SPEND_TYPES = new Set(["bet_place", "tournament_entry", "prediction_place"]);

export default function WalletPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const { data: wallet, refresh: refreshBalance } = useCoinBalance();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [bonusMsg, setBonusMsg] = useState<string | null>(null);
  const [bonusError, setBonusError] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [filter, setFilter] = useState<"all" | "earned" | "spent">("all");
  const [achievements, setAchievements] = useState<AchievementWithState[]>([]);
  const [shopMsg, setShopMsg] = useState<{ ok: boolean; msg: string } | null>(null);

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
    getWalletHistory(1, 100).then((r) => setTransactions(r.transactions)).catch(() => {});
  }, [me, wallet?.balance]);

  useEffect(() => {
    setAchievements(checkAchievements());
  }, []);

  const breakdown = useMemo(() => {
    const cats: Record<string, number> = {};
    for (const tx of transactions) {
      const label = TX_LABELS[tx.type] ?? tx.type;
      cats[label] = (cats[label] ?? 0) + tx.amount;
    }
    return Object.entries(cats)
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
      .map(([label, amount]) => ({ label, amount }));
  }, [transactions]);

  const filteredTx = useMemo(() => {
    if (filter === "all") return transactions;
    if (filter === "earned") return transactions.filter((tx) => EARN_TYPES.has(tx.type) || tx.amount > 0);
    return transactions.filter((tx) => SPEND_TYPES.has(tx.type) || tx.amount < 0);
  }, [transactions, filter]);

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

  const handlePurchase = async (item: ShopItem) => {
    const balance = wallet?.balance ?? 0;
    const result = await purchaseItem(
      item.id,
      balance,
      async (_amount: number) => {
        // Client-side shop — server balance syncs via refreshBalance
        // In production, this should call a /api/shop/purchase endpoint
        return true;
      },
    );
    vibrate(result.success ? 20 : 10);
    setShopMsg({ ok: result.success, msg: result.message });
    if (result.success) refreshBalance();
    setTimeout(() => setShopMsg(null), 3000);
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

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} coinBalance={wallet?.balance} onSignOut={handleSignOut} />

      <main className="flex-1">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
          {/* Balance Header */}
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 mb-6 animate-fade-in">
            <Link href="/" className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block">
              &larr; Back to Games
            </Link>
            <p className="text-xs uppercase tracking-[0.2em] text-yellow-400/80 mb-2">u2Coin Wallet <span className="text-slate-600 normal-case tracking-normal">(sanal para)</span></p>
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

          {/* Summary Cards */}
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

          {/* Earn/Spend Breakdown */}
          {breakdown.length > 0 && (
            <section className="glass-panel rounded-2xl p-4 sm:p-5 mb-6">
              <h2 className="text-lg font-semibold text-white mb-3">Category Breakdown</h2>
              <div className="space-y-2">
                {(() => {
                  const maxAbs = Math.max(...breakdown.map((c) => Math.abs(c.amount)));
                  return breakdown.map((cat) => {
                  const isPositive = cat.amount > 0;
                  const pct = maxAbs > 0 ? (Math.abs(cat.amount) / maxAbs) * 100 : 0;
                  return (
                    <div key={cat.label} className="flex items-center gap-3">
                      <span className="text-sm text-slate-300 w-36 shrink-0 truncate">{cat.label}</span>
                      <div className="flex-1 h-5 bg-slate-800/50 rounded-lg overflow-hidden">
                        <div
                          className={`h-full rounded-lg transition-all ${isPositive ? "bg-emerald-500/40" : "bg-rose-500/40"}`}
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        />
                      </div>
                      <span className={`text-sm font-semibold tabular-nums w-24 text-right ${isPositive ? "text-emerald-300" : "text-rose-300"}`}>
                        {isPositive ? "+" : ""}{cat.amount.toLocaleString()}
                      </span>
                    </div>
                  );
                });
                })()}
              </div>
            </section>
          )}

          {/* Cross-Game Progress */}
          <GlobalProgress coinBalance={wallet?.balance} />

          {/* Achievement Showcase */}
          {achievements.filter((a) => a.unlocked).length > 0 && (
            <section className="glass-panel rounded-2xl p-4 sm:p-5 mb-6">
              <h2 className="text-lg font-semibold text-white mb-3">Achievement Showcase</h2>
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                {achievements.filter((a) => a.unlocked).map((a) => (
                  <div key={a.id} className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-2 text-center" title={a.description}>
                    <span className="text-2xl block mb-1">{a.icon}</span>
                    <p className="text-[10px] text-slate-400 truncate">{a.name}</p>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-slate-600 mt-2">
                {achievements.filter((a) => a.unlocked).length}/{achievements.length} unlocked
              </p>
            </section>
          )}

          {/* u2Coin Shop */}
          <section className="glass-panel rounded-2xl p-4 sm:p-5 mb-6">
            <h2 className="text-lg font-semibold text-white mb-1">Shop</h2>
            <p className="text-xs text-slate-500 mb-3">Spend your u2Coin (sanal para) on cosmetic items</p>
            {shopMsg && (
              <p className={`text-sm mb-3 ${shopMsg.ok ? "text-emerald-300" : "text-rose-300"}`}>{shopMsg.msg}</p>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {SHOP_ITEMS.map((item) => {
                const owned = ownsItem(item.id);
                return (
                  <div key={item.id} className={`rounded-xl border p-3 ${owned ? "border-emerald-500/30 bg-emerald-500/5" : "border-white/[0.06] bg-white/[0.03]"}`}>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xl">{item.icon}</span>
                      <div>
                        <p className="text-sm font-semibold text-white">{item.name}</p>
                        <p className="text-[10px] text-slate-400">{item.description}</p>
                      </div>
                    </div>
                    {owned ? (
                      <span className="text-xs text-emerald-300 font-semibold">Owned</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handlePurchase(item)}
                        disabled={(wallet?.balance ?? 0) < item.cost}
                        className="w-full rounded-lg bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border border-yellow-500/30 px-3 py-1.5 text-xs font-bold text-yellow-300 hover:from-yellow-500/30 hover:to-orange-500/30 transition-colors disabled:opacity-40 min-h-[36px]"
                      >
                        {item.cost.toLocaleString()} u2Coin
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Transaction History */}
          <section className="glass-panel rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-white">Transaction History</h2>
              <div className="flex gap-1 p-1 rounded-xl bg-white/[0.02] border border-white/5">
                {(["all", "earned", "spent"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      filter === f
                        ? "bg-cyan-500/20 text-cyan-300"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {f === "all" ? "All" : f === "earned" ? "Earned" : "Spent"}
                  </button>
                ))}
              </div>
            </div>
            {filteredTx.length === 0 ? (
              <p className="text-sm text-slate-400">No transactions yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-[400px] overflow-y-auto">
                {filteredTx.map((tx, i) => (
                  <div key={i} className="flex items-center justify-between gap-3 rounded-xl bg-slate-800/40 border border-white/5 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${tx.amount > 0 ? "bg-emerald-400" : "bg-rose-400"}`} />
                      <span className="text-sm text-white">{TX_LABELS[tx.type] ?? tx.type}</span>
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
