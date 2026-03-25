"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import {
  getXP, addXP, getLevelInfo, getLevelProgress,
  canPlayGame, getRemainingRounds, recordRound,
  incrementStreak, resetStreak,
  XP_TABLE, type PlanCode,
} from "@/lib/game-engine";
import { useUser } from "@/hooks/useUser";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ================================================================== */
/*  GAME 1 — Candle Quiz (15 patterns, free)                           */
/* ================================================================== */

const CANDLES = [
  { name: "Doji", hint: "Open ≈ Close, long wicks both sides. Market indecision.", emoji: "➕", color: "#94a3b8" },
  { name: "Hammer", hint: "Small body at top, very long lower wick. Bullish reversal.", emoji: "🔨", color: "#34d399" },
  { name: "Shooting Star", hint: "Small body at bottom, long upper wick. Bearish reversal.", emoji: "⭐", color: "#f87171" },
  { name: "Bullish Engulfing", hint: "Green body fully engulfs previous red body.", emoji: "📈", color: "#34d399" },
  { name: "Bearish Engulfing", hint: "Red body fully engulfs previous green body.", emoji: "📉", color: "#f87171" },
  { name: "Morning Star", hint: "3-candle reversal: red, tiny doji, strong green.", emoji: "🌅", color: "#34d399" },
  { name: "Evening Star", hint: "3-candle top reversal: green, tiny doji, strong red.", emoji: "🌆", color: "#f87171" },
  { name: "Inverted Hammer", hint: "Small body at bottom, long upper wick. After downtrend = bullish.", emoji: "🔄", color: "#fbbf24" },
  { name: "Hanging Man", hint: "Small body at top, long lower wick. After uptrend = bearish.", emoji: "🪝", color: "#f87171" },
  { name: "Spinning Top", hint: "Small body, equal wicks both sides. Indecision.", emoji: "🌀", color: "#94a3b8" },
  { name: "Marubozu Bull", hint: "All body, no wicks. Strong bullish momentum.", emoji: "💚", color: "#34d399" },
  { name: "Marubozu Bear", hint: "All body, no wicks. Strong bearish momentum.", emoji: "❤️", color: "#f87171" },
  { name: "Harami Bull", hint: "Small green candle inside previous large red candle.", emoji: "🤰", color: "#34d399" },
  { name: "Harami Bear", hint: "Small red candle inside previous large green candle.", emoji: "🫀", color: "#f87171" },
  { name: "Piercing Line", hint: "Red candle followed by green that closes above midpoint.", emoji: "⚔️", color: "#34d399" },
];

function CandleQuiz({ onClose, plan: _plan }: { onClose: () => void; plan: PlanCode }) {
  const [idx, setIdx] = useState(() => Math.floor(Math.random() * CANDLES.length));
  const [score, setScore] = useState(0);
  const [total, setTotal] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [xpGained, setXpGained] = useState(0);
  const [streak, setStreak] = useState(0);
  const [options, setOptions] = useState<string[]>([]);

  const buildOptions = useCallback((currentIdx: number) => {
    const correct = CANDLES[currentIdx].name;
    const others = shuffle(CANDLES.filter((_, i) => i !== currentIdx))
      .slice(0, 3)
      .map((c) => c.name);
    return shuffle([correct, ...others]);
  }, []);

  useEffect(() => {
    setOptions(buildOptions(idx));
  }, [idx, buildOptions]);

  const candle = CANDLES[idx];

  const pick = (opt: string) => {
    if (answered) return;
    setChosen(opt);
    setAnswered(true);
    setTotal((t) => t + 1);
    if (opt === candle.name) {
      setScore((s) => s + 1);
      const newStreak = incrementStreak("candle_quiz");
      setStreak(newStreak);
      let xp = XP_TABLE.candle_quiz_correct;
      if (newStreak > 0 && newStreak % 5 === 0) xp += XP_TABLE.candle_quiz_streak_5;
      addXP(xp);
      setXpGained((x) => x + xp);
      recordRound("candle_quiz");
    } else {
      resetStreak("candle_quiz");
      setStreak(0);
    }
  };

  const next = () => {
    setAnswered(false);
    setChosen(null);
    const newIdx = Math.floor(Math.random() * CANDLES.length);
    setIdx(newIdx);
  };

  return (
    <Modal onClose={onClose} title="🕯️ Candle Quiz" score={`${score}/${total}`} xp={xpGained}>
      <div className="bg-card rounded-xl p-6 mb-5 text-center border border-white/[0.04]">
        <div className="text-7xl mb-3">{candle.emoji}</div>
        <div className="inline-block px-3 py-1 rounded-full text-xs font-bold mb-3" style={{ backgroundColor: candle.color + "30", color: candle.color }}>
          Pattern hint
        </div>
        <p className="text-slate-300 text-sm italic">&ldquo;{candle.hint}&rdquo;</p>
        {streak >= 3 && (
          <div className="mt-2 inline-flex items-center gap-1 bg-orange-500/10 border border-orange-500/20 rounded-full px-3 py-1">
            <span>🔥</span>
            <span className="text-orange-400 text-xs font-bold">{streak} streak!</span>
          </div>
        )}
      </div>

      <p className="text-slate-300 text-sm mb-4 text-center font-medium">Which candlestick pattern is this?</p>

      <div className="grid grid-cols-2 gap-2 mb-4">
        {options.map((opt) => {
          let cls = "border rounded-xl py-3 px-4 text-sm font-medium transition-all ";
          if (!answered) cls += "border-white/[0.06] bg-white/[0.02] text-slate-200 hover:bg-white/[0.06] hover:border-violet-500/40 cursor-pointer hover:scale-[1.02]";
          else if (opt === candle.name) cls += "border-emerald-500 bg-emerald-500/20 text-emerald-300 scale-[1.02]";
          else if (opt === chosen) cls += "border-rose-500 bg-rose-500/20 text-rose-300";
          else cls += "border-white/[0.06] bg-white/[0.02] text-slate-600";
          return (
            <button key={opt} onClick={() => pick(opt)} className={cls}>{opt}</button>
          );
        })}
      </div>

      {answered && (
        <div className="text-center">
          <div className={`rounded-xl p-3 mb-3 text-sm font-bold ${chosen === candle.name ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-300" : "bg-rose-500/10 border border-rose-500/30 text-rose-300"}`}>
            {chosen === candle.name ? `✅ Correct! +${XP_TABLE.candle_quiz_correct} XP` : `❌ It was: ${candle.name}`}
          </div>
          <button onClick={next} className="bg-violet-500 hover:bg-violet-400 text-white text-sm font-bold px-8 py-2.5 rounded-xl transition-all hover:scale-[1.02] active:scale-95">
            Next →
          </button>
        </div>
      )}
    </Modal>
  );
}

/* ================================================================== */
/*  GAME 2 — Entry Sniper (free: 5 rounds/day)                         */
/* ================================================================== */

type Bar = { open: number; high: number; low: number; close: number; isSignal?: boolean; signalType?: "long" | "short" };

function generateChart(length = 30): Bar[] {
  const bars: Bar[] = [];
  let price = 40000 + Math.random() * 5000;
  for (let i = 0; i < length; i++) {
    const change = (Math.random() - 0.48) * price * 0.02;
    const open = price;
    const close = price + change;
    const high = Math.max(open, close) + Math.random() * Math.abs(change) * 0.5;
    const low = Math.min(open, close) - Math.random() * Math.abs(change) * 0.5;
    bars.push({ open, high, low, close });
    price = close;
  }
  const signalIdx = 10 + Math.floor(Math.random() * 15);
  const signalType = Math.random() > 0.5 ? "long" : "short";
  bars[signalIdx].isSignal = true;
  bars[signalIdx].signalType = signalType;
  return bars;
}

function MiniChart({ bars, onBarClick, revealed }: {
  bars: Bar[];
  onBarClick: (i: number) => void;
  revealed: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Background grid
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (i / 5) * H);
      ctx.lineTo(W, (i / 5) * H);
      ctx.stroke();
    }

    const prices = bars.flatMap((b) => [b.high, b.low]);
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const range = maxP - minP || 1;

    const barW = W / bars.length;
    const pad = 20;

    const toY = (p: number) => pad + ((maxP - p) / range) * (H - pad * 2);

    bars.forEach((bar, i) => {
      const x = i * barW + barW / 2;
      const bullish = bar.close >= bar.open;
      const color = bar.isSignal && revealed
        ? bar.signalType === "long" ? "#34d399" : "#f87171"
        : bullish ? "#34d399" : "#f87171";

      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, toY(bar.high));
      ctx.lineTo(x, toY(bar.low));
      ctx.stroke();

      const bodyTop = toY(Math.max(bar.open, bar.close));
      const bodyBot = toY(Math.min(bar.open, bar.close));
      const bodyH = Math.max(2, bodyBot - bodyTop);
      ctx.fillStyle = color;
      ctx.fillRect(x - barW * 0.3, bodyTop, barW * 0.6, bodyH);

      if (bar.isSignal && revealed) {
        ctx.fillStyle = bar.signalType === "long" ? "#34d399" : "#f87171";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.shadowColor = bar.signalType === "long" ? "#34d399" : "#f87171";
        ctx.shadowBlur = 8;
        ctx.fillText(bar.signalType === "long" ? "▲" : "▼", x, bar.signalType === "long" ? toY(bar.low) + 16 : toY(bar.high) - 6);
        ctx.shadowBlur = 0;
      }
    });
  }, [bars, revealed]);

  return (
    <canvas
      ref={canvasRef}
      width={500}
      height={200}
      className="w-full rounded-xl bg-[#161b22] cursor-crosshair border border-white/[0.04]"
      onClick={(e) => {
        const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
        const x = e.clientX - rect.left;
        const barIdx = Math.floor((x / rect.width) * bars.length);
        onBarClick(Math.max(0, Math.min(bars.length - 1, barIdx)));
      }}
    />
  );
}

function EntrySniper({ onClose, plan }: { onClose: () => void; plan: PlanCode }) {
  const remaining = getRemainingRounds("entry_sniper", plan);
  const [bars, setBars] = useState<Bar[]>(() => generateChart());
  const [clickedBar, setClickedBar] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState(0);
  const [_rounds, setRounds] = useState(0);
  const [xpGained, setXpGained] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);

  useEffect(() => {
    if (revealed) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (timeLeft <= 0) { setRevealed(true); return; }
    const t = setTimeout(() => setTimeLeft((x) => x - 1), 1000);
    return () => clearTimeout(t);
  }, [timeLeft, revealed]);

  const handleBarClick = (i: number) => {
    if (revealed || clickedBar !== null) return;
    setClickedBar(i);
    setRevealed(true);
    recordRound("entry_sniper");

    const signalIdx = bars.findIndex((b) => b.isSignal);
    const diff = Math.abs(i - signalIdx);
    let xp = 0;
    if (diff <= 1) {
      xp = XP_TABLE.entry_sniper_perfect;
      setScore((s) => s + 2);
    } else if (diff <= 3) {
      xp = XP_TABLE.entry_sniper_good;
      setScore((s) => s + 1);
    }
    addXP(xp);
    setXpGained((x) => x + xp);
    setRounds((r) => r + 1);
  };

  const nextRound = () => {
    if (getRemainingRounds("entry_sniper", plan) <= 0) return;
    setBars(generateChart());
    setClickedBar(null);
    setRevealed(false);
    setTimeLeft(30);
  };

  const signalIdx = bars.findIndex((b) => b.isSignal);
  const diff = clickedBar !== null ? Math.abs(clickedBar - signalIdx) : null;
  const grade = diff === null ? null : diff <= 1 ? "Perfect! +20 XP" : diff <= 3 ? "Close! +10 XP" : "Missed — 0 XP";
  const _gradeColor = diff === null ? "" : diff <= 1 ? "text-[#00ff88]" : diff <= 3 ? "text-[#ffaa00]" : "text-[#ff3366]";
  const timerColor = timeLeft <= 10 ? "text-rose-400" : timeLeft <= 20 ? "text-amber-400" : "text-cyan-400";
  const timerPct = (timeLeft / 30) * 100;

  return (
    <Modal onClose={onClose} title="🎯 Entry Sniper" score={`${score} pts`} xp={xpGained}>
      <div className="mb-3 flex items-center justify-between text-sm">
        <span className="text-slate-400">Click where you&apos;d enter a trade</span>
        <div className="flex items-center gap-2">
          <div className="w-16 h-1.5 bg-slate-700 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${timeLeft <= 10 ? "bg-rose-500" : "bg-cyan-500"}`}
              style={{ width: `${timerPct}%` }}
            />
          </div>
          <div className={`font-bold tabular-nums min-w-[36px] text-right ${timerColor}`}>
            {timeLeft}s
          </div>
        </div>
      </div>

      {remaining <= 0 ? (
        <div className="text-center py-8">
          <div className="text-4xl mb-3">⏰</div>
          <p className="text-slate-300 font-semibold mb-2">Daily limit reached</p>
          <p className="text-sm text-slate-500 mb-4">Come back tomorrow or upgrade for unlimited rounds.</p>
          <button onClick={onClose} className="bg-violet-500 hover:bg-violet-400 text-white font-bold px-6 py-2 rounded-xl transition-colors text-sm">
            Close
          </button>
        </div>
      ) : (
        <>
          <MiniChart bars={bars} onBarClick={handleBarClick} revealed={revealed} />

          {revealed && (
            <div className="mt-4 space-y-2">
              <div className={`rounded-xl p-3 text-center font-bold text-sm ${
                diff !== null && diff <= 1 ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-300" :
                diff !== null && diff <= 3 ? "bg-amber-500/10 border border-amber-500/30 text-amber-300" :
                "bg-rose-500/10 border border-rose-500/30 text-rose-300"
              }`}>
                {grade}
              </div>
              <p className="text-xs text-slate-400 text-center">
                Signal at bar {signalIdx + 1} ({bars[signalIdx].signalType?.toUpperCase()})
                {clickedBar !== null && ` — you clicked bar ${clickedBar + 1}`}
              </p>
              {getRemainingRounds("entry_sniper", plan) > 0 ? (
                <button onClick={nextRound} className="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-bold py-2.5 rounded-xl transition-all hover:scale-[1.01] active:scale-95 text-sm">
                  Next Chart ({getRemainingRounds("entry_sniper", plan)} left)
                </button>
              ) : (
                <p className="text-center text-xs text-slate-500">Daily limit reached. Try again tomorrow!</p>
              )}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

/* ================================================================== */
/*  GAME 3 — Order Block Hunt (pro+)                                   */
/* ================================================================== */

type OBBar = { open: number; high: number; low: number; close: number; index: number };

function generateOBChart(): { bars: OBBar[]; obIndex: number; obType: "bullish" | "bearish" } {
  const bars: OBBar[] = [];
  let price = 100;
  const obIndex = 5 + Math.floor(Math.random() * 10);
  const obType: "bullish" | "bearish" = Math.random() > 0.5 ? "bullish" : "bearish";

  for (let i = 0; i < 25; i++) {
    let change: number;
    if (i === obIndex) {
      change = obType === "bullish" ? -3 : 3;
    } else if (i > obIndex && i < obIndex + 3) {
      change = obType === "bullish" ? 5 : -5;
    } else {
      change = (Math.random() - 0.5) * 2;
    }
    const open = price;
    const close = price + change;
    const high = Math.max(open, close) + Math.random() * 0.5;
    const low = Math.min(open, close) - Math.random() * 0.5;
    bars.push({ open, high, low, close, index: i });
    price = close;
  }
  return { bars, obIndex, obType };
}

function OBChart({ bars, obIndex, obType, revealed, onBarClick }: {
  bars: OBBar[];
  obIndex: number;
  obType: "bullish" | "bearish";
  revealed: boolean;
  onBarClick: (i: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (i / 5) * H);
      ctx.lineTo(W, (i / 5) * H);
      ctx.stroke();
    }

    const prices = bars.flatMap((b) => [b.high, b.low]);
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const range = maxP - minP || 1;
    const barW = W / bars.length;
    const pad = 20;
    const toY = (p: number) => pad + ((maxP - p) / range) * (H - pad * 2);

    bars.forEach((bar, i) => {
      const x = i * barW + barW / 2;
      const isOB = i === obIndex && revealed;

      const color = isOB
        ? obType === "bullish" ? "#34d399" : "#f87171"
        : bar.close >= bar.open ? "#34d399" : "#f87171";

      if (isOB) {
        ctx.fillStyle = obType === "bullish" ? "rgba(52,211,153,0.15)" : "rgba(248,113,113,0.15)";
        ctx.fillRect(x - barW * 0.5, toY(bar.high), barW, toY(bar.low) - toY(bar.high));
        ctx.strokeStyle = obType === "bullish" ? "#34d399" : "#f87171";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 2]);
        ctx.strokeRect(x - barW * 0.5, toY(bar.high), barW, toY(bar.low) - toY(bar.high));
        ctx.setLineDash([]);
      }

      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, toY(bar.high));
      ctx.lineTo(x, toY(bar.low));
      ctx.stroke();

      const bodyTop = toY(Math.max(bar.open, bar.close));
      const bodyBot = toY(Math.min(bar.open, bar.close));
      const bodyH = Math.max(2, bodyBot - bodyTop);
      ctx.fillStyle = color;
      ctx.fillRect(x - barW * 0.3, bodyTop, barW * 0.6, bodyH);
    });
  }, [bars, obIndex, obType, revealed]);

  return (
    <canvas
      ref={canvasRef}
      width={500}
      height={200}
      className="w-full rounded-xl bg-[#161b22] cursor-crosshair border border-white/[0.04]"
      onClick={(e) => {
        const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
        const x = e.clientX - rect.left;
        const idx = Math.floor((x / rect.width) * bars.length);
        onBarClick(Math.max(0, Math.min(bars.length - 1, idx)));
      }}
    />
  );
}

function OrderBlockHunt({ onClose, plan: _plan }: { onClose: () => void; plan: PlanCode }) {
  const [state, setState] = useState(() => generateOBChart());
  const [clicked, setClicked] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState(0);
  const [rounds, setRounds] = useState(0);
  const [xpGained, setXpGained] = useState(0);

  const handleClick = (i: number) => {
    if (revealed) return;
    setClicked(i);
    setRevealed(true);
    setRounds((r) => r + 1);
    const diff = Math.abs(i - state.obIndex);
    if (diff <= 1) {
      setScore((s) => s + 1);
      const xp = XP_TABLE.order_block_hunt_correct;
      addXP(xp);
      setXpGained((x) => x + xp);
    }
    recordRound("order_block_hunt");
  };

  const next = () => {
    setState(generateOBChart());
    setClicked(null);
    setRevealed(false);
  };

  const diff = clicked !== null ? Math.abs(clicked - state.obIndex) : null;
  const isCorrect = diff !== null && diff <= 1;

  return (
    <Modal onClose={onClose} title="🧱 Order Block Hunt" score={`${score}/${rounds}`} xp={xpGained}>
      <div className="mb-3 p-3 bg-[#161b22] rounded-xl border border-white/[0.04] text-xs text-slate-400">
        <span className="font-bold text-slate-300">Mission: </span>
        Click the <span className={state.obType === "bullish" ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
          {state.obType === "bullish" ? "Bullish" : "Bearish"}
        </span> Order Block — the last opposite candle before the strong move.
      </div>

      <OBChart {...state} revealed={revealed} onBarClick={handleClick} />

      {revealed && (
        <div className="mt-4 space-y-2">
          <div className={`rounded-xl p-3 text-center font-bold text-sm ${
            isCorrect
              ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border border-rose-500/30 text-rose-300"
          }`}>
            {isCorrect
              ? `✅ Correct! +${XP_TABLE.order_block_hunt_correct} XP — Found the Order Block!`
              : `❌ Missed! The OB was at bar ${state.obIndex + 1}`}
          </div>
          <button onClick={next} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 rounded-xl transition-all hover:scale-[1.01] active:scale-95 text-sm">
            Next Hunt →
          </button>
        </div>
      )}
    </Modal>
  );
}

/* ================================================================== */
/*  GAME 4 — Wave Counter (pro+)                                       */
/* ================================================================== */

const WAVE_QUESTIONS = [
  {
    chart: "📈📉📈",
    context: "Price made a strong move up (Wave 1), pulled back (Wave 2), then launched higher again.",
    question: "The current strong move up is most likely:",
    options: ["Wave 1", "Wave 3", "Wave 5", "Wave A"],
    correct: 1,
    explanation: "Wave 3 is the strongest, longest wave in an Elliott impulse. It can't be the shortest.",
  },
  {
    chart: "📈📉📈📉📈",
    context: "After 5 waves up, price started correcting in a 3-wave pattern (ABC).",
    question: "The 3-wave correction is a:",
    options: ["Impulse Wave", "Correction (ABC)", "Wave 4", "Wave 2"],
    correct: 1,
    explanation: "After a 5-wave impulse, the market corrects in 3 waves (A-B-C). This is Elliott Wave Rule #1.",
  },
  {
    chart: "📈📈📈📉📈",
    context: "Wave 3 just ended at a major high. Price started pulling back in a sideways consolidation.",
    question: "This consolidation is most likely:",
    options: ["Wave 2", "Wave 4", "Wave A", "Wave B"],
    correct: 1,
    explanation: "After Wave 3, price typically consolidates in Wave 4 before the final Wave 5 push.",
  },
  {
    chart: "📉📈📉",
    context: "After a 5-wave impulse up, price dropped (Wave A), bounced partially (Wave B), now dropping again.",
    question: "This final drop is:",
    options: ["Wave 4", "Wave 5", "Wave B", "Wave C"],
    correct: 3,
    explanation: "In a 3-wave correction (ABC), Wave C extends the correction beyond Wave A's low.",
  },
  {
    chart: "📈📉📉📉",
    context: "Wave 1 moved up 100 points. Wave 2 retraced 61.8%. What is the typical Wave 3 target?",
    question: "If Wave 1 = 100 pts, Wave 3 target is typically:",
    options: ["50 points", "100 points", "161.8 points", "261.8 points"],
    correct: 2,
    explanation: "The most common Wave 3 extension is 161.8% of Wave 1 length — the Fibonacci Golden Ratio.",
  },
];

function WaveCounter({ onClose, plan: _plan }: { onClose: () => void; plan: PlanCode }) {
  const [qIdx, setQIdx] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [xpGained, setXpGained] = useState(0);
  const [done, setDone] = useState(false);

  const q = WAVE_QUESTIONS[qIdx];

  const pick = (i: number) => {
    if (chosen !== null) return;
    setChosen(i);
    if (i === q.correct) {
      setScore((s) => s + 1);
      const xp = XP_TABLE.wave_counter_correct;
      addXP(xp);
      setXpGained((x) => x + xp);
    }
    recordRound("wave_counter");
  };

  const next = () => {
    if (qIdx >= WAVE_QUESTIONS.length - 1) { setDone(true); return; }
    setQIdx((i) => i + 1);
    setChosen(null);
  };

  if (done) {
    return (
      <Modal onClose={onClose} title="🌊 Wave Counter" score={`${score}/${WAVE_QUESTIONS.length}`} xp={xpGained}>
        <div className="text-center py-8">
          <div className="text-5xl mb-4">{score >= 4 ? "🏆" : score >= 3 ? "🎯" : "📚"}</div>
          <p className="text-xl font-bold text-white mb-1">
            {score}/{WAVE_QUESTIONS.length} correct
          </p>
          <p className="text-slate-400 text-sm mb-2">+{xpGained} XP earned</p>
          <div className="w-full bg-white/[0.06] rounded-full h-2 mb-6 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-cyan-500 transition-all" style={{ width: `${(score / WAVE_QUESTIONS.length) * 100}%` }} />
          </div>
          <button onClick={onClose} className="bg-teal-500 hover:bg-teal-400 text-white font-bold px-8 py-2.5 rounded-xl transition-all hover:scale-[1.02] active:scale-95 text-sm">
            Finish
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal onClose={onClose} title="🌊 Wave Counter" score={`${score}/${qIdx}`} xp={xpGained}>
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-xs font-bold text-teal-400 uppercase tracking-wider">Q{qIdx + 1}/{WAVE_QUESTIONS.length}</span>
          <div className="flex-1 h-1.5 bg-slate-700 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-teal-500 to-cyan-500 transition-all" style={{ width: `${((qIdx + 1) / WAVE_QUESTIONS.length) * 100}%` }} />
          </div>
        </div>

        <div className="bg-[#161b22] rounded-xl p-4 mb-4 text-center border border-white/[0.04]">
          <div className="text-3xl mb-2">{q.chart}</div>
          <p className="text-slate-300 text-sm leading-relaxed">{q.context}</p>
        </div>

        <p className="text-white font-semibold text-sm mb-3">{q.question}</p>

        <div className="space-y-2">
          {q.options.map((opt, i) => {
            let cls = "w-full text-left px-4 py-3 rounded-xl border text-sm font-medium transition-all ";
            if (chosen === null) cls += "border-white/[0.06] bg-white/[0.02] text-slate-300 hover:bg-white/[0.06] hover:border-teal-500/40 hover:scale-[1.01]";
            else if (i === q.correct) cls += "border-emerald-500 bg-emerald-500/20 text-emerald-300";
            else if (i === chosen) cls += "border-rose-500 bg-rose-500/20 text-rose-300";
            else cls += "border-white/[0.06] bg-white/[0.02] text-slate-600";
            return (
              <button key={i} onClick={() => pick(i)} disabled={chosen !== null} className={cls}>
                {String.fromCharCode(65 + i)}. {opt}
              </button>
            );
          })}
        </div>

        {chosen !== null && (
          <div className={`mt-4 p-3 rounded-xl text-sm ${chosen === q.correct ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-300" : "bg-rose-500/10 border border-rose-500/30 text-rose-300"}`}>
            <p className="font-semibold mb-1">{chosen === q.correct ? "✅ Correct!" : "❌ Incorrect"}</p>
            <p className="text-xs opacity-80">{q.explanation}</p>
          </div>
        )}

        {chosen !== null && (
          <button onClick={next} className="w-full mt-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-white font-bold text-sm transition-all hover:scale-[1.01] active:scale-95">
            {qIdx >= WAVE_QUESTIONS.length - 1 ? "See Results" : "Next Question →"}
          </button>
        )}
      </div>
    </Modal>
  );
}

/* ================================================================== */
/*  GAME 5 — Risk Roulette (premium)                                   */
/* ================================================================== */

function generateRiskScenario() {
  const account = [1000, 2000, 5000, 10000][Math.floor(Math.random() * 4)];
  const riskPct = [1, 2][Math.floor(Math.random() * 2)];
  const entry = Math.round(10000 + Math.random() * 50000);
  const stopDiff = Math.round(entry * 0.005 + Math.random() * entry * 0.01);
  const stop = entry - stopDiff;
  const riskAmount = account * (riskPct / 100);
  const correctSize = parseFloat((riskAmount / stopDiff).toFixed(4));
  return { account, riskPct, entry, stop, stopDiff, riskAmount, correctSize };
}

function RiskRoulette({ onClose, plan: _plan }: { onClose: () => void; plan: PlanCode }) {
  const [scenario, setScenario] = useState(() => generateRiskScenario());
  const [input, setInput] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [rounds, setRounds] = useState(0);
  const [xpGained, setXpGained] = useState(0);

  const userVal = parseFloat(input);
  const isCorrect = !isNaN(userVal) && Math.abs(userVal - scenario.correctSize) / scenario.correctSize < 0.05;

  const submit = () => {
    if (!input) return;
    setSubmitted(true);
    setRounds((r) => r + 1);
    if (isCorrect) {
      setScore((s) => s + 1);
      const xp = XP_TABLE.risk_roulette_correct;
      addXP(xp);
      setXpGained((x) => x + xp);
    }
    recordRound("risk_roulette");
  };

  const next = () => {
    setScenario(generateRiskScenario());
    setInput("");
    setSubmitted(false);
  };

  return (
    <Modal onClose={onClose} title="⚖️ Risk Roulette" score={`${score}/${rounds}`} xp={xpGained}>
      <div className="bg-card rounded-xl p-5 mb-5 border border-white/[0.04]">
        <p className="text-xs text-amber-400 font-bold uppercase tracking-wider mb-3">Trade Scenario</p>
        <div className="grid grid-cols-2 gap-3 text-sm">
          {[
            ["Account Balance", `$${scenario.account.toLocaleString()}`],
            ["Risk Per Trade", `${scenario.riskPct}%`],
            ["Entry Price", `$${scenario.entry.toLocaleString()}`],
            ["Stop-Loss", `$${scenario.stop.toLocaleString()}`],
            ["Risk Amount", `$${scenario.riskAmount.toFixed(2)}`],
            ["Stop Distance", `$${scenario.stopDiff.toLocaleString()}`],
          ].map(([label, val]) => (
            <div key={label} className="bg-slate-900/60 border border-white/[0.04] rounded-xl p-3">
              <p className="text-xs text-slate-500">{label}</p>
              <p className="font-bold text-white">{val}</p>
            </div>
          ))}
        </div>
      </div>

      <p className="text-slate-200 text-sm font-semibold mb-1">
        What is the correct <span className="text-amber-400">position size</span> (in units/coins)?
      </p>
      <p className="text-xs text-slate-600 mb-4">
        Formula: Position Size = Risk Amount ÷ Stop Distance
      </p>

      <div className="flex gap-3 mb-4">
        <input
          type="number"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={submitted}
          placeholder="e.g. 0.0250"
          step="0.0001"
          className="flex-1 rounded-xl bg-[#161b22] border border-white/[0.06] px-4 py-2.5 text-white text-sm placeholder:text-slate-600 focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/20"
        />
        {!submitted && (
          <button
            onClick={submit}
            disabled={!input}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-40 text-sm"
          >
            Submit
          </button>
        )}
      </div>

      {submitted && (
        <div className="space-y-2">
          <div className={`p-3 rounded-xl text-sm font-bold text-center ${isCorrect ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-300" : "bg-rose-500/10 border border-rose-500/30 text-rose-300"}`}>
            {isCorrect ? `✅ Correct! +${XP_TABLE.risk_roulette_correct} XP` : `❌ Incorrect — Correct answer: ${scenario.correctSize}`}
          </div>
          <button onClick={next} className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-2.5 rounded-xl transition-all hover:scale-[1.01] active:scale-95 text-sm">
            Next Scenario →
          </button>
        </div>
      )}
    </Modal>
  );
}

/* ================================================================== */
/*  MODAL WRAPPER                                                       */
/* ================================================================== */

function Modal({ children, onClose, title, score, xp }: {
  children: React.ReactNode;
  onClose: () => void;
  title: string;
  score: string;
  xp: number;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-card rounded-xl border border-white/[0.08] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06] bg-gradient-to-r from-slate-900/60 to-transparent">
          <div className="flex items-center gap-3">
            <h2 className="font-bold text-white text-base">{title}</h2>
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.06] text-slate-300 font-medium">
                {score}
              </span>
              {xp > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 font-bold">
                  +{xp} XP
                </span>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-400 hover:text-white transition-colors flex items-center justify-center"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/* ================================================================== */
/*  GAME CATALOG                                                        */
/* ================================================================== */

type GameCategory = "all" | "quiz" | "simulation" | "arcade";

interface GameDef {
  id: string;
  title: string;
  description: string;
  emoji: string;
  plan: PlanCode;
  category: GameCategory;
  xpReward: string;
  difficulty: 1 | 2 | 3;
  tags: string[];
  color: string;
  border: string;
  href?: string;
  component?: "candle_quiz" | "entry_sniper" | "order_block_hunt" | "wave_counter" | "risk_roulette";
}

const GAMES: GameDef[] = [
  {
    id: "candle_quiz",
    title: "Candle Quiz",
    description: "Identify 15 candlestick patterns from hints. Build pattern recognition skills.",
    emoji: "🕯️",
    plan: "free",
    category: "quiz",
    xpReward: "10-35 XP",
    difficulty: 1,
    tags: ["Candlesticks", "Free", "Pattern"],
    color: "from-violet-500/10 to-purple-500/5",
    border: "border-violet-500/20",
    component: "candle_quiz",
  },
  {
    id: "entry_sniper",
    title: "Entry Sniper",
    description: "Click the exact entry point on a chart. Master precision entry timing.",
    emoji: "🎯",
    plan: "free",
    category: "simulation",
    xpReward: "10-20 XP",
    difficulty: 2,
    tags: ["Entry", "Free (5/day)", "Timing"],
    color: "from-cyan-500/10 to-blue-500/5",
    border: "border-cyan-500/20",
    component: "entry_sniper",
  },
  {
    id: "order_block_hunt",
    title: "Order Block Hunt",
    description: "Find the Order Block zone on real-looking charts. Identify institutional levels.",
    emoji: "🧱",
    plan: "pro",
    category: "simulation",
    xpReward: "30 XP",
    difficulty: 2,
    tags: ["SMC", "Pro", "Order Block"],
    color: "from-indigo-500/10 to-blue-500/5",
    border: "border-indigo-500/20",
    component: "order_block_hunt",
  },
  {
    id: "wave_counter",
    title: "Wave Counter",
    description: "Identify Elliott Wave positions. 5 scenario questions with explanations.",
    emoji: "🌊",
    plan: "pro",
    category: "quiz",
    xpReward: "15 XP",
    difficulty: 3,
    tags: ["Elliott Wave", "Pro", "Theory"],
    color: "from-teal-500/10 to-emerald-500/5",
    border: "border-teal-500/20",
    component: "wave_counter",
  },
  {
    id: "risk_roulette",
    title: "Risk Roulette",
    description: "Calculate position size given account balance, risk %, and stop loss.",
    emoji: "⚖️",
    plan: "premium",
    category: "quiz",
    xpReward: "25 XP",
    difficulty: 3,
    tags: ["Risk Mgmt", "Premium", "Math"],
    color: "from-amber-500/10 to-orange-500/5",
    border: "border-amber-500/20",
    component: "risk_roulette",
  },
  {
    id: "market_pacman",
    title: "Market Pac-Man",
    description: "Eat Order Block pips, hunt whales in fright mode. Learn liquidity concepts.",
    emoji: "🟡",
    plan: "free",
    category: "arcade",
    xpReward: "1-50 XP",
    difficulty: 1,
    tags: ["Arcade", "Liquidity", "Free"],
    color: "from-yellow-500/10 to-amber-500/5",
    border: "border-yellow-500/20",
    href: "/education/games/market-pacman",
  },
  {
    id: "bollinger_storm",
    title: "Bollinger Storm",
    description: "Surf the market river with Lumi. Predict squeeze breakout direction.",
    emoji: "⚡",
    plan: "free",
    category: "arcade",
    xpReward: "30 XP",
    difficulty: 2,
    tags: ["Bollinger", "Free", "Squeeze"],
    color: "from-sky-500/10 to-cyan-500/5",
    border: "border-sky-500/20",
    href: "/education/games/bollinger-storm",
  },
  {
    id: "block_master",
    title: "Block Master",
    description: "Watch animated price patterns and identify OB, BB, or MB blocks.",
    emoji: "🧩",
    plan: "free",
    category: "simulation",
    xpReward: "50 XP",
    difficulty: 3,
    tags: ["SMC", "Free", "Animation"],
    color: "from-indigo-500/10 to-violet-500/5",
    border: "border-indigo-500/20",
    href: "/education/games/block-master",
  },
  {
    id: "shinobi_temple",
    title: "Shinobi Temple",
    description: "Isometric co-op platformer. Place Fibonacci chakra blocks to cross FVG chasms.",
    emoji: "🏯",
    plan: "free",
    category: "arcade",
    xpReward: "5-100 XP",
    difficulty: 2,
    tags: ["Fibonacci", "Isometric", "Free"],
    color: "from-rose-500/10 to-pink-500/5",
    border: "border-rose-500/20",
    href: "/education/games/shinobi-temple",
  },
  {
    id: "rooster_world",
    title: "RoosterVerse",
    description: "3D MMORPG — Asian open world. Raise roosters, explore temples, breed families.",
    emoji: "🐓",
    plan: "free",
    category: "arcade",
    xpReward: "5-100 XP",
    difficulty: 3,
    tags: ["3D", "MMORPG", "Open World", "NEW"],
    color: "from-amber-500/10 to-red-500/5",
    border: "border-amber-500/20",
    href: "/education/games/rooster-world",
  },
  {
    id: "predict",
    title: "Market Predict",
    description: "Bet u2Coin on BTC/ETH/SOL price direction. 1.85x payout if you're right.",
    emoji: "🔮",
    plan: "free",
    category: "simulation",
    xpReward: "u2Coin",
    difficulty: 2,
    tags: ["u2Coin", "Live Price", "Prediction"],
    color: "from-purple-500/10 to-pink-500/5",
    border: "border-purple-500/20",
    href: "/education/games/predict",
  },
  {
    id: "bot_bet",
    title: "Bot Bet",
    description: "Predict whether the AI trading bot's next trade will win or lose. 2x payout.",
    emoji: "🤖",
    plan: "free",
    category: "simulation",
    xpReward: "u2Coin",
    difficulty: 1,
    tags: ["u2Coin", "Bot", "2x"],
    color: "from-emerald-500/10 to-teal-500/5",
    border: "border-emerald-500/20",
    href: "/education/games/bot-bet",
  },
  {
    id: "wallet",
    title: "u2Coin Wallet",
    description: "Manage your u2Coin balance, claim daily bonus, buy coins, view transactions.",
    emoji: "💰",
    plan: "free",
    category: "simulation",
    xpReward: "+500 Daily",
    difficulty: 1,
    tags: ["Wallet", "Daily Bonus", "u2Coin"],
    color: "from-yellow-500/10 to-amber-500/5",
    border: "border-yellow-500/20",
    href: "/education/games/wallet",
  },
];

const CATEGORIES: { key: GameCategory | "all"; label: string; icon: string }[] = [
  { key: "all", label: "All Games", icon: "🎮" },
  { key: "quiz", label: "Quiz", icon: "❓" },
  { key: "simulation", label: "Simulation", icon: "📊" },
  { key: "arcade", label: "Arcade", icon: "🕹️" },
];

const PLAN_COLORS: Record<PlanCode, string> = {
  free: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  pro: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  premium: "text-amber-400 bg-amber-500/10 border-amber-500/20",
};

function DifficultyStars({ level }: { level: 1 | 2 | 3 }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3].map((star) => (
        <svg
          key={star}
          className={`w-3 h-3 ${star <= level ? "text-amber-400" : "text-slate-700"}`}
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </div>
  );
}

/* ================================================================== */
/*  MAIN PAGE                                                           */
/* ================================================================== */

export default function GamesPage() {
  const { user } = useUser();
  const plan: PlanCode = (user?.planCode as PlanCode) || "free";

  const [xp, setXp] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [activeGame, setActiveGame] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<GameCategory | "all">("all");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    setXp(getXP());
  }, []);

  const levelInfo = getLevelInfo(xp);
  const levelPct = getLevelProgress(xp);

  const filteredGames = activeCategory === "all"
    ? GAMES
    : GAMES.filter((g) => g.category === activeCategory);

  const openGame = (game: GameDef) => {
    if (game.href) return; // External games navigate via Link
    if (!canPlayGame(game.id as Parameters<typeof canPlayGame>[0], plan)) return;
    setActiveGame(game.id);
  };

  const closeGame = () => {
    setXp(getXP());
    setActiveGame(null);
  };

  return (
    <div className="min-h-screen bg-background text-white">
      <Navbar />

      {/* Header */}
      <section className="relative overflow-hidden border-b border-white/[0.06]">
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--u2-edu-fun)]/15 via-background to-[var(--u2-edu-accent)]/10 pointer-events-none" />
        <div className="relative max-w-6xl mx-auto px-6 py-12">
          <Link
            href="/education"
            className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white mb-5 transition-colors group"
          >
            <svg className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Education Hub
          </Link>

          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[var(--u2-edu-fun)]/20 to-[var(--u2-edu-accent)]/20 border border-[var(--u2-edu-fun)]/30 flex items-center justify-center text-2xl">
                  🎮
                </div>
                <div>
                  <h1 className="font-display text-3xl font-extrabold">Trading Games</h1>
                  <p className="text-slate-400 text-sm">12 games — learn by playing</p>
                </div>
              </div>
              <p className="text-slate-400 text-sm max-w-xl">
                Every game teaches real trading concepts through interactive play. Earn XP, unlock levels, and master the markets.
              </p>
            </div>

            {/* XP Status */}
            {mounted && (
              <div className="shrink-0 bg-card border border-white/[0.08] rounded-xl p-4 min-w-[180px]">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-base">{levelInfo.level === 1 ? "🌱" : levelInfo.level === 2 ? "📘" : levelInfo.level === 3 ? "⚡" : levelInfo.level === 4 ? "🔥" : "🏆"}</span>
                  <span className="text-sm font-bold text-white">{levelInfo.title}</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden mb-1">
                  <div className="h-full rounded-full bg-gradient-to-r from-[var(--u2-edu-accent)] to-[var(--u2-edu-warm)]" style={{ width: `${levelPct}%` }} />
                </div>
                <div className="text-[10px] text-slate-500">{xp.toLocaleString()} XP · Level {levelInfo.level}</div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Category Filter */}
      <div className="max-w-6xl mx-auto px-6 pt-8 pb-4">
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setActiveCategory(cat.key)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all whitespace-nowrap shrink-0 border ${
                activeCategory === cat.key
                  ? "bg-[var(--u2-edu-accent)]/15 border-[var(--u2-edu-accent)]/30 text-[var(--u2-edu-accent)] shadow-lg shadow-[var(--u2-edu-accent)]/10"
                  : "bg-card border-white/[0.08] text-slate-400 hover:text-white hover:bg-white/[0.05]"
              }`}
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                activeCategory === cat.key ? "bg-[var(--u2-edu-accent)]/20 text-[var(--u2-edu-accent)]" : "bg-white/[0.04] text-slate-500"
              }`}>
                {cat.key === "all" ? GAMES.length : GAMES.filter(g => g.category === cat.key).length}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Games Grid */}
      <section className="max-w-6xl mx-auto px-6 pb-16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredGames.map((game) => {
            const canPlay = canPlayGame(game.id as Parameters<typeof canPlayGame>[0], plan);
            const locked = !canPlay;
            const highScore = mounted && typeof window !== "undefined"
              ? localStorage.getItem(`u2algo_${game.id}_highscore`)
              : null;

            const cardContent = (
              <div className={`group relative flex flex-col rounded-xl border bg-gradient-to-br ${game.color} ${game.border} p-5 transition-all duration-300 ${
                locked
                  ? "opacity-60 cursor-not-allowed"
                  : "hover:scale-[1.02] hover:shadow-xl hover:border-opacity-60 cursor-pointer"
              }`}>
                {/* Lock overlay */}
                {locked && (
                  <div className="absolute inset-0 rounded-xl flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] z-10">
                    <div className="text-center">
                      <div className="text-2xl mb-1">🔒</div>
                      <span className="text-xs font-bold text-slate-400 capitalize">{game.plan} required</span>
                    </div>
                  </div>
                )}

                {/* Card header */}
                <div className="flex items-start justify-between mb-3">
                  <span className="text-3xl group-hover:scale-110 transition-transform duration-300">{game.emoji}</span>
                  <div className="flex flex-col items-end gap-1.5">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border capitalize ${PLAN_COLORS[game.plan]}`}>
                      {game.plan}
                    </span>
                    <DifficultyStars level={game.difficulty} />
                  </div>
                </div>

                {/* Title & description */}
                <h3 className="text-sm font-bold text-white mb-1">{game.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed flex-1 mb-3">{game.description}</p>

                {/* Tags */}
                <div className="flex flex-wrap gap-1 mb-3">
                  {game.tags.map((tag) => (
                    <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.06] text-slate-400">
                      {tag}
                    </span>
                  ))}
                </div>

                {/* Footer: XP reward + high score */}
                <div className="flex items-center justify-between border-t border-white/[0.06] pt-3">
                  <div className="flex items-center gap-1 text-xs text-amber-400 font-semibold">
                    <span>⚡</span>
                    <span>{game.xpReward}</span>
                  </div>
                  {highScore && (
                    <div className="text-[10px] text-slate-500 font-medium">
                      Best: <span className="text-cyan-400">{highScore}</span>
                    </div>
                  )}
                  {!locked && (
                    <div className="flex items-center gap-1 text-xs text-slate-500 group-hover:text-white transition-colors">
                      <span>Play</span>
                      <svg className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  )}
                </div>
              </div>
            );

            if (game.href) {
              return locked ? (
                <div key={game.id}>{cardContent}</div>
              ) : (
                <Link key={game.id} href={game.href}>{cardContent}</Link>
              );
            }

            return (
              <button
                key={game.id}
                type="button"
                className="text-left w-full"
                onClick={() => openGame(game)}
                disabled={locked}
              >
                {cardContent}
              </button>
            );
          })}
        </div>
      </section>

      {/* Wallet CTA */}
      <section className="max-w-6xl mx-auto px-6 pb-16">
        <div className="rounded-xl border border-[var(--u2-edu-warm)]/20 bg-gradient-to-r from-[var(--u2-edu-warm)]/5 to-[var(--u2-edu-warm)]/10 p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="text-4xl">💰</div>
          <div className="flex-1">
            <h3 className="font-bold text-white mb-1">u2Coin — The Education Currency</h3>
            <p className="text-sm text-slate-400">
              Earn u2Coin by playing games and completing challenges. Use it in prediction markets and bot betting.
              Claim your <span className="text-yellow-400 font-semibold">500 u2Coin daily bonus</span> every day.
            </p>
          </div>
          <Link
            href="/education/games/wallet"
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-yellow-500 to-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:from-yellow-400 hover:to-amber-400 transition-colors"
          >
            Open Wallet →
          </Link>
        </div>
      </section>

      {/* Game Modals */}
      {activeGame === "candle_quiz" && <CandleQuiz onClose={closeGame} plan={plan} />}
      {activeGame === "entry_sniper" && <EntrySniper onClose={closeGame} plan={plan} />}
      {activeGame === "order_block_hunt" && <OrderBlockHunt onClose={closeGame} plan={plan} />}
      {activeGame === "wave_counter" && <WaveCounter onClose={closeGame} plan={plan} />}
      {activeGame === "risk_roulette" && <RiskRoulette onClose={closeGame} plan={plan} />}
    </div>
  );
}
