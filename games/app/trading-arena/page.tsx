"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import { addXP } from "@/lib/xp";
import ShareButtons from "@/components/games/ShareButtons";
import { swipeHandlers, isMobile, vibrate, type SwipeDirection } from "@/lib/touch";
import { recordGamePlay, recordGameComplete } from "@/lib/progression";
import { checkAchievements } from "@/lib/achievements";
import LearningPopup from "@/components/games/LearningPopup";

type GameState = "menu" | "playing" | "result" | "gameover";
type Decision = "long" | "short" | "skip";
type Difficulty = "easy" | "normal" | "hard";

// Bot config reference values (from ai-engine/src/services/bot/state.py + trading_rules.yaml)
const BOT_CONFIG = {
  easy:   { minConfidence: 0.50, minRR: 1.0, riskPct: 2.0, maxDD: 15, confluence: 1 },
  normal: { minConfidence: 0.65, minRR: 1.5, riskPct: 1.5, maxDD: 10, confluence: 2 },
  hard:   { minConfidence: 0.75, minRR: 2.0, riskPct: 1.0, maxDD: 5,  confluence: 3 },
} as const;

interface Round {
  scenario: string;
  marketHint: string;
  difficulty: Difficulty;
  confidence: number;    // Bot signal confidence (0-1)
  riskReward: number;    // R:R ratio
  botWouldTake: boolean; // Would the real bot take this trade?
  botReason: string;     // Why bot would/wouldn't take it
  roosterA: { name: string; style: string; strength: number };
  roosterB: { name: string; style: string; strength: number };
  correctDecision: Decision;
  explanation: string;
  bullWins: boolean;
}

const ROUNDS: Round[] = [
  {
    scenario: "BTC at key support with RSI oversold. Volume spike on green candle.",
    marketHint: "Bullish reversal signals", difficulty: "easy",
    confidence: 0.72, riskReward: 2.1,
    botWouldTake: true, botReason: "Confidence 0.72 > 0.65 threshold, R:R 2.1 > 1.5 min. EW + SMC confluence met.",
    roosterA: { name: "Bull Rooster", style: "Aggressive", strength: 85 },
    roosterB: { name: "Bear Rooster", style: "Defensive", strength: 45 },
    correctDecision: "long", explanation: "RSI oversold at support + volume = classic long setup.", bullWins: true,
  },
  {
    scenario: "ETH breaks below 200-day MA. MACD death cross. Funding rate very positive.",
    marketHint: "Bearish structure", difficulty: "normal",
    confidence: 0.78, riskReward: 2.5,
    botWouldTake: true, botReason: "Strong bearish confluence (3 signals). Bot shorts with 1.5% risk, SL above MA.",
    roosterA: { name: "Bull Rooster", style: "Tired", strength: 30 },
    roosterB: { name: "Bear Rooster", style: "Powerful", strength: 90 },
    correctDecision: "short", explanation: "MA breakdown + death cross + overleveraged longs = short.", bullWins: false,
  },
  {
    scenario: "SOL in a tight range. Bollinger squeeze. No clear catalyst. Weekend low volume.",
    marketHint: "Indecision / Consolidation", difficulty: "easy",
    confidence: 0.35, riskReward: 0.8,
    botWouldTake: false, botReason: "Confidence 0.35 < 0.65 threshold. R:R 0.8 < 1.5 min. Bot skips — no edge.",
    roosterA: { name: "Bull Rooster", style: "Cautious", strength: 50 },
    roosterB: { name: "Bear Rooster", style: "Cautious", strength: 50 },
    correctDecision: "skip", explanation: "No edge in a squeeze with no catalyst. Skip and preserve capital.", bullWins: false,
  },
  {
    scenario: "BNB: bullish engulfing at 61.8% Fibonacci retracement. Strong bid wall on order book.",
    marketHint: "Fibonacci + Order flow bullish", difficulty: "normal",
    confidence: 0.81, riskReward: 2.8,
    botWouldTake: true, botReason: "High confidence 0.81. Tier 1 SMC confluence (OB + FVG + zone). 100% position size.",
    roosterA: { name: "Bull Rooster", style: "Technical", strength: 80 },
    roosterB: { name: "Bear Rooster", style: "Weak", strength: 35 },
    correctDecision: "long", explanation: "Bullish engulfing at golden ratio with order flow support.", bullWins: true,
  },
  {
    scenario: "Market-wide liquidation cascade. Fear & Greed at 8. Twitter is panicking.",
    marketHint: "Extreme fear, capitulation signs", difficulty: "hard",
    confidence: 0.58, riskReward: 3.5,
    botWouldTake: false, botReason: "Confidence 0.58 < 0.65 threshold. High R:R but below min_confidence. Bot waits for structure.",
    roosterA: { name: "Bull Rooster", style: "Contrarian", strength: 70 },
    roosterB: { name: "Bear Rooster", style: "Exhausted", strength: 55 },
    correctDecision: "long", explanation: "Extreme fear often marks bottoms. Contrarian long — bot is too conservative here.", bullWins: true,
  },
  {
    scenario: "AVAX pumped 40% in 2 days. RSI at 92. Whale wallets sending to exchanges.",
    marketHint: "Overbought + distribution", difficulty: "normal",
    confidence: 0.74, riskReward: 2.2,
    botWouldTake: true, botReason: "Bearish confluence: RSI divergence + whale distribution + SMC supply zone. Bot shorts.",
    roosterA: { name: "Bull Rooster", style: "FOMO", strength: 25 },
    roosterB: { name: "Bear Rooster", style: "Smart Money", strength: 88 },
    correctDecision: "short", explanation: "Extreme RSI + whale distribution = don't chase. Short.", bullWins: false,
  },
  {
    scenario: "DOGE: Elon tweets a meme. +15% in 5 minutes. No technical setup.",
    marketHint: "News-driven spike, no structure", difficulty: "easy",
    confidence: 0.22, riskReward: 0.5,
    botWouldTake: false, botReason: "Confidence 0.22 — way below threshold. No EW/SMC structure. Bot ignores meme noise.",
    roosterA: { name: "Bull Rooster", style: "Meme Energy", strength: 50 },
    roosterB: { name: "Bear Rooster", style: "Waiting", strength: 50 },
    correctDecision: "skip", explanation: "News-driven moves without structure are gambling. Skip.", bullWins: false,
  },
  {
    scenario: "LINK breaks out of 6-month descending channel. Volume 3x average. Weekly close above.",
    marketHint: "Major breakout + volume confirmation", difficulty: "normal",
    confidence: 0.85, riskReward: 3.2,
    botWouldTake: true, botReason: "Tier 1 signal. Wave 3 start + channel breakout + volume. Full position.",
    roosterA: { name: "Bull Rooster", style: "Breakout Fighter", strength: 88 },
    roosterB: { name: "Bear Rooster", style: "Retreating", strength: 30 },
    correctDecision: "long", explanation: "Channel breakout with volume on weekly close = high-probability long.", bullWins: true,
  },
  {
    scenario: "BTC: CPI data release in 10 minutes. Market flat, implied volatility spiking.",
    marketHint: "Pre-news uncertainty", difficulty: "easy",
    confidence: 0.30, riskReward: 0.6,
    botWouldTake: false, botReason: "Pre-macro pause active. Bot has 10min cooldown before/after major events.",
    roosterA: { name: "Bull Rooster", style: "Nervous", strength: 50 },
    roosterB: { name: "Bear Rooster", style: "Nervous", strength: 50 },
    correctDecision: "skip", explanation: "Never trade into high-impact macro events without edge.", bullWins: false,
  },
  {
    scenario: "UNI: Head & shoulders neckline break. Retest rejected. Volume on breakdown.",
    marketHint: "Classic H&S bearish pattern", difficulty: "hard",
    confidence: 0.79, riskReward: 2.6,
    botWouldTake: true, botReason: "EW correction + SMC breaker block. 3+ confluence signals. Bot enters short at retest.",
    roosterA: { name: "Bull Rooster", style: "Defeated", strength: 20 },
    roosterB: { name: "Bear Rooster", style: "Textbook", strength: 85 },
    correctDecision: "short", explanation: "H&S neckline break + retest rejection = textbook short.", bullWins: false,
  },
  {
    scenario: "MATIC: double bottom at 200-week MA. Bullish divergence on RSI. Accumulation pattern.",
    marketHint: "Multi-timeframe confluence bullish", difficulty: "hard",
    confidence: 0.83, riskReward: 3.8,
    botWouldTake: true, botReason: "Max confluence: EW Wave 2 end + SMC OB + RSI divergence. Tier 1 entry, full position.",
    roosterA: { name: "Bull Rooster", style: "Patient", strength: 82 },
    roosterB: { name: "Bear Rooster", style: "Fading", strength: 38 },
    correctDecision: "long", explanation: "Double bottom + RSI divergence + 200W MA = strong confluence.", bullWins: true,
  },
  {
    scenario: "ADA: bearish flag forming after -30% drop. Lower highs, lower lows. No buyer interest.",
    marketHint: "Bearish continuation pattern", difficulty: "normal",
    confidence: 0.71, riskReward: 2.0,
    botWouldTake: true, botReason: "SMC supply zone + EW corrective wave down. Confluence 2 met. 75% position.",
    roosterA: { name: "Bull Rooster", style: "Absent", strength: 15 },
    roosterB: { name: "Bear Rooster", style: "Dominant", strength: 90 },
    correctDecision: "short", explanation: "Bearish flag = continuation. No buying volume = shorts in control.", bullWins: false,
  },
  {
    scenario: "XRP: SEC announces favorable ruling. Gap up +25%. Thin order book above.",
    marketHint: "Fundamental catalyst + thin liquidity", difficulty: "hard",
    confidence: 0.62, riskReward: 4.0,
    botWouldTake: false, botReason: "Confidence 0.62 < 0.65 threshold. No SMC structure formed yet. Bot waits for pullback entry.",
    roosterA: { name: "Bull Rooster", style: "Euphoric", strength: 75 },
    roosterB: { name: "Bear Rooster", style: "Surprised", strength: 40 },
    correctDecision: "long", explanation: "Fundamental catalyst with thin liquidity = momentum long. Bot is conservative here.", bullWins: true,
  },
  {
    scenario: "DOT: trading inside daily Bollinger Bands, both narrowing. ADX below 20.",
    marketHint: "Low volatility, no trend", difficulty: "easy",
    confidence: 0.28, riskReward: 0.7,
    botWouldTake: false, botReason: "ADX < 20 triggers bot's 'no trend' filter. Confidence too low. Skip.",
    roosterA: { name: "Bull Rooster", style: "Sleeping", strength: 45 },
    roosterB: { name: "Bear Rooster", style: "Sleeping", strength: 45 },
    correctDecision: "skip", explanation: "ADX < 20 = no trend. Wait for breakout direction before entering.", bullWins: false,
  },
  {
    scenario: "NEAR: Elliott Wave 3 extension underway. Price breaking ATH with increasing volume.",
    marketHint: "Wave 3 momentum — strongest wave", difficulty: "hard",
    confidence: 0.92, riskReward: 4.5,
    botWouldTake: true, botReason: "Max signal: Wave 3 + ATH break + volume. Confidence 0.92. Full position with trailing SL.",
    roosterA: { name: "Bull Rooster", style: "Unstoppable", strength: 95 },
    roosterB: { name: "Bear Rooster", style: "Crushed", strength: 10 },
    correctDecision: "long", explanation: "Wave 3 is the strongest impulse wave. ATH break + volume = momentum.", bullWins: true,
  },
];

export default function TradingArenaPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const { data: wallet } = useCoinBalance();
  const [gameState, setGameState] = useState<GameState>("menu");
  const [rounds, setRounds] = useState<Round[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [battleAnimation, setBattleAnimation] = useState(false);

  useEffect(() => {
    (async () => { try { setMe(await getMe()); } catch { setMe(null); } finally { setLoading(false); } })();
  }, []);

  const startGame = () => {
    const shuffled = [...ROUNDS].sort(() => Math.random() - 0.5);
    setRounds(shuffled); setCurrentIdx(0); setScore(0); setDecision(null); setGameState("playing");
    recordGamePlay("trading_arena");
  };

  const handleDecision = (d: Decision) => {
    setDecision(d);
    setBattleAnimation(true);

    setTimeout(() => {
      setBattleAnimation(false);
      const round = rounds[currentIdx];
      const correct = d === round.correctDecision;
      const points = correct ? 150 : d === "skip" && round.correctDecision !== "skip" ? 25 : 0;
      setScore((s) => s + points);
      setGameState("result");
    }, 1500);
  };

  const nextRound = async () => {
    setDecision(null);
    if (currentIdx + 1 < rounds.length) {
      setCurrentIdx((i) => i + 1);
      setGameState("playing");
    } else {
      setGameState("gameover");
      await addXP("trading_arena_complete");
      recordGameComplete("trading_arena", score);
      checkAchievements();
    }
  };

  // Swipe gesture for mobile: right=Long, left=Short, up=Skip
  // Use ref to avoid stale closures, useMemo to stabilize handlers
  const swipeCallbackRef = useRef<(dir: SwipeDirection) => void>(() => {});
  swipeCallbackRef.current = (dir: SwipeDirection) => {
    if (gameState !== "playing" || battleAnimation || !current) return;
    vibrate(15);
    if (dir === "right") handleDecision("long");
    else if (dir === "left") handleDecision("short");
    else if (dir === "up") handleDecision("skip");
  };
  const swipe = useMemo(() => swipeHandlers({
    minSwipeDistance: 50,
    onSwipe: (dir: SwipeDirection) => swipeCallbackRef.current(dir),
  }), []);

  const handleSignOut = async () => { await signOut(); setMe(null); };
  const userLabel = me?.displayName || me?.email || null;
  const current = rounds[currentIdx];

  if (loading) return (<div className="min-h-screen flex flex-col"><SiteNav userLabel={null} /><main className="flex-1 flex items-center justify-center"><p className="text-slate-400">Loading...</p></main><SiteFooter /></div>);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} coinBalance={wallet?.balance} onSignOut={me ? handleSignOut : undefined} />
      <main className="flex-1">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-5">
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
            <Link href="/" className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block">&larr; Back to Games</Link>
            <p className="text-xs uppercase tracking-[0.2em] text-orange-300/80 mb-2">Rooster Battle + Trading</p>
            <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">Trading <span className="text-gradient">Arena</span></h1>
            <p className="mt-2 text-sm text-slate-300">Read the market scenario, make your trading decision, watch the rooster battle unfold! <span className="text-slate-500">(u2Coin — sanal para)</span></p>
          </section>

          {gameState === "menu" && (
            <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-orange-400 to-red-600 flex items-center justify-center text-2xl mx-auto mb-4">&#x1F413;</div>
              <h2 className="text-xl font-bold text-white mb-2">Enter the Arena</h2>
              <p className="text-sm text-slate-300 mb-6 max-w-md mx-auto">15 trading scenarios. Each round: read the market, decide Long/Short/Skip, then watch Bull vs Bear roosters fight!</p>
              <button type="button" onClick={startGame} className="inline-flex justify-center rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-8 py-3 text-sm font-bold text-white hover:from-orange-400 hover:to-red-500 transition-colors">Enter Arena</button>
            </section>
          )}

          {gameState === "playing" && <LearningPopup gameId="trading_arena" />}
          {gameState === "playing" && current && (
            <div {...swipe}>
              <div className="flex items-center justify-between glass-panel rounded-xl px-4 py-2 mb-5">
                <span className="text-sm text-slate-400">Round <span className="text-white font-bold">{currentIdx + 1}/{rounds.length}</span></span>
                <span className="text-sm text-slate-400">Score <span className="text-yellow-300 font-bold">{score}</span></span>
              </div>

              {/* Scenario */}
              <section className="glass-panel rounded-2xl p-5 sm:p-7">
                <div className="flex items-center gap-2 mb-2">
                  <p className="text-xs text-slate-500">Market Scenario</p>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                    current.difficulty === "easy" ? "bg-emerald-500/20 text-emerald-300" :
                    current.difficulty === "normal" ? "bg-yellow-500/20 text-yellow-300" :
                    "bg-rose-500/20 text-rose-300"
                  }`}>{current.difficulty}</span>
                </div>
                <p className="text-sm text-white mb-3">{current.scenario}</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs px-2 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 font-semibold">{current.marketHint}</span>
                  <span className={`text-xs px-2 py-1 rounded-lg font-mono ${current.confidence >= BOT_CONFIG.normal.minConfidence ? "bg-emerald-500/10 text-emerald-300" : "bg-rose-500/10 text-rose-300"}`}>
                    Conf: {(current.confidence * 100).toFixed(0)}%
                  </span>
                  <span className={`text-xs px-2 py-1 rounded-lg font-mono ${current.riskReward >= BOT_CONFIG.normal.minRR ? "bg-emerald-500/10 text-emerald-300" : "bg-rose-500/10 text-rose-300"}`}>
                    R:R {current.riskReward.toFixed(1)}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 mt-2">Bot thresholds: conf &ge;65%, R:R &ge;1.5, confluence &ge;2</p>
              </section>

              {/* Roosters */}
              <section className="grid grid-cols-2 gap-4">
                <div className="glass-card rounded-xl p-4 text-center">
                  <div className={`text-3xl mb-2 ${battleAnimation ? "animate-bounce" : ""}`}>&#x1F414;</div>
                  <p className="text-sm font-bold text-emerald-300">{current.roosterA.name}</p>
                  <p className="text-xs text-slate-400">{current.roosterA.style}</p>
                  <div className="mt-2 h-2 bg-slate-800/50 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500/60 rounded-full" style={{ width: `${current.roosterA.strength}%` }} />
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">STR: {current.roosterA.strength}</p>
                </div>
                <div className="glass-card rounded-xl p-4 text-center">
                  <div className={`text-3xl mb-2 ${battleAnimation ? "animate-bounce" : ""}`}>&#x1F413;</div>
                  <p className="text-sm font-bold text-rose-300">{current.roosterB.name}</p>
                  <p className="text-xs text-slate-400">{current.roosterB.style}</p>
                  <div className="mt-2 h-2 bg-slate-800/50 rounded-full overflow-hidden">
                    <div className="h-full bg-rose-500/60 rounded-full" style={{ width: `${current.roosterB.strength}%` }} />
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">STR: {current.roosterB.strength}</p>
                </div>
              </section>

              {/* Decision Buttons — tap or swipe (right=Long, left=Short, up=Skip) */}
              {!battleAnimation && (
                <section className="space-y-2">
                  <div className="grid grid-cols-3 gap-3">
                    <button type="button" onClick={() => { vibrate(15); handleDecision("long"); }} className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 min-h-[48px] py-4 sm:py-3 text-base sm:text-sm font-bold text-emerald-300 hover:bg-emerald-500/20 active:scale-95 transition-all">
                      LONG
                    </button>
                    <button type="button" onClick={() => { vibrate(15); handleDecision("skip"); }} className="rounded-xl border border-white/10 bg-slate-800/40 min-h-[48px] py-4 sm:py-3 text-base sm:text-sm font-bold text-slate-300 hover:bg-white/10 active:scale-95 transition-all">
                      SKIP
                    </button>
                    <button type="button" onClick={() => { vibrate(15); handleDecision("short"); }} className="rounded-xl border border-rose-500/30 bg-rose-500/10 min-h-[48px] py-4 sm:py-3 text-base sm:text-sm font-bold text-rose-300 hover:bg-rose-500/20 active:scale-95 transition-all">
                      SHORT
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-600 text-center sm:hidden">Swipe: right=Long, left=Short, up=Skip</p>
                </section>
              )}

              {battleAnimation && (
                <div className="glass-panel rounded-xl p-4 text-center">
                  <p className="text-white font-bold animate-pulse">Roosters are battling...</p>
                </div>
              )}
            </div>
          )}

          {gameState === "result" && current && (
            <section className="glass-panel rounded-2xl p-5 sm:p-7 space-y-4">
              <div className="text-center">
                <p className="text-3xl mb-2">{current.bullWins ? "&#x1F414;" : "&#x1F413;"}</p>
                <p className={`text-lg font-bold ${current.bullWins ? "text-emerald-300" : "text-rose-300"}`}>
                  {current.bullWins ? "Bull Rooster Wins!" : "Bear Rooster Wins!"}
                </p>
              </div>

              <div className={`rounded-xl p-3 ${decision === current.correctDecision ? "bg-emerald-500/20 border border-emerald-500/30" : "bg-rose-500/20 border border-rose-500/30"}`}>
                <p className={`text-sm font-semibold ${decision === current.correctDecision ? "text-emerald-300" : "text-rose-300"}`}>
                  You chose: {decision?.toUpperCase()} | Correct: {current.correctDecision.toUpperCase()}
                  {decision === current.correctDecision ? " — +150 pts!" : ""}
                </p>
              </div>

              <p className="text-sm text-slate-300">{current.explanation}</p>

              {/* Bot Config Feedback */}
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2 py-0.5 rounded font-bold ${current.botWouldTake ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"}`}>
                    {current.botWouldTake ? "BOT TAKES" : "BOT SKIPS"}
                  </span>
                  <span className="text-xs text-slate-500">Would the real U2Algo bot trade this?</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* Confidence bar */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] text-slate-400">Confidence</span>
                      <span className={`text-xs font-bold tabular-nums ${current.confidence >= 0.65 ? "text-emerald-300" : "text-rose-300"}`}>
                        {(current.confidence * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-800/50 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${current.confidence >= 0.65 ? "bg-emerald-500/60" : "bg-rose-500/60"}`}
                        style={{ width: `${current.confidence * 100}%` }}
                      />
                    </div>
                    <p className="text-[9px] text-slate-500 mt-0.5">Min: 65% (threshold)</p>
                  </div>

                  {/* R:R bar */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] text-slate-400">Risk:Reward</span>
                      <span className={`text-xs font-bold tabular-nums ${current.riskReward >= 1.5 ? "text-emerald-300" : "text-rose-300"}`}>
                        {current.riskReward.toFixed(1)}x
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-800/50 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${current.riskReward >= 1.5 ? "bg-cyan-500/60" : "bg-rose-500/60"}`}
                        style={{ width: `${Math.min((current.riskReward / 5) * 100, 100)}%` }}
                      />
                    </div>
                    <p className="text-[9px] text-slate-500 mt-0.5">Min: 1.5x (threshold)</p>
                  </div>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">{current.botReason}</p>
              </div>

              <button type="button" onClick={nextRound} className="inline-flex justify-center rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors">
                {currentIdx + 1 < rounds.length ? "Next Round" : "See Results"}
              </button>
            </section>
          )}

          {gameState === "gameover" && (
            <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
              <h2 className="text-2xl font-bold text-white mb-2">Arena Complete!</h2>
              <p className="text-4xl font-bold text-yellow-300 tabular-nums mb-1">{score}</p>
              <p className="text-sm text-slate-400 mb-1">Total Points</p>
              <p className="text-xs text-emerald-300 mb-4">+75 XP earned!</p>
              <ShareButtons game="Trading Arena" score={score} path="/trading-arena" />
              <div className="flex items-center justify-center gap-3 mt-4">
                <button type="button" onClick={startGame} className="inline-flex justify-center rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-6 py-3 text-sm font-bold text-white hover:from-orange-400 hover:to-red-500 transition-colors">Play Again</button>
                <Link href="/" className="inline-flex justify-center rounded-xl border border-white/10 bg-white/5 px-6 py-3 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors">Back to Games</Link>
              </div>
            </section>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
