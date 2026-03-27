"use client";

 
import "katex/dist/katex.min.css";
import { useState, useMemo } from "react";
import { Navbar } from "@/components/layout/Navbar";
import EfficientFrontier from "@/components/education/academy/EfficientFrontier";
import MathFormula from "@/components/education/MathFormula";
import Link from "next/link";

const QUIZ = [
  {
    q: "The Efficient Frontier shows the best possible:",
    options: ["Win rate", "Risk-return tradeoff", "Leverage ratio", "Entry timing"],
    answer: 1,
    explanation: "The Efficient Frontier traces all portfolios that achieve the maximum expected return for a given level of risk. Points below the frontier are suboptimal — you could get the same return with less risk.",
  },
  {
    q: "Adding uncorrelated assets to a concentrated position generally:",
    options: ["Increases risk", "Reduces risk without proportionally reducing return", "Has no effect on risk", "Doubles expected return"],
    answer: 1,
    explanation: "Diversification reduces unsystematic (idiosyncratic) risk without a proportional reduction in expected return. This is the 'free lunch' of finance — the core insight of Modern Portfolio Theory.",
  },
];

// Allocation data (mock)
const ALLOCATIONS = [
  { symbol: "BTC", pct: 40, color: "#ffaa00", risk: "High", rationale: "Largest cap, most liquid, digital gold narrative" },
  { symbol: "ETH", pct: 25, color: "#627eea", risk: "High", rationale: "Programmable layer-1, DeFi + ETF flows" },
  { symbol: "SOL", pct: 15, color: "#00ffaa", risk: "Very High", rationale: "High-beta growth exposure, ecosystem momentum" },
  { symbol: "Stables", pct: 20, color: "#64748b", risk: "None", rationale: "Dry powder, volatility buffer, yield via DeFi" },
];

// Simple donut chart using conic-gradient
function AllocationDonut() {
  const [hovered, setHovered] = useState<string | null>(null);
  const hoveredItem = ALLOCATIONS.find((a) => a.symbol === hovered);

  // Build conic-gradient stops
  const stops = useMemo(() =>
    ALLOCATIONS.reduce<Array<typeof ALLOCATIONS[number] & { start: number; end: number }>>((acc, a) => {
      const start = acc.length > 0 ? acc[acc.length - 1].end : 0;
      acc.push({ ...a, start, end: start + a.pct });
      return acc;
    }, []),
  []);

  const gradient = stops.map((s) => `${s.color} ${s.start}% ${s.end}%`).join(", ");

  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
      <h3 className="text-sm font-bold text-white mb-4">Sample Balanced Crypto Portfolio</h3>
      <div className="flex flex-col sm:flex-row items-center gap-6">
        {/* Donut */}
        <div className="relative shrink-0 w-36 h-36">
          <div
            className="w-36 h-36 rounded-full"
            style={{ background: `conic-gradient(${gradient})` }}
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <div
              className="w-20 h-20 rounded-full bg-slate-950 flex flex-col items-center justify-center"
            >
              {hoveredItem ? (
                <>
                  <div className="text-sm font-bold text-white">{hoveredItem.pct}%</div>
                  <div className="text-[9px] text-slate-400">{hoveredItem.symbol}</div>
                </>
              ) : (
                <div className="text-[10px] text-slate-500 text-center px-1">Hover slice</div>
              )}
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="flex-1 w-full space-y-2">
          {ALLOCATIONS.map((a) => (
            <button
              key={a.symbol}
              type="button"
              onMouseEnter={() => setHovered(a.symbol)}
              onMouseLeave={() => setHovered(null)}
              className="w-full flex items-center gap-3 rounded-lg p-2.5 transition-all hover:bg-white/[0.03] text-left"
            >
              <div className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: a.color }} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">{a.symbol}</span>
                  <span className="text-xs font-mono text-[#00f0ff]">{a.pct}%</span>
                </div>
                <p className="text-[10px] text-slate-500 truncate">{a.rationale}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] px-2 py-2">
          <div className="text-sm font-bold text-[#ff3366]">80%</div>
          <div className="text-[9px] text-slate-500">High-risk</div>
        </div>
        <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] px-2 py-2">
          <div className="text-sm font-bold text-slate-300">20%</div>
          <div className="text-[9px] text-slate-500">Stablecoins</div>
        </div>
        <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] px-2 py-2">
          <div className="text-sm font-bold text-[#00f0ff]">4</div>
          <div className="text-[9px] text-slate-500">Assets</div>
        </div>
      </div>
    </div>
  );
}

// Position sizer
function PositionSizer() {
  const [account, setAccount] = useState(10000);
  const [riskPct, setRiskPct] = useState(2);
  const [entry, setEntry] = useState(50000);
  const [stopLoss, setStopLoss] = useState(49000);

  const riskAmount = (account * riskPct) / 100;
  const distance = Math.abs(entry - stopLoss);
  const size = distance > 0 ? riskAmount / distance : 0;
  const notional = size * entry;
  const positionPct = account > 0 ? (notional / account) * 100 : 0;

  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-5 space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <label className="block">
          <span className="text-[10px] text-slate-500 block mb-1">Account ($)</span>
          <input
            type="number"
            min={100}
            value={account}
            onChange={(e) => setAccount(Math.max(100, Number(e.target.value)))}
            className="w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-2 py-1.5 text-xs text-white focus:border-[#00f0ff]/50 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-[10px] text-slate-500 block mb-1">Risk % (max 2%)</span>
          <input
            type="number"
            min={0.1}
            max={10}
            step={0.1}
            value={riskPct}
            onChange={(e) => setRiskPct(Math.min(10, Math.max(0.1, Number(e.target.value))))}
            className={`w-full rounded-lg bg-white/[0.03] border px-2 py-1.5 text-xs text-white focus:outline-none ${
              riskPct > 2 ? "border-[#ff3366]/50 focus:border-[#ff3366]/70" : "border-white/[0.06] focus:border-[#00f0ff]/50"
            }`}
          />
        </label>
        <label className="block">
          <span className="text-[10px] text-slate-500 block mb-1">Entry Price ($)</span>
          <input
            type="number"
            min={1}
            value={entry}
            onChange={(e) => setEntry(Math.max(1, Number(e.target.value)))}
            className="w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-2 py-1.5 text-xs text-white focus:border-[#00f0ff]/50 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-[10px] text-slate-500 block mb-1">Stop Loss ($)</span>
          <input
            type="number"
            min={1}
            value={stopLoss}
            onChange={(e) => setStopLoss(Math.max(1, Number(e.target.value)))}
            className="w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-2 py-1.5 text-xs text-white focus:border-[#ff3366]/50 focus:outline-none"
          />
        </label>
      </div>

      {riskPct > 2 && (
        <div className="rounded-lg bg-[#ff3366]/5 border border-[#ff3366]/20 px-3 py-2 text-xs text-[#ff3366]">
          Risk exceeds 2% rule. Maximum recommended per-trade risk is 2% of account.
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-3 text-center">
          <div className="text-base font-bold font-mono text-[#ff3366]">${riskAmount.toFixed(2)}</div>
          <div className="text-[10px] text-slate-500">Max Risk ($)</div>
        </div>
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-3 text-center">
          <div className="text-base font-bold font-mono text-[#00f0ff]">${distance.toFixed(2)}</div>
          <div className="text-[10px] text-slate-500">SL Distance</div>
        </div>
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-3 text-center">
          <div className="text-base font-bold font-mono text-white">{size.toFixed(4)}</div>
          <div className="text-[10px] text-slate-500">Position Size</div>
        </div>
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-3 text-center">
          <div className={`text-base font-bold font-mono ${positionPct > 25 ? "text-[#ff3366]" : "text-[#00ff88]"}`}>
            {positionPct.toFixed(1)}%
          </div>
          <div className="text-[10px] text-slate-500">of Account</div>
        </div>
      </div>

      {positionPct > 25 && (
        <div className="rounded-lg bg-[#ff3366]/5 border border-[#ff3366]/20 px-3 py-2 text-xs text-[#ff3366]">
          Position exceeds 25% account exposure limit. Reduce risk % or tighten stop loss.
        </div>
      )}
    </div>
  );
}

export default function PortfolioLesson() {
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [showResults, setShowResults] = useState(false);
  const [lessonDone, setLessonDone] = useState(false);
  const correctCount = QUIZ.filter((q, i) => quizAnswers[i] === q.answer).length;

  return (
    <main className="min-h-screen bg-background text-white">
      <Navbar />
      <section className="max-w-4xl mx-auto px-6 py-12">
        <Link href="/education/academy" className="text-xs text-slate-500 hover:text-slate-300 mb-4 inline-block">
          &larr; Back to Academy
        </Link>

        <div className="flex items-center gap-3 mb-2">
          <span className="px-2.5 py-0.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-400 text-[10px] font-semibold uppercase tracking-wide">
            Advanced
          </span>
          <span className="text-xs text-slate-500">+250 XP</span>
        </div>

        <h1 className="font-display text-2xl font-bold text-white mb-2">Portfolio Construction</h1>
        <p className="text-slate-400 text-sm mb-8">
          Learn Modern Portfolio Theory (MPT), position sizing, and allocation rules. Building a portfolio is not just
          picking good assets — it is about combining them in the right proportions to maximize risk-adjusted returns.
        </p>

        <div className="space-y-10">
          {/* Section 1: MPT */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
            <h2 className="text-lg font-bold text-white mb-3">Modern Portfolio Theory</h2>
            <p className="text-sm text-slate-400 mb-4">
              Harry Markowitz (1952) showed that by combining assets with different correlations, you can achieve better
              risk-adjusted returns than holding any single asset. The key insight is that portfolio variance depends
              not only on individual asset risks, but also on how they co-vary.
            </p>

            <MathFormula
              label="Portfolio Expected Return"
              formula="E(R_p) = \sum_{i=1}^{n} w_i \cdot E(R_i)"
            />
            <MathFormula
              label="Portfolio Variance"
              formula="\sigma_p^2 = \mathbf{w}^T \Sigma \mathbf{w} = \sum_i \sum_j w_i w_j \sigma_{ij}"
            />
            <MathFormula
              label="Sharpe Ratio"
              formula="SR = \frac{E(R_p) - R_f}{\sigma_p}"
            />

            <p className="text-xs text-slate-500 mt-3">
              Where <span className="text-slate-300 font-mono">w</span> = weight vector, <span className="text-slate-300 font-mono">Σ</span> = covariance
              matrix, <span className="text-slate-300 font-mono">R_f</span> = risk-free rate.
              The goal is to maximize Sharpe Ratio — return per unit of risk.
            </p>
          </div>

          {/* Section 2: Position Sizing */}
          <div>
            <h2 className="text-lg font-bold text-white mb-3">Position Sizing Rules</h2>
            <p className="text-sm text-slate-400 mb-4">
              Never size positions based on conviction alone. Use the formula below to determine how many units to buy
              given your account size, risk tolerance, and the distance to your stop-loss.
            </p>

            <MathFormula
              label="Position Size"
              formula="\text{Size} = \frac{\text{Account} \times \text{Risk\%}}{|\text{Entry} - \text{SL}|}"
            />

            <div className="mt-4 grid sm:grid-cols-3 gap-3 mb-5">
              <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-4">
                <div className="text-xs font-semibold text-[#00ff88] mb-1">Max risk / trade</div>
                <div className="text-xl font-bold text-white">2%</div>
                <div className="text-[10px] text-slate-500 mt-1">
                  At 2% risk you can survive 50 consecutive losses before wiping out — gives time to identify and fix problems.
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-4">
                <div className="text-xs font-semibold text-[#ffaa00] mb-1">Max exposure / asset</div>
                <div className="text-xl font-bold text-white">25%</div>
                <div className="text-[10px] text-slate-500 mt-1">
                  No single asset should exceed 25% of portfolio — concentration risk can overwhelm diversification benefits.
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-4">
                <div className="text-xs font-semibold text-[#ff3366] mb-1">Kill switch drawdown</div>
                <div className="text-xl font-bold text-white">15%</div>
                <div className="text-[10px] text-slate-500 mt-1">
                  If portfolio drops 15% from peak, halt all new positions, review strategy. Prevents catastrophic loss.
                </div>
              </div>
            </div>

            <PositionSizer />
          </div>

          {/* Section 3: Sample Allocation */}
          <div>
            <h2 className="text-lg font-bold text-white mb-3">Sample Portfolio Allocation</h2>
            <p className="text-sm text-slate-400 mb-4">
              A balanced crypto portfolio should include assets with different risk profiles and correlations, plus a
              stablecoin buffer to capture volatility opportunities and reduce drawdowns.
            </p>
            <AllocationDonut />
          </div>

          {/* Section 4: Efficient Frontier */}
          <div>
            <h2 className="text-lg font-bold text-white mb-1">Interactive Efficient Frontier</h2>
            <p className="text-xs text-slate-400 mb-4">
              Select coins to see how your portfolio positions on the risk-return chart. The dashed curve is the
              Efficient Frontier — your portfolio should aim to sit as close to it as possible.
            </p>
            <EfficientFrontier />
          </div>

          {/* Section 5: Diversification Tiers */}
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
            <h2 className="text-base font-bold text-white mb-4">Diversification Tiers</h2>
            <div className="space-y-3">
              {[
                { tier: "1. Asset Class", example: "Crypto, Stocks, Bonds, Commodities, Cash", effect: "Reduces macro regime risk", color: "text-[#00f0ff]" },
                { tier: "2. Within Crypto", example: "Large-cap (BTC/ETH), mid-cap (SOL/BNB), stables", effect: "Reduces sector concentration", color: "text-[#00ff88]" },
                { tier: "3. Strategy", example: "Trend following, mean reversion, DCA, arbitrage", effect: "Reduces drawdown via uncorrelated strategy returns", color: "text-[#ffaa00]" },
                { tier: "4. Time", example: "Spot holds + short-term trades + long-term DCA", effect: "Reduces timing risk", color: "text-violet-400" },
              ].map((t) => (
                <div key={t.tier} className="rounded-lg bg-white/[0.02] border border-white/[0.04] p-3">
                  <div className="flex items-start gap-3">
                    <span className={`text-xs font-bold shrink-0 ${t.color}`}>{t.tier}</span>
                    <div>
                      <div className="text-xs text-slate-300">{t.example}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{t.effect}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quiz */}
          <div>
            <h2 className="text-lg font-bold text-white mb-3">Quiz</h2>
            <div className="space-y-4">
              {QUIZ.map((q, qi) => (
                <div key={qi} className="rounded-xl bg-white/[0.02] border border-white/[0.08] p-4">
                  <p className="text-sm text-white mb-3">
                    <span className="text-[#00f0ff] font-mono font-bold mr-2">Q{qi + 1}.</span>
                    {q.q}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {q.options.map((opt, oi) => (
                      <button
                        key={oi}
                        type="button"
                        onClick={() => !showResults && setQuizAnswers({ ...quizAnswers, [qi]: oi })}
                        className={`text-xs px-3 py-2 rounded-lg border transition-all text-left ${
                          quizAnswers[qi] === oi
                            ? showResults
                              ? oi === q.answer
                                ? "border-[#00ff88]/50 bg-[#00ff88]/10 text-[#00ff88]"
                                : "border-[#ff3366]/50 bg-[#ff3366]/10 text-[#ff3366]"
                              : "border-[#00f0ff]/50 bg-[#00f0ff]/10 text-[#00f0ff]"
                            : showResults && oi === q.answer
                              ? "border-[#00ff88]/30 bg-[#00ff88]/5 text-[#00ff88]"
                              : "border-white/[0.08] bg-white/[0.02] text-slate-300 hover:bg-white/[0.05]"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {showResults && (
                    <p className="text-xs text-slate-500 mt-3 border-t border-white/[0.05] pt-2">
                      {q.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-4 pb-8">
            {!showResults ? (
              <button
                type="button"
                onClick={() => setShowResults(true)}
                disabled={Object.keys(quizAnswers).length < QUIZ.length}
                className="rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0080ff] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity disabled:opacity-40"
              >
                Check Answers
              </button>
            ) : (
              <div className="text-sm text-slate-300">
                Score:{" "}
                <span className={`font-bold ${correctCount === QUIZ.length ? "text-[#00ff88]" : correctCount > 0 ? "text-[#ffaa00]" : "text-[#ff3366]"}`}>
                  {correctCount}/{QUIZ.length}
                </span>
                {correctCount === QUIZ.length && (
                  <span className="ml-2 text-[#00ff88] text-xs">Perfect score!</span>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => setLessonDone(true)}
              className={`rounded-xl border px-6 py-2.5 text-sm font-semibold transition-colors ${
                lessonDone
                  ? "border-[#00ff88]/50 bg-[#00ff88]/10 text-[#00ff88]"
                  : "border-[#00ff88]/30 bg-[#00ff88]/5 text-[#00ff88] hover:bg-[#00ff88]/15"
              }`}
            >
              {lessonDone ? "Completed (+250 XP)" : "Complete Lesson (+250 XP)"}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
