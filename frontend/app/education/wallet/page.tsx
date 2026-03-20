"use client";

import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import CoinBalance from "@/components/education/wallet/CoinBalance";
import TransactionHistory from "@/components/education/wallet/TransactionHistory";
import XPtoCoinConverter from "@/components/education/wallet/XPtoCoinConverter";

const SAMPLE_TRANSACTIONS = [
  { date: "2026-03-20", amount: 150, source: "Lesson: Correlation Matrix", balanceAfter: 5150 },
  { date: "2026-03-20", amount: -200, source: "Arena Bet: BTC prediction", balanceAfter: 5000 },
  { date: "2026-03-19", amount: 320, source: "Arena Win: BTC prediction", balanceAfter: 5200 },
  { date: "2026-03-19", amount: 100, source: "Lesson: Risk & Reward", balanceAfter: 4880 },
  { date: "2026-03-18", amount: 50, source: "Daily Challenge", balanceAfter: 4780 },
  { date: "2026-03-18", amount: -150, source: "Arena Bet: SOL prediction", balanceAfter: 4730 },
  { date: "2026-03-17", amount: 270, source: "Arena Win: SOL prediction", balanceAfter: 4880 },
  { date: "2026-03-17", amount: 200, source: "XP Conversion", balanceAfter: 4610 },
];

export default function WalletPage() {
  const [xp] = useState(2400);

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <Navbar />
      <section className="max-w-4xl mx-auto px-6 py-12">
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ffaa00]/10 border border-[#ffaa00]/20 text-[#ffaa00] text-xs font-semibold mb-4">
            <span className="w-1.5 h-1.5 rounded-full bg-[#ffaa00] animate-pulse" />
            u2coin Wallet
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">My Wallet</h1>
          <p className="text-slate-400 text-sm">
            View your u2coin balance, convert XP, and track all transactions.
          </p>
        </div>

        <div className="space-y-8">
          <CoinBalance balance={5150} totalEarned={8200} totalSpent={3050} />

          <XPtoCoinConverter
            currentXP={xp}
            conversionRate={10}
            onConvert={() => {/* API call */}}
          />

          <TransactionHistory transactions={SAMPLE_TRANSACTIONS} />
        </div>
      </section>
    </main>
  );
}
