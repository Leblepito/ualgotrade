"use client";

import { useEffect, useRef, useState } from "react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import QuizEngine from "@/components/QuizEngine";
import type { Question } from "@/components/QuizEngine";
import DrWaveChat, { type DrWaveChatRef } from "@/components/DrWaveChat";
import { getMe, signOut, type MeResult } from "@/lib/auth";

const LESSONS = [
  {
    title: "Elliott Wave + SMC Scanning",
    content: `The u2Algo bot uses two complementary analysis frameworks simultaneously: **Elliott Wave (EW)** and **Smart Money Concepts (SMC)**. Running both at once provides structural confluence that single-framework bots cannot achieve.

**Elliott Wave — Identifying Market Structure**
EW theory describes price movement as a sequence of waves driven by collective trader psychology. An impulse cycle has 5 waves: waves 1, 3, 5 move in the trend direction; waves 2 and 4 are corrective pullbacks. After the impulse, a 3-wave correction (A-B-C) retraces part of the move.

Key rule: **Wave 3 is always the strongest** — typically 1.618× the length of Wave 1. Wave 4 never overlaps Wave 1 price territory (this is the most important invalidation rule). Wave 5 often ends near a Fibonacci extension of the Wave 1-3 move.

Correction phases (A-B-C) signal consolidation and prepare the next impulse. The bot watches for Wave 5 completion and C-wave endings as high-probability reversal zones.

**SMC — Detecting Institutional Footprints**
Institutional traders (banks, hedge funds) leave detectable patterns in price data:
- **Order Blocks (OB):** The last bearish candle before a strong bullish move (or vice versa). These represent zones where institutions entered large positions — price frequently returns to these zones.
- **Fair Value Gaps (FVG):** A 3-candle pattern where the middle candle moves so aggressively that it leaves a price gap. Institutions tend to fill these gaps.
- **Market Structure Breaks (MSB):** When price violates a significant swing high or low, signaling a potential trend shift. The bot uses MSB to confirm directional bias.

**Multi-Timeframe Confluence**
The bot scans across three timeframes simultaneously: **15-minute (15m), 1-Hour (1H), and 4-Hour (4H)**. A signal is only considered valid when EW and SMC alignment appears on at least two timeframes. This dramatically filters low-quality setups and reduces false signals.`,
  },
  {
    title: "Consensus Mechanism — How Agents Vote",
    content: `The u2Algo bot does not rely on a single analysis engine. It runs **multiple AI agents in parallel**, each evaluating the market from a different analytical perspective — EW structure, SMC patterns, momentum indicators, volume analysis, and risk assessment. Their outputs are then aggregated through a strict consensus mechanism.

**How Each Agent Votes**
Each agent independently analyzes the current market state and produces:
1. A directional signal: LONG, SHORT, or NEUTRAL
2. A confidence score between **0.0 and 1.0** (e.g., 0.72 = 72% confident)
3. A proposed entry, stop loss, and take profit

**Consensus Requirements (All 3 Must Pass)**
A trade is only submitted to the execution engine when all three thresholds are satisfied:

- **Minimum confidence:** avg confidence across agreeing agents >= **0.65**
- **Minimum risk:reward:** the proposed trade setup >= **1.5:1** (i.e., potential reward at least 1.5× the risk)
- **Confluence threshold:** at least **2 agents** must independently agree on the same direction

**Example — Trade ACCEPTED**
> 3 agents signal LONG on BTC/USDT 1H with confidence scores of 0.82, 0.74, 0.78.
> Average confidence = 0.78 ✓ (>= 0.65)
> Proposed SL = $500 away, TP1 = $850 away → R:R = 1.7 ✓ (>= 1.5)
> 3 agents agree ✓ (>= 2)
> **Result: TRADE ACCEPTED → forwarded to execution engine**

**Example — Trade REJECTED**
> 1 agent signals SHORT on ETH/USDT with confidence 0.45. 2 other agents return NEUTRAL.
> Only 1 directional vote ✗ (< 2 required)
> Confidence 0.45 ✗ (< 0.65 required)
> **Result: TRADE REJECTED → no order placed**

This multi-agent architecture means the bot rarely enters weak setups. The trade-off is fewer signals overall — but those that pass are high-conviction entries aligned across multiple analytical lenses.`,
  },
  {
    title: "Risk Management — SL/TP, Position Sizing, Kill Switch",
    content: `The bot's risk management system is non-negotiable — it operates at the execution layer and cannot be overridden by strategy signals. Every single trade must pass these constraints before an order is placed.

**Position Sizing Formula**
**Position Size = (Account Balance × Risk%) / |Entry Price − Stop Loss|**

The bot defaults to **2% risk per trade**. Example: $10,000 account, entry at $42,000, SL at $41,300 (a $700 stop):
Position Size = ($10,000 × 0.02) / $700 = $200 / $700 = 0.286 BTC

Additional exposure cap: **max 25% of account in any single asset** at any time — regardless of how many positions are open on that asset.

**ATR-Based Stop Loss and Take Profit**
Static SL/TP levels are fragile. The bot uses **Average True Range (ATR)** to dynamically adapt to current market volatility:
- **SL = Entry ± 1.5 × ATR** (protects against normal volatility)
- **TP1 = Entry ± 2.0 × ATR** (first target, minimum 1:1.33 R:R with ATR-based SL)

This ensures wide stops in volatile conditions (preventing premature exits) and tight stops in quiet markets (protecting capital efficiently).

**TP1 Fill → Breakeven Mechanic**
When **TP1 fills at 60% of the position**, the bot automatically moves the SL to the entry price (breakeven). The remaining 40% of the position now rides risk-free, capturing additional upside with zero capital at risk.

**Daily Trade Limit**
The bot enforces a **maximum of 10 trades per day**. This prevents overtrading during choppy, low-conviction market conditions and preserves the statistical edge of the strategy.

**Kill Switch — 15% Drawdown Protection**
If the account drawdown reaches **15% from its peak**, the kill switch triggers automatically:
- All open positions are closed at market
- All pending orders are cancelled
- New order placement is blocked until manually reset
- **Critical:** Kill switch state is persisted in the **database** — a process restart, server crash, or container redeployment does NOT reset it. The bot remains halted until an operator explicitly unlocks it. This prevents a runaway loss spiral from resuming after a crash.`,
  },
];

const QUIZ: Question[] = [
  {
    question: "What is the minimum average confidence threshold for a trade to pass consensus?",
    options: ["0.50", "0.65", "0.75", "0.80"],
    correctIndex: 1,
    explanation: "The consensus mechanism requires min_confidence >= 0.65. Below this threshold, the trade is rejected regardless of other factors.",
  },
  {
    question: "What is the minimum risk:reward ratio required for a trade to be accepted?",
    options: ["1.0", "1.2", "1.5", "2.0"],
    correctIndex: 2,
    explanation: "The bot requires min_risk_reward >= 1.5. This ensures every accepted trade offers at least 1.5x the potential reward relative to the risk taken.",
  },
  {
    question: "What is the maximum risk per trade as a percentage of account balance?",
    options: ["1%", "2%", "5%", "10%"],
    correctIndex: 1,
    explanation: "Max risk per trade is 2% of account balance. This is calculated via: Position Size = (Account × 0.02) / |Entry - SL|.",
  },
  {
    question: "At what drawdown percentage does the kill switch trigger?",
    options: ["5%", "10%", "15%", "20%"],
    correctIndex: 2,
    explanation: "The kill switch triggers at 15% drawdown from peak equity. It halts all trading and cancels open orders to prevent further losses.",
  },
  {
    question: "When TP1 fills, what percentage of the position must be closed to trigger the SL move to breakeven?",
    options: ["25%", "40%", "50%", "60%"],
    correctIndex: 3,
    explanation: "TP1 fills 60% of the position. This triggers the SL to move to the entry price (breakeven), making the remaining 40% risk-free.",
  },
  {
    question: "How many agents must independently agree on a direction to meet the confluence threshold?",
    options: ["1", "2", "3", "All agents"],
    correctIndex: 1,
    explanation: "The confluence threshold is >= 2. At least 2 agents must independently signal the same direction for the trade to proceed.",
  },
  {
    question: "What is the maximum number of trades the bot can place per day?",
    options: ["5", "8", "10", "20"],
    correctIndex: 2,
    explanation: "The bot has a hard limit of 10 trades per day. This prevents overtrading in choppy or low-conviction market conditions.",
  },
  {
    question: "What is the maximum exposure allowed in a single asset at any time?",
    options: ["10%", "15%", "25%", "50%"],
    correctIndex: 2,
    explanation: "Max exposure per asset is 25% of account balance. This applies even if multiple positions are open on the same asset.",
  },
  {
    question: "What does the bot use ATR (Average True Range) for?",
    options: ["Predicting price direction", "Dynamic SL/TP sizing based on volatility", "Calculating position size only", "Determining trade frequency"],
    correctIndex: 1,
    explanation: "ATR measures current market volatility. The bot sets SL = Entry ± 1.5×ATR and TP = Entry ± 2.0×ATR, adapting stop distances to real volatility conditions.",
  },
  {
    question: "Where is the kill switch state persisted to ensure it survives a server restart?",
    options: ["In-memory (RAM)", "Local file system", "Database", "Environment variable"],
    correctIndex: 2,
    explanation: "Kill switch state is stored in the database. In-memory state would be lost on restart, which could allow a runaway bot to resume trading after a crash.",
  },
];

export default function BotHowItWorksPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeLesson, setActiveLesson] = useState(0);
  const [showQuiz, setShowQuiz] = useState(false);
  const [drWaveOpen, setDrWaveOpen] = useState(false);
  const drWaveRef = useRef<DrWaveChatRef>(null);

  const handleRequestHint = (question: string, wrongAnswer: string, correctAnswer: string) => {
    drWaveRef.current?.sendHint(question, wrongAnswer, correctAnswer);
  };

  useEffect(() => {
    (async () => {
      try {
        setMe(await getMe());
      } catch {
        setMe(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSignOut = async () => {
    await signOut();
    setMe(null);
  };

  const userLabel = me?.displayName || me?.email || null;

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteNav userLabel={userLabel} />
        <main className="flex-1 flex items-center justify-center">
          <p className="text-slate-400">Loading...</p>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} onSignOut={me ? handleSignOut : undefined} />
      <main className="flex-1">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-5">

          {/* Header */}
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
            <a href="/" className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block">
              &larr; Back to School
            </a>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-sm font-bold text-white">
                BOT
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-cyan-400/80">Module 5</p>
                <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">How the Bot Works</h1>
              </div>
            </div>
            <p className="text-sm text-slate-300">
              EW + SMC dual-framework scanning, multi-agent consensus voting, and production-grade risk management.
            </p>
          </section>

          {/* Lesson Nav */}
          <div className="flex gap-2 flex-wrap">
            {LESSONS.map((l, i) => (
              <button
                key={i}
                type="button"
                onClick={() => { setActiveLesson(i); setShowQuiz(false); }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  activeLesson === i && !showQuiz
                    ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                    : "bg-slate-800/40 text-slate-300 border border-white/5 hover:text-white"
                }`}
              >
                {l.title}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowQuiz(true)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                showQuiz
                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                  : "bg-slate-800/40 text-slate-300 border border-white/5 hover:text-white"
              }`}
            >
              Quiz (10 Questions)
            </button>
          </div>

          {/* Lesson Content */}
          {!showQuiz && (
            <section className="glass-panel rounded-2xl p-5 sm:p-7">
              <h2 className="text-lg font-bold text-white mb-4">{LESSONS[activeLesson].title}</h2>
              <div className="prose prose-invert prose-sm max-w-none">
                {LESSONS[activeLesson].content.split("\n\n").map((para, i) => (
                  <p key={i} className="text-sm text-slate-300 leading-relaxed mb-3 whitespace-pre-line">
                    {para.split("**").map((part, j) =>
                      j % 2 === 1
                        ? <strong key={j} className="text-white font-semibold">{part}</strong>
                        : part
                    )}
                  </p>
                ))}
              </div>
              <div className="flex justify-between mt-6 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setActiveLesson((l) => Math.max(0, l - 1))}
                  disabled={activeLesson === 0}
                  className="text-xs text-slate-400 hover:text-white disabled:opacity-30 transition-colors"
                >
                  &larr; Previous
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (activeLesson < LESSONS.length - 1) {
                      setActiveLesson((l) => l + 1);
                    } else {
                      setShowQuiz(true);
                    }
                  }}
                  className="text-xs text-cyan-300 hover:text-cyan-200 transition-colors"
                >
                  {activeLesson < LESSONS.length - 1 ? "Next Lesson \u2192" : "Take Quiz \u2192"}
                </button>
              </div>
            </section>
          )}

          {/* Quiz */}
          {showQuiz && (
            <QuizEngine
              title="How the Bot Works Quiz"
              questions={QUIZ}
              onRequestHint={handleRequestHint}
              suggestedNextModule={{ title: "Risk Management", href: "/modules/risk-management" }}
            />
          )}

        </div>
      </main>
      <DrWaveChat
        ref={drWaveRef}
        open={drWaveOpen}
        onClose={() => setDrWaveOpen(false)}
        onOpen={() => setDrWaveOpen(true)}
        userId={me?.userId}
      />
      <SiteFooter />
    </div>
  );
}
