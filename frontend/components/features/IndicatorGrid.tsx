"use client";

import { ScrollReveal } from "@/components/shared/ScrollReveal";

interface Indicator {
  name: string;
  emoji: string;
  description: string;
  tier: "Free" | "Pro";
}

const INDICATORS: Indicator[] = [
  { name: "RSI", emoji: "📊", description: "Relative Strength Index — overbought/oversold detection", tier: "Free" },
  { name: "MACD", emoji: "📈", description: "Moving Average Convergence Divergence — trend momentum", tier: "Free" },
  { name: "Bollinger Bands", emoji: "📉", description: "Volatility bands with squeeze detection", tier: "Free" },
  { name: "Elliott Wave", emoji: "🌊", description: "Automatic wave counting with invalidation rules", tier: "Pro" },
  { name: "SMC / OB", emoji: "🧱", description: "Order blocks, FVG, market structure breaks", tier: "Pro" },
  { name: "Fibonacci", emoji: "🔢", description: "Auto retracement & extension levels on swings", tier: "Free" },
  { name: "ATR", emoji: "📏", description: "Average True Range for dynamic SL/TP placement", tier: "Free" },
  { name: "VWAP", emoji: "⚖️", description: "Volume-weighted average price for intraday levels", tier: "Pro" },
  { name: "Support / Resistance", emoji: "🛡️", description: "Auto-detected horizontal and dynamic levels", tier: "Free" },
  { name: "Ichimoku Cloud", emoji: "☁️", description: "Multi-component trend and momentum system", tier: "Pro" },
  { name: "Stochastic", emoji: "🎯", description: "Momentum oscillator for reversal timing", tier: "Free" },
  { name: "Volume Profile", emoji: "📊", description: "Price levels by traded volume — POC, VAH, VAL", tier: "Pro" },
];

export function IndicatorGrid() {
  return (
    <section className="py-24 px-4" style={{ background: "rgba(255,255,255,0.005)" }}>
      <div className="max-w-6xl mx-auto">
        <ScrollReveal>
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-4 uppercase tracking-[0.2em]">
              Indicators
            </div>
            <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight">
              50+ Professional <span className="text-[#00f0ff]">Indicators</span>
            </h2>
            <p className="mt-3 text-sm text-slate-400 max-w-lg mx-auto">
              From classic oscillators to advanced Smart Money Concepts. All rendered on our interactive chart workbench.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {INDICATORS.map((ind, i) => (
            <ScrollReveal key={ind.name} delay={i * 50}>
              <div className="group relative rounded-xl border border-white/[0.06] bg-white/[0.03] p-4 hover:border-white/[0.14] hover:scale-[1.02] hover:shadow-lg hover:shadow-[#00f0ff]/[0.03] transition-all duration-200 h-full">
                <div className="flex items-start justify-between mb-2">
                  <span className="text-xl">{ind.emoji}</span>
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                    ind.tier === "Free"
                      ? "bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20"
                      : "bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20"
                  }`}>
                    {ind.tier}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white mb-1">{ind.name}</h3>
                <p className="text-[11px] text-slate-500 leading-relaxed">{ind.description}</p>
              </div>
            </ScrollReveal>
          ))}
        </div>

        <ScrollReveal delay={300}>
          <p className="text-center text-[11px] text-slate-400 mt-6">
            + 38 more indicators available in the chart workbench
          </p>
        </ScrollReveal>
      </div>
    </section>
  );
}
