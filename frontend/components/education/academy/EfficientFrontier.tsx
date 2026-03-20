"use client";

import { useState } from "react";

interface CoinData {
  symbol: string;
  expectedReturn: number;
  risk: number;
  color: string;
}

const COINS: CoinData[] = [
  { symbol: "BTC", expectedReturn: 65, risk: 45, color: "#ffaa00" },
  { symbol: "ETH", expectedReturn: 80, risk: 60, color: "#627eea" },
  { symbol: "SOL", expectedReturn: 120, risk: 85, color: "#00ffaa" },
  { symbol: "BNB", expectedReturn: 40, risk: 35, color: "#f3ba2f" },
  { symbol: "XRP", expectedReturn: 55, risk: 70, color: "#0080ff" },
];

const PORTFOLIOS = [
  { label: "Conservative", risk: 30, ret: 35, color: "#00ff88" },
  { label: "Balanced", risk: 48, ret: 58, color: "#00f0ff" },
  { label: "Aggressive", risk: 72, ret: 95, color: "#ff3366" },
];

export default function EfficientFrontier() {
  const [selectedCoins, setSelectedCoins] = useState<string[]>(["BTC", "ETH"]);

  const toggleCoin = (sym: string) => {
    setSelectedCoins((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  };

  const selected = COINS.filter((c) => selectedCoins.includes(c.symbol));
  const portfolioRisk = selected.length > 0
    ? selected.reduce((s, c) => s + c.risk, 0) / selected.length * 0.85
    : 0;
  const portfolioReturn = selected.length > 0
    ? selected.reduce((s, c) => s + c.expectedReturn, 0) / selected.length
    : 0;

  const maxRisk = 100;
  const maxReturn = 140;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 mb-4">
        {COINS.map((coin) => (
          <button
            key={coin.symbol}
            type="button"
            onClick={() => toggleCoin(coin.symbol)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
              selectedCoins.includes(coin.symbol)
                ? "border-[#00f0ff]/50 bg-[#00f0ff]/10 text-[#00f0ff]"
                : "border-white/[0.06] bg-white/[0.02] text-slate-400"
            }`}
          >
            {coin.symbol}
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
        <div className="relative h-56">
          {/* Y axis label */}
          <div className="absolute -left-1 top-0 bottom-0 flex flex-col justify-between text-[9px] text-slate-600">
            <span>{maxReturn}%</span>
            <span>{Math.round(maxReturn / 2)}%</span>
            <span>0%</span>
          </div>
          {/* X axis label */}
          <div className="absolute left-8 right-0 bottom-0 flex justify-between text-[9px] text-slate-600 translate-y-4">
            <span>0%</span>
            <span>{Math.round(maxRisk / 2)}%</span>
            <span>{maxRisk}%</span>
          </div>

          <div className="absolute left-8 top-0 right-0 bottom-4">
            {/* Grid */}
            <div className="absolute inset-0 border-l border-b border-white/[0.06]" />
            <div className="absolute top-1/2 left-0 right-0 border-t border-white/[0.03]" />
            <div className="absolute left-1/2 top-0 bottom-0 border-l border-white/[0.03]" />

            {/* Efficient frontier curve (approximation) */}
            <svg className="absolute inset-0 w-full h-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path
                d="M 15 85 Q 30 30, 50 25 Q 70 20, 90 15"
                fill="none"
                stroke="#00f0ff"
                strokeWidth="0.5"
                strokeDasharray="2 2"
                opacity="0.4"
              />
            </svg>

            {/* Portfolio presets */}
            {PORTFOLIOS.map((p) => (
              <div
                key={p.label}
                className="absolute w-2 h-2 rounded-full opacity-40"
                style={{
                  left: `${(p.risk / maxRisk) * 100}%`,
                  bottom: `${(p.ret / maxReturn) * 100}%`,
                  backgroundColor: p.color,
                }}
                title={`${p.label}: Risk ${p.risk}%, Return ${p.ret}%`}
              />
            ))}

            {/* Individual coins */}
            {COINS.map((coin) => (
              <div
                key={coin.symbol}
                className={`absolute w-3 h-3 rounded-full flex items-center justify-center transition-all ${
                  selectedCoins.includes(coin.symbol) ? "scale-125" : "opacity-40"
                }`}
                style={{
                  left: `${(coin.risk / maxRisk) * 100}%`,
                  bottom: `${(coin.expectedReturn / maxReturn) * 100}%`,
                  backgroundColor: coin.color,
                  transform: `translate(-50%, 50%)`,
                }}
                title={`${coin.symbol}: Risk ${coin.risk}%, Return ${coin.expectedReturn}%`}
              />
            ))}

            {/* User portfolio */}
            {selected.length > 0 && (
              <div
                className="absolute w-4 h-4 rounded-full bg-white border-2 border-[#00f0ff] shadow-lg shadow-[#00f0ff]/30 transition-all duration-300"
                style={{
                  left: `${(portfolioRisk / maxRisk) * 100}%`,
                  bottom: `${(portfolioReturn / maxReturn) * 100}%`,
                  transform: `translate(-50%, 50%)`,
                }}
                title={`Your Portfolio: Risk ${portfolioRisk.toFixed(1)}%, Return ${portfolioReturn.toFixed(1)}%`}
              />
            )}
          </div>
        </div>
      </div>

      {selected.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
            <div className="text-lg font-bold text-[#00f0ff]">{portfolioReturn.toFixed(1)}%</div>
            <div className="text-[10px] text-slate-500">Expected Return</div>
          </div>
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
            <div className="text-lg font-bold text-[#ffaa00]">{portfolioRisk.toFixed(1)}%</div>
            <div className="text-[10px] text-slate-500">Portfolio Risk</div>
          </div>
        </div>
      )}
    </div>
  );
}
