"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { addXP, getXP, getLevelInfo, XP_TABLE } from "@/lib/game-engine";

/* ================================================================ */
/*  SMC BLOCK DEFINITIONS                                            */
/* ================================================================ */

type BlockId = "OB" | "BB" | "MB";

const BLOCK_LORE: Record<BlockId, {
  id: BlockId; name: string; icon: string; color: string;
  metaphor: string; desc: string;
}> = {
  OB: {
    id: "OB",
    name: "Order Block",
    icon: "\u{1F6E1}\uFE0F",
    color: "emerald",
    metaphor: "Safe Haven",
    desc: "The last opposite candle before a major move (BOS). Price returns here to gather strength.",
  },
  BB: {
    id: "BB",
    name: "Breaker Block",
    icon: "\u2694\uFE0F",
    color: "rose",
    metaphor: "Broken Bridge",
    desc: "When price sweeps liquidity above a high then aggressively reverses, old support becomes strong resistance.",
  },
  MB: {
    id: "MB",
    name: "Mitigation Block",
    icon: "\u{1F3F0}",
    color: "amber",
    metaphor: "Abandoned Castle",
    desc: "When price fails to make a new high (no liquidity grab) and breaks down. Institutions mitigate losses here.",
  },
};

/* ================================================================ */
/*  PRICE PATTERNS DATABASE                                          */
/* ================================================================ */

type PathPoint = {
  x: number; y: number;
  isBlock?: boolean; label?: string;
  isBOS?: boolean; isSweep?: boolean; isFail?: boolean;
  isCHOCH?: boolean; isRetest?: boolean;
};

type Pattern = {
  id: number;
  type: BlockId;
  title: string;
  path: PathPoint[];
  correctEnd: { x: number; y: number };
  wrongEnd: { x: number; y: number };
  explanation: string;
};

const PATTERNS: Pattern[] = [
  {
    id: 1,
    type: "OB",
    title: "Bullish Order Block",
    path: [
      { x: 0, y: 70 },
      { x: 20, y: 50 },
      { x: 30, y: 80, isBlock: true, label: "Last Drop" },
      { x: 50, y: 20, isBOS: true, label: "BOS (Break)" },
      { x: 75, y: 75, isRetest: true },
    ],
    correctEnd: { x: 100, y: 10 },
    wrongEnd: { x: 100, y: 100 },
    explanation: "Price broke structure upward (BOS). The return zone is the last bearish candle before the rally \u2014 the Order Block.",
  },
  {
    id: 2,
    type: "BB",
    title: "Bearish Breaker Block",
    path: [
      { x: 0, y: 60 },
      { x: 20, y: 40, isBlock: true },
      { x: 35, y: 65 },
      { x: 50, y: 20, isSweep: true, label: "Liquidity Swept (HH)" },
      { x: 70, y: 85, isCHOCH: true, label: "CHOCH (Break)" },
      { x: 85, y: 40, isRetest: true },
    ],
    correctEnd: { x: 100, y: 95 },
    wrongEnd: { x: 100, y: 5 },
    explanation: "Price swept the previous high (took liquidity), then broke structure down. Old support became a Breaker Block (resistance)!",
  },
  {
    id: 3,
    type: "MB",
    title: "Bearish Mitigation Block",
    path: [
      { x: 0, y: 50 },
      { x: 20, y: 30, isBlock: true },
      { x: 35, y: 60 },
      { x: 50, y: 45, isFail: true, label: "Failed High (LH)" },
      { x: 70, y: 90, isBOS: true, label: "BOS" },
      { x: 85, y: 30, isRetest: true },
    ],
    correctEnd: { x: 100, y: 100 },
    wrongEnd: { x: 100, y: 0 },
    explanation: "Price FAILED to make a new high (no liquidity grab), then broke down. This retest zone is a Mitigation Block \u2014 institutions closing losing positions at breakeven.",
  },
  {
    id: 4,
    type: "OB",
    title: "Bearish Order Block",
    path: [
      { x: 0, y: 30 },
      { x: 20, y: 50 },
      { x: 30, y: 20, isBlock: true, label: "Last Rally" },
      { x: 50, y: 80, isBOS: true, label: "BOS (Breakdown)" },
      { x: 75, y: 25, isRetest: true },
    ],
    correctEnd: { x: 100, y: 90 },
    wrongEnd: { x: 100, y: 5 },
    explanation: "Price broke structure downward (BOS). The return zone is the last bullish candle before the drop \u2014 a bearish Order Block.",
  },
  {
    id: 5,
    type: "BB",
    title: "Bullish Breaker Block",
    path: [
      { x: 0, y: 40 },
      { x: 20, y: 60, isBlock: true },
      { x: 35, y: 35 },
      { x: 50, y: 80, isSweep: true, label: "Liquidity Swept (LL)" },
      { x: 70, y: 15, isCHOCH: true, label: "CHOCH (Reversal)" },
      { x: 85, y: 60, isRetest: true },
    ],
    correctEnd: { x: 100, y: 5 },
    wrongEnd: { x: 100, y: 95 },
    explanation: "Price swept the previous low (took sell-side liquidity), then reversed hard upward. Old resistance became a bullish Breaker Block (support)!",
  },
  {
    id: 6,
    type: "MB",
    title: "Bullish Mitigation Block",
    path: [
      { x: 0, y: 50 },
      { x: 20, y: 70, isBlock: true },
      { x: 35, y: 40 },
      { x: 50, y: 55, isFail: true, label: "Failed Low (HL)" },
      { x: 70, y: 10, isBOS: true, label: "BOS (Breakout)" },
      { x: 85, y: 65, isRetest: true },
    ],
    correctEnd: { x: 100, y: 5 },
    wrongEnd: { x: 100, y: 95 },
    explanation: "Price FAILED to make a new low (no sell-side grab), then broke up. This is a bullish Mitigation Block \u2014 longs mitigating losses.",
  },
];

/* ================================================================ */
/*  ENGINE STATE                                                      */
/* ================================================================ */

type EngineState = {
  progress: number;
  currentPointIdx: number;
  animationId: number | null;
  points: PathPoint[];
  retestPaused: boolean;
  answeredCorrectly: boolean | null;
};

type GameState = "menu" | "playing" | "questioning" | "feedback" | "gameover";
type FeedbackType = { type: "success" | "error"; text: string } | null;

export default function BlockMasterPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [gameState, setGameState] = useState<GameState>("menu");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [round, setRound] = useState(0);
  const [currentPattern, setCurrentPattern] = useState<Pattern | null>(null);
  const [feedback, setFeedback] = useState<FeedbackType>(null);
  const [totalXp, setTotalXp] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);

  const engine = useRef<EngineState>({
    progress: 0,
    currentPointIdx: 0,
    animationId: null,
    points: [],
    retestPaused: false,
    answeredCorrectly: null,
  });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTotalXp(getXP());
  }, []);

  const startNextRound = () => {
    const randomPattern = PATTERNS[Math.floor(Math.random() * PATTERNS.length)];
    setCurrentPattern(randomPattern);
    engine.current = {
      progress: 0,
      currentPointIdx: 0,
      animationId: null,
      points: [],
      retestPaused: false,
      answeredCorrectly: null,
    };
    setFeedback(null);
    setRound((r) => r + 1);
    setGameState("playing");
  };

  const startGame = () => {
    setScore(0);
    setLives(3);
    setRound(0);
    setSessionXp(0);
    startNextRound();
  };

  /* ================================================================ */
  /*  GAME LOOP                                                        */
  /* ================================================================ */

  useEffect(() => {
    if (gameState !== "playing" && gameState !== "questioning" && gameState !== "feedback") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const state = engine.current;
    const pattern = currentPattern;
    if (!pattern) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (parent) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
      }
    };
    window.addEventListener("resize", resize);
    resize();

    const getX = (percent: number) => (percent / 100) * canvas.width;
    const getY = (percent: number) => (percent / 100) * canvas.height;

    const drawLoop = () => {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Grid
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1;
      for (let i = 0; i < 10; i++) {
        ctx.beginPath();
        ctx.moveTo(0, (i / 10) * canvas.height);
        ctx.lineTo(canvas.width, (i / 10) * canvas.height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo((i / 10) * canvas.width, 0);
        ctx.lineTo((i / 10) * canvas.width, canvas.height);
        ctx.stroke();
      }

      // Animation progress
      if (gameState === "playing" && !state.retestPaused) {
        state.progress += 0.03;
        const nextPt = pattern.path[state.currentPointIdx + 1];
        if (nextPt) {
          if (state.progress >= 1) {
            state.progress = 0;
            state.currentPointIdx++;
            state.points.push({ ...nextPt });
            if (nextPt.isRetest) {
              state.retestPaused = true;
              setGameState("questioning");
            }
          }
        }
      }

      if (gameState === "feedback") {
        state.progress += 0.02;
        if (state.progress > 1) state.progress = 1;
      }

      // Draw price line
      ctx.beginPath();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 4;
      ctx.shadowColor = "#0284c7";
      ctx.shadowBlur = 10;

      const startPt = pattern.path[0];
      ctx.moveTo(getX(startPt.x), getY(startPt.y));

      state.points.forEach((pt) => ctx.lineTo(getX(pt.x), getY(pt.y)));

      // Current animation segment
      if (gameState === "playing" && !state.retestPaused) {
        const cPt = pattern.path[state.currentPointIdx];
        const nPt = pattern.path[state.currentPointIdx + 1];
        if (nPt) {
          const cX = cPt.x + (nPt.x - cPt.x) * state.progress;
          const cY = cPt.y + (nPt.y - cPt.y) * state.progress;
          ctx.lineTo(getX(cX), getY(cY));
        }
      }

      // Feedback final line
      if (gameState === "feedback" && state.answeredCorrectly !== null) {
        const lastPt = pattern.path[pattern.path.length - 1];
        const endPt = state.answeredCorrectly ? pattern.correctEnd : pattern.wrongEnd;
        const cX = lastPt.x + (endPt.x - lastPt.x) * state.progress;
        const cY = lastPt.y + (endPt.y - lastPt.y) * state.progress;
        ctx.lineTo(getX(cX), getY(cY));
        ctx.strokeStyle = state.answeredCorrectly ? "#10b981" : "#ef4444";
      }

      ctx.stroke();
      ctx.shadowBlur = 0;

      // Draw block zones and labels
      state.points.forEach((pt) => {
        if (pt.isBlock) {
          ctx.fillStyle = "rgba(148, 163, 184, 0.15)";
          ctx.fillRect(0, getY(pt.y) - 25, canvas.width, 50);
          ctx.setLineDash([5, 5]);
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, getY(pt.y));
          ctx.lineTo(canvas.width, getY(pt.y));
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (pt.label) {
          ctx.fillStyle = pt.isSweep ? "#f43f5e" : pt.isFail ? "#f59e0b" : "#10b981";
          ctx.font = "bold 12px Arial";
          ctx.textAlign = "center";
          ctx.fillText(pt.label, getX(pt.x), getY(pt.y) - 18);
          ctx.beginPath();
          ctx.arc(getX(pt.x), getY(pt.y), 5, 0, Math.PI * 2);
          ctx.fill();
        }

        if (pt.isRetest && gameState === "questioning") {
          ctx.fillStyle = "#fff";
          ctx.font = "28px Arial";
          ctx.textAlign = "center";
          ctx.fillText("\u2753", getX(pt.x), getY(pt.y) - 28);
          ctx.beginPath();
          ctx.arc(getX(pt.x), getY(pt.y), 15 + Math.sin(Date.now() / 100) * 5, 0, Math.PI * 2);
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      });

      // Lumi character
      let lumiX: number | null = null;
      let lumiY: number | null = null;

      if (gameState === "feedback" && state.answeredCorrectly !== null) {
        const lastPt = pattern.path[pattern.path.length - 1];
        const endPt = state.answeredCorrectly ? pattern.correctEnd : pattern.wrongEnd;
        lumiX = getX(lastPt.x + (endPt.x - lastPt.x) * state.progress);
        lumiY = getY(lastPt.y + (endPt.y - lastPt.y) * state.progress);
      } else if (state.retestPaused && state.points.length > 0) {
        const lastPt = state.points[state.points.length - 1];
        lumiX = getX(lastPt.x);
        lumiY = getY(lastPt.y);
      } else {
        const cPt = pattern.path[state.currentPointIdx];
        const nPt = pattern.path[state.currentPointIdx + 1];
        if (nPt) {
          lumiX = getX(cPt.x + (nPt.x - cPt.x) * state.progress);
          lumiY = getY(cPt.y + (nPt.y - cPt.y) * state.progress);
        }
      }

      if (lumiX !== null && lumiY !== null) {
        ctx.font = "24px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("\u{1F9D9}\u200D\u2642\uFE0F", lumiX, lumiY);
      }

      state.animationId = requestAnimationFrame(drawLoop);
    };

    drawLoop();
    return () => {
      if (engine.current.animationId) cancelAnimationFrame(engine.current.animationId);
      window.removeEventListener("resize", resize);
    };
  }, [gameState, currentPattern]);

  /* ================================================================ */
  /*  ANSWER HANDLING                                                   */
  /* ================================================================ */

  const handleAnswer = (blockId: BlockId) => {
    if (!currentPattern) return;
    const isCorrect = blockId === currentPattern.type;
    engine.current.answeredCorrectly = isCorrect;
    engine.current.progress = 0;

    if (isCorrect) {
      setScore((s) => s + 50);
      const xp = XP_TABLE.block_master_correct;
      addXP(xp);
      setSessionXp((x) => x + xp);
      setTotalXp(getXP());
      setFeedback({ type: "success", text: currentPattern.explanation });
    } else {
      const correctName = BLOCK_LORE[currentPattern.type].name;
      setLives((l) => {
        if (l <= 1) {
          setTimeout(() => setGameState("gameover"), 1200);
        }
        return l - 1;
      });
      setFeedback({ type: "error", text: `This was a ${correctName}. ${currentPattern.explanation}` });
    }

    setGameState("feedback");
  };

  /* ================================================================ */
  /*  UI                                                                */
  /* ================================================================ */

  const lvl = getLevelInfo(totalXp);

  return (
    <div className="min-h-screen bg-background text-white">
      <Navbar />

      <div className="flex flex-col items-center justify-center p-4 pt-8">
        {/* Back link */}
        <div className="max-w-4xl w-full mb-4">
          <Link href="/education/games" className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Trading Games
          </Link>
        </div>

        {/* MENU */}
        {gameState === "menu" && (
          <div className="max-w-2xl w-full bg-[#0d1117] border border-indigo-500/20 p-8 rounded-[2rem] shadow-2xl text-center relative overflow-hidden">
            <div className="absolute top-[-20%] right-[-10%] w-64 h-64 bg-indigo-600 rounded-full mix-blend-multiply filter blur-3xl opacity-20" />
            <div className="absolute bottom-0 left-[-5%] w-48 h-48 bg-cyan-600 rounded-full mix-blend-multiply filter blur-3xl opacity-10" />

            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-cyan-500/20 border border-indigo-500/30 flex items-center justify-center text-4xl mx-auto mb-4 shadow-lg shadow-indigo-500/20">
              {"\u{1F9D9}\u200D\u2642\uFE0F"}
            </div>
            <h1 className="text-4xl font-black mb-2 text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">
              Lumi: Block Master
            </h1>
            <p className="text-slate-400 mb-6 font-medium text-sm max-w-md mx-auto">
              Smart Money Concepts (SMC) block identification. Read the footprints price leaves behind and identify the correct block!
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6 text-left">
              {(Object.values(BLOCK_LORE) as typeof BLOCK_LORE[BlockId][]).map((block) => {
                const blockColor = block.color === "emerald" ? "#34d399" : block.color === "rose" ? "#fb7185" : "#fbbf24";
                return (
                  <div key={block.id} className="bg-[#161b22]/50 p-4 rounded-2xl border border-slate-700/50 hover:border-slate-600/80 transition-colors">
                    <div className="text-2xl mb-2">{block.icon}</div>
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-xs font-black" style={{ color: blockColor }}>{block.id}</span>
                      <span className="text-xs text-slate-600">—</span>
                      <span className="text-xs font-semibold text-slate-300">{block.metaphor}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">{block.desc}</p>
                  </div>
                );
              })}
            </div>

            {/* XP + Level Badge */}
            <div className="mb-5 flex items-center justify-center gap-3 bg-indigo-500/5 border border-indigo-500/15 rounded-xl px-5 py-3">
              <div className="text-lg">⚡</div>
              <div className="text-left">
                <p className="text-sm font-bold text-indigo-300">Level {lvl.level} — {lvl.title}</p>
                <p className="text-xs text-slate-500">{totalXp.toLocaleString()} XP · +50 XP per correct block</p>
              </div>
            </div>

            <button
              onClick={startGame}
              className="w-full py-4 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 rounded-xl font-black text-xl shadow-[0_0_25px_rgba(79,70,229,0.3)] transition-all hover:scale-[1.02] active:scale-95"
            >
              START SIMULATION
            </button>
          </div>
        )}

        {/* GAME SCREEN */}
        {(gameState === "playing" || gameState === "questioning" || gameState === "feedback") && (
          <div className="max-w-4xl w-full flex flex-col gap-4">
            {/* HUD */}
            <div className="flex justify-between items-center bg-[#0d1117] px-6 py-4 rounded-2xl border border-slate-800 shadow-lg">
              <div className="flex items-center gap-6">
                <div>
                  <p className="text-xs text-slate-600 font-bold uppercase tracking-widest">Score</p>
                  <p className="text-2xl font-black text-indigo-400">{score}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-600 font-bold uppercase tracking-widest">Round</p>
                  <p className="text-2xl font-black text-[#00f0ff]">{round}</p>
                </div>
                {sessionXp > 0 && (
                  <div>
                    <p className="text-xs text-slate-600 font-bold uppercase tracking-widest">XP</p>
                    <p className="text-2xl font-black text-[#ffaa00]">+{sessionXp}</p>
                  </div>
                )}
              </div>
              <div className="flex gap-2 text-2xl">
                {[...Array(3)].map((_, i) => (
                  <span key={i} className={`transition-all ${i < lives ? "opacity-100" : "opacity-20 grayscale"}`}>
                    {"\u2764\uFE0F"}
                  </span>
                ))}
              </div>
            </div>

            {/* Canvas */}
            <div className="relative bg-[#0d1117] rounded-3xl border border-slate-800 shadow-2xl h-[400px] md:h-[500px] overflow-hidden">
              <canvas ref={canvasRef} className="w-full h-full block" />

              {/* Question Panel */}
              {gameState === "questioning" && (
                <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 w-[90%] max-w-lg bg-[#0d1117]/90 backdrop-blur-md p-4 rounded-3xl border border-slate-700 shadow-2xl" style={{ animation: "fadeInUp 0.4s ease-out forwards" }}>
                  <h3 className="text-center font-bold text-slate-200 mb-4 text-lg">
                    Which Block? (What is the retest zone?)
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    {(Object.values(BLOCK_LORE) as typeof BLOCK_LORE[BlockId][]).map((block) => (
                      <button
                        key={block.id}
                        onClick={() => handleAnswer(block.id)}
                        className="flex flex-col items-center justify-center p-3 bg-[#161b22] hover:bg-slate-700 border border-slate-700 hover:border-slate-500 rounded-2xl transition-all active:scale-95 group"
                      >
                        <span className="text-2xl mb-1 group-hover:scale-110 transition-transform">{block.icon}</span>
                        <span className="font-bold text-xs text-slate-300">{block.id}</span>
                        <span className="text-[10px] text-slate-600">{block.metaphor}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Feedback Panel */}
              {gameState === "feedback" && feedback && (
                <div
                  className={`absolute bottom-6 left-1/2 transform -translate-x-1/2 w-[90%] max-w-lg bg-[#0d1117]/95 backdrop-blur-xl p-5 rounded-3xl border shadow-2xl flex flex-col items-center text-center ${
                    feedback.type === "success" ? "border-emerald-500/50" : "border-rose-500/50"
                  }`}
                  style={{ animation: "fadeInUp 0.4s ease-out forwards" }}
                >
                  <div className="text-4xl mb-2">{feedback.type === "success" ? "\u2705" : "\u274C"}</div>
                  <p className={`text-lg font-bold mb-2 ${feedback.type === "success" ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                    {feedback.type === "success" ? `Correct! +${XP_TABLE.block_master_correct} XP` : "Wrong!"}
                  </p>
                  <p className="text-sm text-slate-300 mb-4">{feedback.text}</p>
                  {lives > 0 && (
                    <button
                      onClick={startNextRound}
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl font-bold transition active:scale-95"
                    >
                      Next Pattern {"\u27A1\uFE0F"}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Hint */}
            <div className="bg-[#161b22]/30 p-4 rounded-2xl text-xs text-slate-400 text-center border border-slate-800/50">
              {"\u{1F4A1}"} <strong className="text-slate-300">Hint:</strong>{" "}
              If the previous high was swept (liquidity taken) {"\u2192"}{" "}
              <span className="text-[#ff3366] font-semibold">Breaker (BB)</span>.{" "}
              If it failed to make a new high {"\u2192"}{" "}
              <span className="text-[#ffaa00] font-semibold">Mitigation (MB)</span>.{" "}
              Last opposite candle before BOS {"\u2192"}{" "}
              <span className="text-[#00ff88] font-semibold">Order Block (OB)</span>.
            </div>
          </div>
        )}

        {/* GAME OVER */}
        {gameState === "gameover" && (
          <div className="max-w-md w-full bg-[#0d1117] border border-rose-900/50 p-8 rounded-[2rem] shadow-2xl text-center">
            <div className="text-7xl mb-6">{"\u{1F4C9}"}</div>
            <h2 className="text-3xl font-black text-[#ff3366] mb-2">Account Blown!</h2>
            <p className="text-slate-400 mb-6">All lives lost. Keep practicing block reading.</p>
            <div className="bg-slate-950 p-4 rounded-2xl mb-4 border border-slate-800">
              <p className="text-xs text-slate-600 uppercase font-bold">Final Score</p>
              <p className="text-4xl font-black text-white">{score}</p>
            </div>
            <div className="bg-slate-950 p-4 rounded-2xl mb-8 border border-slate-800">
              <p className="text-xs text-slate-600 uppercase font-bold">XP Earned</p>
              <p className="text-2xl font-black text-[#ffaa00]">+{sessionXp} XP</p>
            </div>
            <button
              onClick={startGame}
              className="w-full py-4 bg-rose-600 hover:bg-rose-500 rounded-xl font-black text-xl shadow-lg transition transform active:scale-95"
            >
              TRY AGAIN {"\u{1F504}"}
            </button>
          </div>
        )}
      </div>

      {/* Animation keyframes */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes fadeInUp {
          from { opacity: 0; transform: translate(-50%, 20px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
      ` }} />
    </div>
  );
}
