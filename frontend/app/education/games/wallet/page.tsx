"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { useUser } from "@/hooks/useUser";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import {
  claimDailyBonus,
  getWalletHistory,
  buyCoinStripe,
  buyCoinCrypto,
} from "@/lib/u2coin-api";
import type { Transaction, CoinPackage } from "@/lib/u2coin-types";

const COIN_PACKAGES: CoinPackage[] = [
  { id: "starter", name: "Starter", coinAmount: 1_000, priceCents: 499, priceUsd: 4.99 },
  { id: "popular", name: "Popular", coinAmount: 5_000, priceCents: 1999, priceUsd: 19.99 },
  { id: "value", name: "Value", coinAmount: 15_000, priceCents: 4999, priceUsd: 49.99 },
  { id: "mega", name: "Mega", coinAmount: 50_000, priceCents: 14999, priceUsd: 149.99 },
];
const CUSTOM_PRICE_PER_COIN = 0.005;

export default function WalletPage() {
  const { isLoading: authLoading, isLoggedIn } = useUser();
  const { data: wallet, refresh: refreshBalance } = useCoinBalance();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [bonusMsg, setBonusMsg] = useState<string | null>(null);
  const [bonusError, setBonusError] = useState(false);
  const [claiming, setClaiming] = useState(false);

  // Buy state
  const packages = COIN_PACKAGES;
  const customPrice = CUSTOM_PRICE_PER_COIN;
  const [selectedPkg, setSelectedPkg] = useState<string | null>(null);
  const [customAmount, setCustomAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"stripe" | "crypto">("stripe");
  const [buying, setBuying] = useState(false);
  const [buyError, setBuyError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoggedIn) return;
    getWalletHistory(1, 50)
      .then((r) => setTransactions(r.transactions))
      .catch(() => {});
  }, [isLoggedIn, wallet?.balance]);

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

  const handleBuy = async () => {
    setBuying(true);
    setBuyError(null);
    try {
      const body = selectedPkg
        ? { packageId: selectedPkg }
        : { coinAmount: parseInt(customAmount, 10) };

      if (!selectedPkg && (!customAmount || parseInt(customAmount, 10) < 100)) {
        setBuyError("Minimum purchase is 100 u2Coin.");
        setBuying(false);
        return;
      }

      if (paymentMethod === "stripe") {
        const res = await buyCoinStripe(body);
        window.location.href = res.url;
      } else {
        const res = await buyCoinCrypto(body);
        window.location.href = res.invoiceUrl;
      }
    } catch (err) {
      setBuyError(err instanceof Error ? err.message : "Purchase failed. Please try again.");
      setBuying(false);
    }
  };

  const selectedPackage = packages.find((p) => p.id === selectedPkg);
  const customCoinNum = parseInt(customAmount, 10) || 0;
  const displayCoinAmount = selectedPackage
    ? selectedPackage.coinAmount
    : customCoinNum;
  const displayFiatAmount = selectedPackage
    ? selectedPackage.priceUsd
    : customCoinNum * customPrice;

  const txTypeLabels: Record<string, string> = {
    signup_bonus: "Signup Bonus",
    daily_bonus: "Daily Bonus",
    bet_place: "Bet Placed",
    bet_win: "Bet Won",
    bet_loss: "Bet Lost",
    token_purchase: "Token Purchase",
    tournament_entry: "Tournament Entry",
    tournament_prize: "Tournament Prize",
    refund: "Refund",
  };

  return (
    <div className="min-h-screen bg-background text-white">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href="/education/games"
          className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white mb-6 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Trading Games
        </Link>

        {authLoading ? (
          <p className="text-slate-400 py-12 text-center">Loading...</p>
        ) : !isLoggedIn ? (
          <div className="text-center py-12">
            <p className="text-slate-300 mb-4">Please sign in to access your wallet.</p>
            <Link
              href="/education/games"
              className="text-[var(--u2-edu-accent)] hover:text-[var(--u2-edu-accent)]/80 underline"
            >
              Back to Games
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Wallet Header */}
            <section className="bg-gradient-to-br from-[#0d1117] to-yellow-950/10 border border-yellow-500/15 rounded-2xl p-5 sm:p-7 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-yellow-500/5 rounded-full blur-3xl pointer-events-none" />
              <div className="relative">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-2xl">💰</span>
                  <p className="text-xs uppercase tracking-[0.2em] text-yellow-400/80 font-bold">
                    u2Coin Wallet
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <p className="text-5xl sm:text-6xl font-black text-white tabular-nums">
                        {(wallet?.balance ?? 0).toLocaleString()}
                      </p>
                      <span className="text-lg text-yellow-400 font-bold">u2C</span>
                    </div>
                    <p className="text-sm text-slate-500 mt-1">Available Balance</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleClaimBonus}
                    disabled={claiming}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-yellow-500 to-orange-500 px-6 py-3.5 text-sm font-extrabold text-slate-950 hover:from-yellow-400 hover:to-orange-400 transition-all disabled:opacity-50 hover:scale-[1.02] active:scale-95 shadow-lg shadow-yellow-500/20"
                  >
                    <span className="text-base">🎁</span>
                    {claiming ? "Claiming..." : "Claim Daily Bonus (+500)"}
                  </button>
                </div>
                {bonusMsg && (
                  <div className={`mt-3 inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${bonusError ? "bg-rose-500/10 border border-rose-500/20 text-rose-300" : "bg-emerald-500/10 border border-emerald-500/20 text-emerald-300"}`}>
                    <span>{bonusError ? "⚠️" : "✅"}</span>
                    {bonusMsg}
                  </div>
                )}
              </div>
            </section>

            {/* Stats row */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gradient-to-br from-emerald-950/40 to-[#161b22]/40 border border-emerald-500/15 rounded-2xl p-5">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-base">📈</span>
                  <p className="text-xs text-slate-400 font-medium">Total Earned</p>
                </div>
                <p className="text-2xl font-bold text-emerald-300 tabular-nums">
                  {(wallet?.totalEarned ?? 0).toLocaleString()}
                  <span className="text-sm text-emerald-500 ml-1">u2C</span>
                </p>
              </div>
              <div className="bg-gradient-to-br from-rose-950/40 to-[#161b22]/40 border border-rose-500/15 rounded-2xl p-5">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-base">📉</span>
                  <p className="text-xs text-slate-400 font-medium">Total Spent</p>
                </div>
                <p className="text-2xl font-bold text-rose-300 tabular-nums">
                  {(wallet?.totalSpent ?? 0).toLocaleString()}
                  <span className="text-sm text-rose-500 ml-1">u2C</span>
                </p>
              </div>
            </div>

            {/* Buy u2Coin */}
            <section className="bg-[#0d1117] border border-white/[0.06] rounded-2xl p-5 sm:p-7">
              <h2 className="text-lg font-semibold text-white mb-4">Buy u2Coin</h2>

              {/* Package Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                {packages.map((pkg) => (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => {
                      setSelectedPkg(selectedPkg === pkg.id ? null : pkg.id);
                      setCustomAmount("");
                    }}
                    className={`relative rounded-xl border p-3 text-left transition-all ${
                      selectedPkg === pkg.id
                        ? "border-cyan-400 bg-cyan-950/40 ring-1 ring-cyan-400/30"
                        : "border-white/[0.06] bg-[#161b22]/40 hover:border-white/20"
                    }`}
                  >
                    {pkg.id === "popular" && (
                      <span className="absolute -top-2 right-2 bg-cyan-500 text-[10px] font-bold text-slate-950 px-2 py-0.5 rounded-full uppercase tracking-wider">
                        Popular
                      </span>
                    )}
                    <p className="text-xs text-slate-400 mb-1">{pkg.name}</p>
                    <p className="text-lg font-bold text-white tabular-nums">
                      {pkg.coinAmount.toLocaleString()}
                    </p>
                    <p className="text-xs text-slate-400">u2Coin</p>
                    <p className="text-sm font-semibold text-cyan-300 mt-2">
                      ${pkg.priceUsd.toFixed(2)}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      ${(pkg.priceCents / pkg.coinAmount / 100).toFixed(4)}/coin
                    </p>
                  </button>
                ))}
              </div>

              {/* Custom Amount */}
              <div className="mb-5">
                <label className="text-xs text-slate-400 mb-1.5 block">
                  Or enter custom amount (min 100, ${customPrice}/coin)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={100}
                    step={100}
                    placeholder="e.g. 3000"
                    value={customAmount}
                    onChange={(e) => {
                      setCustomAmount(e.target.value);
                      setSelectedPkg(null);
                    }}
                    className="flex-1 rounded-xl bg-[#161b22] border border-white/[0.06] px-4 py-2.5 text-white text-sm placeholder:text-slate-400 focus:outline-none focus:border-cyan-400/50"
                  />
                  {customCoinNum >= 100 && !selectedPkg && (
                    <span className="text-sm text-slate-300 whitespace-nowrap">
                      = ${(customCoinNum * customPrice).toFixed(2)}
                    </span>
                  )}
                </div>
              </div>

              {/* Payment Method */}
              <div className="mb-5">
                <p className="text-xs text-slate-400 mb-2">Payment Method</p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("stripe")}
                    className={`flex-1 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all ${
                      paymentMethod === "stripe"
                        ? "border-cyan-400 bg-cyan-950/40 text-white"
                        : "border-white/[0.06] bg-[#161b22]/40 text-slate-400 hover:text-white"
                    }`}
                  >
                    Credit Card
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("crypto")}
                    className={`flex-1 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all ${
                      paymentMethod === "crypto"
                        ? "border-cyan-400 bg-cyan-950/40 text-white"
                        : "border-white/[0.06] bg-[#161b22]/40 text-slate-400 hover:text-white"
                    }`}
                  >
                    USDT (TRC20)
                  </button>
                </div>
              </div>

              {/* Summary & Buy */}
              {(selectedPkg || customCoinNum >= 100) && (
                <div className="rounded-xl bg-[#161b22]/60 border border-white/[0.06] p-4 mb-4">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-400">You get</span>
                    <span className="text-white font-semibold tabular-nums">
                      {displayCoinAmount.toLocaleString()} u2Coin
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">You pay</span>
                    <span className="text-cyan-300 font-semibold tabular-nums">
                      ${displayFiatAmount.toFixed(2)} USD
                    </span>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleBuy}
                disabled={buying || (!selectedPkg && customCoinNum < 100)}
                className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 px-6 py-3 text-sm font-bold text-white hover:from-cyan-400 hover:to-blue-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {buying
                  ? "Redirecting..."
                  : `Buy ${displayCoinAmount > 0 ? displayCoinAmount.toLocaleString() + " " : ""}u2Coin`}
              </button>

              {buyError && (
                <p className="mt-3 text-sm text-rose-300">{buyError}</p>
              )}
            </section>

            {/* Transaction History */}
            <section className="bg-[#0d1117] border border-white/[0.06] rounded-2xl p-4 sm:p-5">
              <h2 className="text-lg font-semibold text-white mb-3">Transaction History</h2>
              {transactions.length === 0 ? (
                <p className="text-sm text-slate-400">No transactions yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-[400px] overflow-y-auto">
                  {transactions.map((tx, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-3 rounded-xl bg-[#161b22]/40 border border-white/[0.06] px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${tx.amount > 0 ? "bg-[#00ff88]" : "bg-[#ff3366]"}`}
                        />
                        <span className="text-sm text-white">
                          {txTypeLabels[tx.type] ?? tx.type}
                        </span>
                        {tx.description && (
                          <span className="text-xs text-slate-400 hidden sm:inline">
                            {tx.description}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`text-sm font-semibold tabular-nums ${tx.amount > 0 ? "text-emerald-300" : "text-rose-300"}`}
                        >
                          {tx.amount > 0 ? "+" : ""}
                          {tx.amount.toLocaleString()}
                        </span>
                        <span className="text-xs text-slate-400 tabular-nums w-20 text-right">
                          {new Date(tx.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
