"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import { addXP } from "@/lib/xp";
import ShareButtons from "@/components/games/ShareButtons";
import FPSMonitor from "@/components/FPSMonitor";
import { vibrate } from "@/lib/touch";
import { recordGamePlay, recordGameComplete } from "@/lib/progression";
import { checkAchievements } from "@/lib/achievements";
import LearningPopup from "@/components/games/LearningPopup";

type GameState = "menu" | "playing" | "gameover";
type CandleType = "bullish" | "bearish";
type PatternType = "bullish_ob" | "bearish_ob" | "fvg_up" | "fvg_down" | "none";

interface Candle { x: number; open: number; close: number; high: number; low: number; type: CandleType; }
interface Challenge { candles: Candle[]; correctAnswer: PatternType; description: string; }

const PATTERN_LABELS: Record<PatternType, string> = {
  bullish_ob: "Bullish Order Block", bearish_ob: "Bearish Order Block",
  fvg_up: "Fair Value Gap (Up)", fvg_down: "Fair Value Gap (Down)", none: "No Pattern",
};

function generateChallenges(): Challenge[] {
  const c: Challenge[] = [
    { candles: [{x:0,open:100,close:95,high:102,low:93,type:"bearish"},{x:1,open:96,close:91,high:97,low:89,type:"bearish"},{x:2,open:92,close:87,high:93,low:85,type:"bearish"},{x:3,open:88,close:98,high:100,low:86,type:"bullish"},{x:4,open:98,close:108,high:110,low:97,type:"bullish"},{x:5,open:108,close:115,high:117,low:107,type:"bullish"}], correctAnswer:"bullish_ob", description:"Price drops, then reverses sharply upward. What formed at the low?" },
    { candles: [{x:0,open:90,close:96,high:98,low:89,type:"bullish"},{x:1,open:96,close:102,high:104,low:95,type:"bullish"},{x:2,open:102,close:108,high:110,low:101,type:"bullish"},{x:3,open:107,close:97,high:109,low:95,type:"bearish"},{x:4,open:97,close:88,high:98,low:86,type:"bearish"},{x:5,open:88,close:82,high:89,low:80,type:"bearish"}], correctAnswer:"bearish_ob", description:"Price rallies, then drops sharply. What formed at the top?" },
    { candles: [{x:0,open:95,close:98,high:99,low:94,type:"bullish"},{x:1,open:98,close:100,high:101,low:97,type:"bullish"},{x:2,open:101,close:112,high:114,low:100,type:"bullish"},{x:3,open:112,close:115,high:116,low:110,type:"bullish"},{x:4,open:115,close:113,high:116,low:111,type:"bearish"},{x:5,open:113,close:116,high:118,low:112,type:"bullish"}], correctAnswer:"fvg_up", description:"A large bullish candle leaves a gap. What is this structure?" },
    { candles: [{x:0,open:115,close:112,high:116,low:111,type:"bearish"},{x:1,open:112,close:110,high:113,low:109,type:"bearish"},{x:2,open:109,close:98,high:111,low:96,type:"bearish"},{x:3,open:98,close:95,high:100,low:93,type:"bearish"},{x:4,open:95,close:97,high:98,low:94,type:"bullish"},{x:5,open:97,close:94,high:98,low:92,type:"bearish"}], correctAnswer:"fvg_down", description:"A large bearish candle creates a gap in price. Identify it." },
    { candles: [{x:0,open:100,close:101,high:102,low:99,type:"bullish"},{x:1,open:101,close:100,high:102,low:99,type:"bearish"},{x:2,open:100,close:101,high:102,low:99,type:"bullish"},{x:3,open:101,close:100,high:102,low:99,type:"bearish"},{x:4,open:100,close:101,high:102,low:99,type:"bullish"},{x:5,open:101,close:100,high:102,low:99,type:"bearish"}], correctAnswer:"none", description:"Price moves sideways in a tight range. Any SMC pattern?" },
  ];
  for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
  return c;
}

export default function BlockMasterPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const { data: wallet } = useCoinBalance();
  const [gameState, setGameState] = useState<GameState>("menu");
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState<{ correct: boolean; msg: string } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      try { setMe(await getMe()); } catch { setMe(null); } finally { setLoading(false); }
    })();
  }, []);

  const drawCandles = useCallback((challenge: Challenge) => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Responsive canvas sizing — fit container width
    const dpr = window.devicePixelRatio || 1;
    const containerWidth = container ? container.clientWidth : 640;
    const logicalW = Math.min(containerWidth, 640);
    const logicalH = Math.round(logicalW * 0.5); // 2:1 aspect ratio
    canvas.width = logicalW * dpr;
    canvas.height = logicalH * dpr;
    canvas.style.width = `${logicalW}px`;
    canvas.style.height = `${logicalH}px`;
    ctx.scale(dpr, dpr);
    const W = logicalW, H = logicalH;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#0a0a1a";
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    const candles = challenge.candles;
    const allV = candles.flatMap((c) => [c.high, c.low]);
    const min = Math.min(...allV), max = Math.max(...allV), range = max - min || 1;
    const pad = 40, cw = (W - pad * 2) / candles.length;
    const toY = (v: number) => pad + ((max - v) / range) * (H - pad * 2);

    for (const c of candles) {
      const cx = pad + c.x * cw + cw / 2;
      const bt = toY(Math.max(c.open, c.close)), bb = toY(Math.min(c.open, c.close));
      const bh = Math.max(bb - bt, 2);
      const color = c.type === "bullish" ? "#00ff88" : "#ff3366";
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, toY(c.high)); ctx.lineTo(cx, toY(c.low)); ctx.stroke();
      ctx.fillStyle = c.type === "bullish" ? "rgba(0,255,136,0.7)" : "rgba(255,51,102,0.7)";
      ctx.fillRect(cx - cw * 0.3, bt, cw * 0.6, bh);
      ctx.strokeStyle = color; ctx.lineWidth = 1;
      ctx.strokeRect(cx - cw * 0.3, bt, cw * 0.6, bh);
    }
  }, []);

  useEffect(() => {
    if (gameState === "playing" && challenges[currentIdx]) drawCandles(challenges[currentIdx]);
  }, [gameState, currentIdx, challenges, drawCandles]);

  const startGame = () => {
    setChallenges(generateChallenges()); setCurrentIdx(0); setScore(0); setStreak(0); setFeedback(null); setGameState("playing");
    recordGamePlay("block_master");
  };

  const handleAnswer = (answer: PatternType) => {
    const ch = challenges[currentIdx]; if (!ch) return;
    const correct = answer === ch.correctAnswer;
    const points = correct ? 100 + streak * 25 : 0;
    if (correct) { setScore((s) => s + points); setStreak((s) => s + 1); setFeedback({ correct: true, msg: `Correct! +${points} pts (${PATTERN_LABELS[ch.correctAnswer]})` }); }
    else { setStreak(0); setFeedback({ correct: false, msg: `Wrong. Answer: ${PATTERN_LABELS[ch.correctAnswer]}` }); }

    setTimeout(() => {
      setFeedback(null);
      if (currentIdx + 1 < challenges.length) { setCurrentIdx((i) => i + 1); }
      else {
        setGameState("gameover");
        const final = score + (correct ? points : 0);
        if (final >= 500) addXP("block_master_perfect"); else addXP("block_master_complete");
        recordGameComplete("block_master", final);
        checkAchievements();
      }
    }, 1500);
  };

  const handleSignOut = async () => { await signOut(); setMe(null); };
  const userLabel = me?.displayName || me?.email || null;
  const current = challenges[currentIdx];

  if (loading) return (<div className="min-h-screen flex flex-col"><SiteNav userLabel={null} /><main className="flex-1 flex items-center justify-center"><p className="text-slate-400">Loading...</p></main><SiteFooter /></div>);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} coinBalance={wallet?.balance} onSignOut={me ? handleSignOut : undefined} />
      <main className="flex-1">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-5">
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
            <Link href="/" className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block">&larr; Back to Games</Link>
            <p className="text-xs uppercase tracking-[0.2em] text-rose-300/80 mb-2">SMC Pattern Recognition</p>
            <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">Block <span className="text-gradient">Master</span></h1>
            <p className="mt-2 text-sm text-slate-300">Identify Order Blocks, Fair Value Gaps, and market structure patterns.</p>
          </section>

          {gameState === "menu" && (
            <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-400 to-purple-600 flex items-center justify-center text-2xl font-bold text-white mx-auto mb-4">BM</div>
              <h2 className="text-xl font-bold text-white mb-2">Ready to Train?</h2>
              <p className="text-sm text-slate-300 mb-6 max-w-md mx-auto">5 candlestick patterns. Identify the correct SMC structure. Build streaks for bonus points!</p>
              <button type="button" onClick={startGame} className="inline-flex justify-center rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 px-8 py-3 text-sm font-bold text-white hover:from-rose-400 hover:to-purple-500 transition-colors">Start Game</button>
            </section>
          )}

          {gameState === "playing" && <LearningPopup gameId="block_master" />}
          {gameState === "playing" && current && (
            <>
              <div className="flex items-center justify-between glass-panel rounded-xl px-4 py-2">
                <div className="flex items-center gap-4">
                  <span className="text-sm text-slate-400">Question <span className="text-white font-bold">{currentIdx + 1}/{challenges.length}</span></span>
                  <span className="text-sm text-slate-400">Score <span className="text-yellow-300 font-bold">{score}</span></span>
                </div>
                {streak > 0 && <span className="text-xs px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-semibold">{streak}x Streak</span>}
              </div>
              <section className="glass-panel rounded-2xl p-4 sm:p-5 relative">
                <FPSMonitor />
                <p className="text-sm text-slate-300 mb-3">{current.description}</p>
                <div ref={containerRef} className="w-full">
                  <canvas ref={canvasRef} className="w-full rounded-xl border border-white/10" />
                </div>
              </section>
              <section className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
                {(["bullish_ob","bearish_ob","fvg_up","fvg_down","none"] as PatternType[]).map((pt) => (
                  <button key={pt} type="button" onClick={() => { vibrate(10); handleAnswer(pt); }} disabled={!!feedback}
                    className="rounded-xl border border-white/10 bg-slate-800/40 px-3 sm:px-4 py-3 sm:py-3 min-h-[48px] text-sm font-semibold text-slate-200 hover:bg-white/10 hover:text-white active:scale-95 transition-all disabled:opacity-50">
                    {PATTERN_LABELS[pt]}
                  </button>
                ))}
              </section>
              {feedback && (
                <div className={`rounded-xl p-3 text-sm font-semibold text-center ${feedback.correct ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "bg-rose-500/20 text-rose-300 border border-rose-500/30"}`}>{feedback.msg}</div>
              )}
            </>
          )}

          {gameState === "gameover" && (
            <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
              <h2 className="text-2xl font-bold text-white mb-2">Game Over!</h2>
              <p className="text-4xl font-bold text-yellow-300 tabular-nums mb-1">{score}</p>
              <p className="text-sm text-slate-400 mb-1">Total Points</p>
              <p className="text-xs text-emerald-300 mb-4">+{score >= 500 ? "150" : "50"} XP earned!</p>
              <ShareButtons game="Block Master" score={score} path="/block-master" />
              <div className="flex items-center justify-center gap-3 mt-4">
                <button type="button" onClick={startGame} className="inline-flex justify-center rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 px-6 py-3 text-sm font-bold text-white hover:from-rose-400 hover:to-purple-500 transition-colors">Play Again</button>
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
