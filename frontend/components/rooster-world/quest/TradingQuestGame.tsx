"use client";

import { useState, useEffect, useCallback, useRef } from "react";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */
interface TradingQuestGameProps {
  questId: string;
  onComplete: (success: boolean, score: number) => void;
  onClose: () => void;
}

type GameType = "rsi_meditation" | "fibonacci_temple" | "bollinger_storm" | "elliott_path" | "risk_dojo";

/* ------------------------------------------------------------------ */
/* Shared UI                                                           */
/* ------------------------------------------------------------------ */
function GameHeader({
  title,
  subtitle,
  timer,
  score,
  maxScore,
  onClose,
}: {
  title: string;
  subtitle: string;
  timer: number;
  score: number;
  maxScore: number;
  onClose: () => void;
}) {
  const timerColor = timer <= 10 ? "text-[#ff3366]" : timer <= 20 ? "text-[#ffaa00]" : "text-white";

  return (
    <div className="flex items-center justify-between border-b border-white/10 bg-black/80 px-4 py-3">
      <div>
        <h3 className="font-display text-sm font-bold text-[#FFD700]">{title}</h3>
        <p className="text-[10px] text-slate-500">{subtitle}</p>
      </div>
      <div className="flex items-center gap-4">
        <div className="text-right">
          <p className="text-[9px] uppercase tracking-wider text-slate-500">Score</p>
          <p className="text-sm font-bold tabular-nums text-[#00f0ff]">
            {score}/{maxScore}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[9px] uppercase tracking-wider text-slate-500">Time</p>
          <p className={`text-sm font-bold tabular-nums ${timerColor}`}>{timer}s</p>
        </div>
        <button
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          {"\u2715"}
        </button>
      </div>
    </div>
  );
}

function ResultScreen({
  passed,
  score,
  maxScore,
  onClose,
}: {
  passed: boolean;
  score: number;
  maxScore: number;
  onClose: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4">
      <div className={`text-6xl ${passed ? "animate-bounce" : ""}`}>
        {passed ? "\u{1F3C6}" : "\u{1F614}"}
      </div>
      <h2 className={`font-display text-2xl font-bold ${passed ? "text-[#FFD700]" : "text-[#ff3366]"}`}>
        {passed ? "Quest Passed!" : "Quest Failed"}
      </h2>
      <p className="text-sm text-slate-400">
        Score: <span className="font-bold text-white">{score}</span> / {maxScore}
      </p>
      <button
        onClick={onClose}
        className="mt-2 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0080ff] px-8 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
      >
        Continue
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* useTimer hook                                                       */
/* ------------------------------------------------------------------ */
function useTimer(seconds: number, onExpire: () => void) {
  const [timeLeft, setTimeLeft] = useState(seconds);
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  // eslint-disable-next-line react-hooks/refs
  onExpireRef.current = onExpire;

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1 && !expiredRef.current) {
          expiredRef.current = true;
          setTimeout(() => onExpireRef.current(), 0);
          return 0;
        }
        return t > 0 ? t - 1 : 0;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return timeLeft;
}

/* ================================================================== */
/* GAME 1: RSI Meditation                                              */
/* ================================================================== */
function RSIMeditation({
  onComplete,
  onClose,
}: {
  onComplete: (success: boolean, score: number) => void;
  onClose: () => void;
}) {
  const MAX_SIGNALS = 10;
  const [prices, setPrices] = useState<number[]>(() => {
    const arr: number[] = [50];
    for (let i = 1; i < 30; i++) arr.push(arr[i - 1] + (Math.random() - 0.5) * 6);
    return arr;
  });
  const [rsi, setRsi] = useState(50);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  /* Generate new price + RSI every 500ms tick effect per round */
  useEffect(() => {
    if (done || round >= MAX_SIGNALS) return;
    const interval = setInterval(() => {
      setPrices((prev) => {
        const last = prev[prev.length - 1];
        const next = last + (Math.random() - 0.5) * 8;
        return [...prev.slice(-40), next];
      });
      setRsi(Math.max(0, Math.min(100, rsi + (Math.random() - 0.5) * 20)));
    }, 500);
    return () => clearInterval(interval);
  }, [round, done, rsi]);

  const handleExpire = useCallback(() => {
    setDone(true);
  }, []);

  const timer = useTimer(60, handleExpire);

  const handleAction = (action: "buy" | "sell") => {
    if (done || round >= MAX_SIGNALS) return;
    const correct =
      (action === "buy" && rsi < 30) || (action === "sell" && rsi > 70);
    if (correct) {
      setScore((s) => s + 1);
      setFeedback("Correct!");
    } else if ((action === "buy" && rsi > 70) || (action === "sell" && rsi < 30)) {
      setFeedback("Wrong signal!");
    } else {
      setFeedback("Neutral zone - risky!");
    }
    const nextRound = round + 1;
    setRound(nextRound);
    /* Generate new RSI for next round */
    const zones = [15, 25, 35, 45, 55, 65, 75, 85];
    setRsi(zones[Math.floor(Math.random() * zones.length)] + Math.random() * 10);
    setTimeout(() => setFeedback(null), 1000);
    if (nextRound >= MAX_SIGNALS) {
      setDone(true);
    }
  };

  useEffect(() => {
    if (done) {
      setTimeout(() => onComplete(score >= 6, score), 300);
    }
  }, [done, score, onComplete]);

  /* Chart rendering */
  const chartWidth = 320;
  const chartHeight = 120;
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const range = maxP - minP || 1;

  const points = prices
    .map((p, i) => {
      const x = (i / (prices.length - 1)) * chartWidth;
      const y = chartHeight - ((p - minP) / range) * chartHeight;
      return `${x},${y}`;
    })
    .join(" ");

  if (done) {
    return (
      <ResultScreen passed={score >= 6} score={score} maxScore={MAX_SIGNALS} onClose={onClose} />
    );
  }

  const rsiColor = rsi < 30 ? "#00ff88" : rsi > 70 ? "#ff3366" : "#94a3b8";

  return (
    <>
      <GameHeader
        title="RSI Meditation"
        subtitle="Buy when oversold (<30), Sell when overbought (>70)"
        timer={timer}
        score={score}
        maxScore={MAX_SIGNALS}
        onClose={onClose}
      />
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        {/* Price chart */}
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
          <svg width={chartWidth} height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
            <polyline
              fill="none"
              stroke="#00f0ff"
              strokeWidth="2"
              points={points}
            />
          </svg>
        </div>

        {/* RSI bar */}
        <div className="w-80">
          <div className="flex justify-between text-[10px] text-slate-500 mb-1">
            <span>0</span>
            <span className="font-bold" style={{ color: rsiColor }}>
              RSI: {Math.round(rsi)}
            </span>
            <span>100</span>
          </div>
          <div className="relative h-4 w-full overflow-hidden rounded-full bg-white/10">
            {/* Zone markers */}
            <div className="absolute left-[30%] top-0 h-full w-px bg-[#00ff88]/30" />
            <div className="absolute left-[70%] top-0 h-full w-px bg-[#ff3366]/30" />
            {/* RSI indicator */}
            <div
              className="absolute top-0 h-full w-2 rounded-full transition-all duration-300"
              style={{
                left: `${Math.min(rsi, 98)}%`,
                backgroundColor: rsiColor,
              }}
            />
          </div>
          <div className="mt-1 flex justify-between text-[8px]">
            <span className="text-[#00ff88]">Oversold</span>
            <span className="text-slate-500">Neutral</span>
            <span className="text-[#ff3366]">Overbought</span>
          </div>
        </div>

        {/* Feedback */}
        <div className="h-6">
          {feedback && (
            <span
              className={`text-sm font-bold ${
                feedback === "Correct!" ? "text-[#00ff88]" : "text-[#ff3366]"
              }`}
            >
              {feedback}
            </span>
          )}
        </div>

        {/* Buttons */}
        <div className="flex gap-4">
          <button
            onClick={() => handleAction("buy")}
            className="rounded-xl bg-gradient-to-r from-[#00ff88] to-[#00c070] px-8 py-3 text-sm font-bold text-black transition-transform active:scale-95"
          >
            BUY
          </button>
          <button
            onClick={() => handleAction("sell")}
            className="rounded-xl bg-gradient-to-r from-[#ff3366] to-[#cc2952] px-8 py-3 text-sm font-bold text-white transition-transform active:scale-95"
          >
            SELL
          </button>
        </div>

        <p className="text-[10px] text-slate-500">
          Round {round + 1}/{MAX_SIGNALS}
        </p>
      </div>
    </>
  );
}

/* ================================================================== */
/* GAME 2: Fibonacci Temple                                            */
/* ================================================================== */
function FibonacciTemple({
  onComplete,
  onClose,
}: {
  onComplete: (success: boolean, score: number) => void;
  onClose: () => void;
}) {
  const FIB_RATIOS = [0.236, 0.382, 0.5, 0.618, 0.786];
  const MAX_ROUNDS = 5;
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [targetRatio, setTargetRatio] = useState(() => FIB_RATIOS[Math.floor(Math.random() * FIB_RATIOS.length)]);
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [done, setDone] = useState(false);

  /* Shuffle platforms each round */
  const [platforms] = useState(() =>
    FIB_RATIOS.map((ratio) => ({
      ratio,
      // Random horizontal offset for variety
      xOffset: 10 + Math.random() * 60,
    })),
  );

  const handleExpire = useCallback(() => {
    setDone(true);
  }, []);

  const timer = useTimer(45, handleExpire);

  const handlePlatformClick = (ratio: number) => {
    if (done || feedback) return;
    const correct = ratio === targetRatio;
    if (correct) {
      setScore((s) => s + 1);
      setFeedback({ correct: true, text: "Perfect landing!" });
    } else {
      setFeedback({ correct: false, text: `Wrong! That's ${ratio}` });
    }
    setTimeout(() => {
      setFeedback(null);
      const next = round + 1;
      setRound(next);
      if (next >= MAX_ROUNDS) {
        setDone(true);
      } else {
        /* Pick a new target that differs from current */
        const others = FIB_RATIOS.filter((r) => r !== targetRatio);
        setTargetRatio(others[Math.floor(Math.random() * others.length)]);
      }
    }, 1000);
  };

  useEffect(() => {
    if (done) {
      setTimeout(() => onComplete(score >= 3, score), 300);
    }
  }, [done, score, onComplete]);

  if (done) {
    return <ResultScreen passed={score >= 3} score={score} maxScore={MAX_ROUNDS} onClose={onClose} />;
  }

  return (
    <>
      <GameHeader
        title="Fibonacci Temple"
        subtitle={`Jump to: ${targetRatio}`}
        timer={timer}
        score={score}
        maxScore={MAX_ROUNDS}
        onClose={onClose}
      />
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        {/* Target display */}
        <div className="rounded-xl border border-[#FFD700]/30 bg-[#FFD700]/[0.06] px-6 py-3 text-center">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Jump to</p>
          <p className="text-3xl font-bold text-[#FFD700]">{targetRatio}</p>
        </div>

        {/* Platform area */}
        <div className="relative h-64 w-full max-w-lg rounded-xl border border-white/[0.06] bg-white/[0.02]">
          {platforms.map((plat) => {
            /* Height inversely proportional to ratio (higher ratio = lower on screen) */
            const yPos = 10 + plat.ratio * 70;
            return (
              <button
                key={plat.ratio}
                onClick={() => handlePlatformClick(plat.ratio)}
                disabled={!!feedback}
                className={`absolute flex h-10 w-24 items-center justify-center rounded-lg border text-xs font-bold transition-all hover:scale-105 active:scale-95 ${
                  feedback && plat.ratio === targetRatio
                    ? "border-[#00ff88]/50 bg-[#00ff88]/20 text-[#00ff88]"
                    : feedback && plat.ratio !== targetRatio
                      ? "border-white/[0.06] bg-white/[0.02] text-slate-500"
                      : "border-[#00f0ff]/30 bg-[#00f0ff]/10 text-[#00f0ff] hover:border-[#00f0ff]/60 hover:bg-[#00f0ff]/20"
                }`}
                style={{
                  left: `${plat.xOffset}%`,
                  top: `${yPos}%`,
                }}
              >
                {plat.ratio}
              </button>
            );
          })}
        </div>

        {/* Feedback */}
        <div className="h-6">
          {feedback && (
            <span
              className={`text-sm font-bold ${
                feedback.correct ? "text-[#00ff88]" : "text-[#ff3366]"
              }`}
            >
              {feedback.text}
            </span>
          )}
        </div>

        <p className="text-[10px] text-slate-500">
          Round {Math.min(round + 1, MAX_ROUNDS)}/{MAX_ROUNDS}
        </p>
      </div>
    </>
  );
}

/* ================================================================== */
/* GAME 3: Bollinger Storm                                             */
/* ================================================================== */
function BollingerStorm({
  onComplete,
  onClose,
}: {
  onComplete: (success: boolean, score: number) => void;
  onClose: () => void;
}) {
  const MAX_ROUNDS = 8;
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [wallGap, setWallGap] = useState(80);
  const [squeezed, setSqueezed] = useState(false);
  const [breakDirection, setBreakDirection] = useState<"left" | "right">("right");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [phase, setPhase] = useState<"closing" | "squeezed" | "choose">("closing");

  const handleExpire = useCallback(() => {
    setDone(true);
  }, []);

  const timer = useTimer(60, handleExpire);

  /* Wall closing animation */
  useEffect(() => {
    if (done || phase !== "closing") return;
    const interval = setInterval(() => {
      setWallGap((g) => {
        if (g <= 20) {
          setSqueezed(true);
          setPhase("squeezed");
          return 20;
        }
        return g - 3;
      });
    }, 80);
    return () => clearInterval(interval);
  }, [done, phase]);

  /* Squeeze alert -> choose phase */
  useEffect(() => {
    if (phase !== "squeezed") return;
    const dir = Math.random() > 0.5 ? "right" : "left";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBreakDirection(dir);
    const t = setTimeout(() => setPhase("choose"), 800);
    return () => clearTimeout(t);
  }, [phase]);

  const handleChoice = (dir: "left" | "right") => {
    if (phase !== "choose" || done) return;
    const correct = dir === breakDirection;
    if (correct) {
      setScore((s) => s + 1);
      setFeedback("Breakout caught!");
    } else {
      setFeedback("Wrong direction!");
    }
    setTimeout(() => {
      setFeedback(null);
      const next = round + 1;
      setRound(next);
      if (next >= MAX_ROUNDS) {
        setDone(true);
      } else {
        setWallGap(70 + Math.random() * 20);
        setSqueezed(false);
        setPhase("closing");
      }
    }, 800);
  };

  useEffect(() => {
    if (done) {
      setTimeout(() => onComplete(score >= 5, score), 300);
    }
  }, [done, score, onComplete]);

  if (done) {
    return <ResultScreen passed={score >= 5} score={score} maxScore={MAX_ROUNDS} onClose={onClose} />;
  }

  const leftWallPos = 50 - wallGap / 2;
  const rightWallPos = 50 + wallGap / 2;

  return (
    <>
      <GameHeader
        title="Bollinger Storm"
        subtitle="Wait for squeeze, then pick breakout direction!"
        timer={timer}
        score={score}
        maxScore={MAX_ROUNDS}
        onClose={onClose}
      />
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        {/* Bollinger visualization */}
        <div className="relative h-40 w-full max-w-md rounded-xl border border-white/[0.06] bg-white/[0.02] overflow-hidden">
          {/* Left wall */}
          <div
            className="absolute top-0 h-full w-4 bg-gradient-to-r from-[#ff3366] to-[#ff3366]/50 transition-all duration-100 rounded-r"
            style={{ left: `${leftWallPos}%` }}
          />
          {/* Right wall */}
          <div
            className="absolute top-0 h-full w-4 bg-gradient-to-l from-[#ff3366] to-[#ff3366]/50 transition-all duration-100 rounded-l"
            style={{ left: `${rightWallPos}%` }}
          />
          {/* Center price line */}
          <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#00f0ff] shadow-[0_0_8px_rgba(0,240,255,0.5)]" />

          {/* Squeeze alert */}
          {squeezed && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="animate-pulse rounded-lg bg-[#ffaa00]/20 px-4 py-2 text-lg font-bold text-[#ffaa00]">
                SQUEEZE!
              </span>
            </div>
          )}

          {/* Breakout arrow hint during choose phase */}
          {phase === "choose" && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-sm font-bold text-white animate-pulse">
                Which way will it break?
              </span>
            </div>
          )}
        </div>

        {/* Feedback */}
        <div className="h-6">
          {feedback && (
            <span
              className={`text-sm font-bold ${
                feedback === "Breakout caught!" ? "text-[#00ff88]" : "text-[#ff3366]"
              }`}
            >
              {feedback}
            </span>
          )}
        </div>

        {/* Direction buttons */}
        <div className="flex gap-6">
          <button
            onClick={() => handleChoice("left")}
            disabled={phase !== "choose"}
            className="rounded-xl border border-white/10 bg-white/[0.03] px-8 py-3 text-sm font-bold text-white transition-all hover:bg-white/[0.08] disabled:opacity-30 active:scale-95"
          >
            {"\u2190"} LEFT
          </button>
          <button
            onClick={() => handleChoice("right")}
            disabled={phase !== "choose"}
            className="rounded-xl border border-white/10 bg-white/[0.03] px-8 py-3 text-sm font-bold text-white transition-all hover:bg-white/[0.08] disabled:opacity-30 active:scale-95"
          >
            RIGHT {"\u2192"}
          </button>
        </div>

        <p className="text-[10px] text-slate-500">
          Round {Math.min(round + 1, MAX_ROUNDS)}/{MAX_ROUNDS}
        </p>
      </div>
    </>
  );
}

/* ================================================================== */
/* GAME 4: Elliott Path                                                */
/* ================================================================== */
function ElliottPath({
  onComplete,
  onClose,
}: {
  onComplete: (success: boolean, score: number) => void;
  onClose: () => void;
}) {
  const COLS = 10;
  const ROWS = 6;
  const CHECKPOINTS = ["1", "2", "3", "4", "5", "A", "B", "C"];

  /* Fixed checkpoint positions */
  const [checkpointPositions] = useState(() => {
    const positions: Record<string, { row: number; col: number }> = {};
    const usedCells = new Set<string>();
    CHECKPOINTS.forEach((cp, idx) => {
      let r: number, c: number;
      /* Spread checkpoints across columns */
      const minCol = Math.floor((idx / CHECKPOINTS.length) * COLS);
      const maxCol = Math.min(minCol + 2, COLS - 1);
      do {
        r = Math.floor(Math.random() * ROWS);
        c = minCol + Math.floor(Math.random() * (maxCol - minCol + 1));
      } while (usedCells.has(`${r},${c}`));
      usedCells.add(`${r},${c}`);
      positions[cp] = { row: r, col: c };
    });
    return positions;
  });

  const [currentIdx, setCurrentIdx] = useState(0);
  const [completedCheckpoints, setCompletedCheckpoints] = useState<string[]>([]);
  const [wrongFlash, setWrongFlash] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [score, setScore] = useState(0);

  const handleExpire = useCallback(() => {
    setDone(true);
  }, []);

  const timer = useTimer(60, handleExpire);

  const handleCheckpointClick = (cp: string) => {
    if (done) return;
    if (cp === CHECKPOINTS[currentIdx]) {
      setCompletedCheckpoints((prev) => [...prev, cp]);
      const nextIdx = currentIdx + 1;
      setCurrentIdx(nextIdx);
      setScore(nextIdx);
      if (nextIdx >= CHECKPOINTS.length) {
        setDone(true);
      }
    } else {
      /* Wrong order: reset */
      setWrongFlash(cp);
      setCurrentIdx(0);
      setCompletedCheckpoints([]);
      setScore(0);
      setTimeout(() => setWrongFlash(null), 500);
    }
  };

  useEffect(() => {
    if (done) {
      const passed = completedCheckpoints.length >= CHECKPOINTS.length;
      setTimeout(() => onComplete(passed, completedCheckpoints.length), 300);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, completedCheckpoints, onComplete]);

  if (done) {
    const passed = completedCheckpoints.length >= CHECKPOINTS.length;
    return (
      <ResultScreen
        passed={passed}
        score={completedCheckpoints.length}
        maxScore={CHECKPOINTS.length}
        onClose={onClose}
      />
    );
  }

  return (
    <>
      <GameHeader
        title="Elliott Path"
        subtitle={`Click checkpoints in order: ${CHECKPOINTS.join(" \u2192 ")}`}
        timer={timer}
        score={score}
        maxScore={CHECKPOINTS.length}
        onClose={onClose}
      />
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        {/* Current target */}
        <div className="rounded-lg border border-[#00f0ff]/30 bg-[#00f0ff]/10 px-4 py-2">
          <span className="text-xs text-slate-400">Next: </span>
          <span className="font-bold text-[#00f0ff]">{CHECKPOINTS[currentIdx]}</span>
        </div>

        {/* Grid */}
        <div
          className="relative rounded-xl border border-white/[0.06] bg-white/[0.02] p-2"
          style={{ width: COLS * 56 + 16, height: ROWS * 48 + 16 }}
        >
          {/* Grid lines */}
          {Array.from({ length: ROWS }).map((_, r) =>
            Array.from({ length: COLS }).map((_, c) => (
              <div
                key={`${r}-${c}`}
                className="absolute rounded border border-white/[0.03]"
                style={{
                  left: 8 + c * 56,
                  top: 8 + r * 48,
                  width: 48,
                  height: 40,
                }}
              />
            )),
          )}

          {/* Checkpoints */}
          {CHECKPOINTS.map((cp) => {
            const pos = checkpointPositions[cp];
            if (!pos) return null;
            const isCompleted = completedCheckpoints.includes(cp);
            const isCurrent = CHECKPOINTS[currentIdx] === cp;
            const isWrong = wrongFlash === cp;

            return (
              <button
                key={cp}
                onClick={() => handleCheckpointClick(cp)}
                className={`absolute flex h-10 w-12 items-center justify-center rounded-lg text-xs font-bold transition-all ${
                  isCompleted
                    ? "border border-[#00ff88]/50 bg-[#00ff88]/20 text-[#00ff88]"
                    : isCurrent
                      ? "border border-[#00f0ff]/50 bg-[#00f0ff]/20 text-[#00f0ff] animate-pulse"
                      : isWrong
                        ? "border border-[#ff3366]/50 bg-[#ff3366]/20 text-[#ff3366]"
                        : "border border-[#FFD700]/30 bg-[#FFD700]/10 text-[#FFD700] hover:bg-[#FFD700]/20"
                }`}
                style={{
                  left: 8 + pos.col * 56,
                  top: 8 + pos.row * 48,
                }}
              >
                {isCompleted ? "\u2714" : cp}
              </button>
            );
          })}
        </div>

        <p className="text-[10px] text-slate-500">
          Wrong order resets progress!
        </p>
      </div>
    </>
  );
}

/* ================================================================== */
/* GAME 5: Risk Dojo                                                   */
/* ================================================================== */
interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const RISK_DOJO_QUESTIONS: QuizQuestion[] = [
  {
    question: "What is the maximum risk per trade recommended in professional risk management?",
    options: ["1%", "2%", "5%", "10%"],
    correctIndex: 1,
    explanation: "The 2% rule: never risk more than 2% of your account on a single trade.",
  },
  {
    question: "Position Size = (Account * Risk%) / |Entry - SL|. If Account=$10,000, Risk=2%, Entry=$100, SL=$95, what is the position size?",
    options: ["20 shares", "40 shares", "100 shares", "200 shares"],
    correctIndex: 1,
    explanation: "$10,000 * 0.02 = $200 risk. |$100 - $95| = $5 per share. $200/$5 = 40 shares.",
  },
  {
    question: "When TP1 is hit (60% of position), what should you do with the stop-loss?",
    options: ["Keep it at original level", "Move it to breakeven", "Remove it entirely", "Move it to TP2"],
    correctIndex: 1,
    explanation: "After TP1 fills 60% of position, move SL to breakeven to protect profits.",
  },
  {
    question: "A kill switch should trigger at what drawdown level?",
    options: ["5%", "10%", "15%", "25%"],
    correctIndex: 2,
    explanation: "15% drawdown triggers the kill switch. It must be DB-backed, never in-memory only.",
  },
  {
    question: "What is the maximum daily trade limit for risk control?",
    options: ["3 trades", "5 trades", "10 trades", "Unlimited"],
    correctIndex: 2,
    explanation: "Maximum 10 trades per day prevents overtrading and emotional decisions.",
  },
  {
    question: "Which formula is used for position sizing with Kelly Criterion (Half-Kelly)?",
    options: [
      "f = (p - q) / b",
      "f = max(0, ((b*p - q) / b) / 2)",
      "f = b * p / q",
      "f = p * b - q",
    ],
    correctIndex: 1,
    explanation: "Half-Kelly: f = max(0, ((b*p - q) / b) / 2) where b=win/loss ratio, p=win rate, q=1-p.",
  },
  {
    question: "What is the maximum exposure allowed per single asset?",
    options: ["10%", "15%", "25%", "50%"],
    correctIndex: 2,
    explanation: "Max exposure per asset is 25% to ensure proper diversification.",
  },
  {
    question: "Dynamic SL calculation using ATR: SL = entry - X * ATR. What is X typically?",
    options: ["0.5", "1.0", "1.5", "3.0"],
    correctIndex: 2,
    explanation: "SL = entry - 1.5 * ATR and TP = entry + 2.0 * ATR for a favorable risk-reward ratio.",
  },
];

function RiskDojo({
  onComplete,
  onClose,
}: {
  onComplete: (success: boolean, score: number) => void;
  onClose: () => void;
}) {
  const MAX_QUESTIONS = 5;
  const [questions] = useState<QuizQuestion[]>(() => {
    const shuffled = [...RISK_DOJO_QUESTIONS].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, MAX_QUESTIONS);
  });
  const [qIdx, setQIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [done, setDone] = useState(false);

  const handleExpire = useCallback(() => {
    setDone(true);
  }, []);

  const timer = useTimer(60, handleExpire);

  const currentQ = questions[qIdx];

  const handleSelect = (idx: number) => {
    if (selected !== null || done || !currentQ) return;
    setSelected(idx);
    if (idx === currentQ.correctIndex) {
      setScore((s) => s + 1);
    }
    setShowExplanation(true);

    setTimeout(() => {
      setSelected(null);
      setShowExplanation(false);
      const next = qIdx + 1;
      if (next >= MAX_QUESTIONS) {
        setDone(true);
      } else {
        setQIdx(next);
      }
    }, 2500);
  };

  useEffect(() => {
    if (done) {
      setTimeout(() => onComplete(score >= 3, score), 300);
    }
  }, [done, score, onComplete]);

  if (done) {
    return (
      <ResultScreen passed={score >= 3} score={score} maxScore={MAX_QUESTIONS} onClose={onClose} />
    );
  }

  if (!currentQ) return null;

  return (
    <>
      <GameHeader
        title="Risk Dojo"
        subtitle="Test your risk management knowledge"
        timer={timer}
        score={score}
        maxScore={MAX_QUESTIONS}
        onClose={onClose}
      />
      <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
        {/* Question number */}
        <div className="flex gap-2">
          {questions.map((_, i) => (
            <div
              key={i}
              className={`h-2 w-8 rounded-full ${
                i < qIdx
                  ? "bg-[#00f0ff]"
                  : i === qIdx
                    ? "bg-[#FFD700]"
                    : "bg-white/10"
              }`}
            />
          ))}
        </div>

        {/* Question */}
        <div className="max-w-lg rounded-xl border border-white/[0.06] bg-white/[0.02] p-6">
          <p className="text-sm leading-relaxed text-white">{currentQ.question}</p>
        </div>

        {/* Options */}
        <div className="grid w-full max-w-lg gap-2">
          {currentQ.options.map((opt, i) => {
            let btnClass = "border-white/[0.06] bg-white/[0.02] text-slate-300 hover:bg-white/[0.05]";
            if (selected !== null) {
              if (i === currentQ.correctIndex) {
                btnClass = "border-[#00ff88]/50 bg-[#00ff88]/10 text-[#00ff88]";
              } else if (i === selected && i !== currentQ.correctIndex) {
                btnClass = "border-[#ff3366]/50 bg-[#ff3366]/10 text-[#ff3366]";
              } else {
                btnClass = "border-white/[0.03] bg-white/[0.01] text-slate-400";
              }
            }

            return (
              <button
                key={i}
                onClick={() => handleSelect(i)}
                disabled={selected !== null}
                className={`rounded-lg border px-4 py-3 text-left text-sm transition-all ${btnClass}`}
              >
                <span className="mr-2 font-bold text-slate-500">
                  {String.fromCharCode(65 + i)}.
                </span>
                {opt}
              </button>
            );
          })}
        </div>

        {/* Explanation */}
        {showExplanation && (
          <div className="max-w-lg rounded-lg border border-[#00f0ff]/20 bg-[#00f0ff]/[0.06] px-4 py-3">
            <p className="text-xs text-[#00f0ff] leading-relaxed">{currentQ.explanation}</p>
          </div>
        )}
      </div>
    </>
  );
}

/* ================================================================== */
/* Main Container                                                      */
/* ================================================================== */
const GAME_MAP: Record<GameType, string> = {
  rsi_meditation: "RSI Meditation",
  fibonacci_temple: "Fibonacci Temple",
  bollinger_storm: "Bollinger Storm",
  elliott_path: "Elliott Path",
  risk_dojo: "Risk Dojo",
};

export function TradingQuestGame({ questId, onComplete, onClose }: TradingQuestGameProps) {
  const gameType = questId as GameType;
  const isValid = gameType in GAME_MAP;

  if (!isValid) {
    return (
      <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/90">
        <div className="text-center">
          <p className="text-sm text-[#ff3366]">Unknown quest game: {questId}</p>
          <button
            onClick={onClose}
            className="mt-4 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0080ff] px-6 py-2 text-sm font-bold text-white"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex flex-col bg-black/95 backdrop-blur-sm">
      {gameType === "rsi_meditation" && (
        <RSIMeditation onComplete={onComplete} onClose={onClose} />
      )}
      {gameType === "fibonacci_temple" && (
        <FibonacciTemple onComplete={onComplete} onClose={onClose} />
      )}
      {gameType === "bollinger_storm" && (
        <BollingerStorm onComplete={onComplete} onClose={onClose} />
      )}
      {gameType === "elliott_path" && (
        <ElliottPath onComplete={onComplete} onClose={onClose} />
      )}
      {gameType === "risk_dojo" && (
        <RiskDojo onComplete={onComplete} onClose={onClose} />
      )}
    </div>
  );
}
