"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { addXP, getXP, getLevelInfo, XP_TABLE } from "@/lib/game-engine";
import { EventBus } from "@/lib/phaser/EventBus";

// ==========================================
// LORE SCROLLS (Trading Concepts)
// ==========================================
const LORE_SCROLLS = [
  {
    level: 1,
    title: "1. Scroll: Awakening",
    concept: "Fibonacci Retracement",
    text: "Everything starts with 1. In nature and markets, the first strong reaction always bounces from the Golden Ratio (0.618). Master the sacred ratios.",
  },
  {
    level: 2,
    title: "2. Scroll: Impulse Wave",
    concept: "Elliott Wave Theory",
    text: "Markets move in 5 impulse waves followed by 3 corrections. Visit the Wave Markers in order to master the wave structure.",
  },
  {
    level: 3,
    title: "3. Scroll: The Breakout",
    concept: "Support & Resistance",
    text: "Price respects horizontal levels. Support holds buyers; resistance holds sellers. Find the breakout point to advance.",
  },
  {
    level: 4,
    title: "4. Scroll: The Tide",
    concept: "RSI \u2014 Relative Strength Index",
    text: "The RSI tide rises and falls on a 14-period cycle. Overbought (>70): danger zones activate. Oversold (<30): safe paths open. Time your movement.",
  },
  {
    level: 5,
    title: "5. Scroll: Golden Ratio Mastery",
    concept: "Complete Integration",
    text: "The Final Sanctum tests all your knowledge. Collect tokens, visit markers, find breakouts, and time the RSI tide. Prove your mastery.",
  },
];

type GamePhase = "menu" | "playing" | "gameover";

const SCENE_IMPORT = () =>
  import("@/lib/phaser/scenes/ShinobiTempleScene").then(
    (m) => m.ShinobiTempleScene,
  );

export default function ShinobiTemplePage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<unknown>(null);
  const [phase, setPhase] = useState<GamePhase>("menu");
  const [score, setScore] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [totalXp, setTotalXp] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [total, setTotal] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    setTotalXp(getXP());
  }, []);

  const destroyGame = useCallback(() => {
    if (gameRef.current) {
      (gameRef.current as { destroy: (removeCanvas: boolean) => void }).destroy(
        true,
      );
      gameRef.current = null;
    }
  }, []);

  const startGame = useCallback(async () => {
    if (!containerRef.current) return;
    destroyGame();
    setPhase("playing");
    setScore(0);
    setCorrect(0);
    setTotal(0);
    setXpEarned(0);
    setTimeLeft(0);

    const Phaser = (await import("phaser")).default;
    const SceneClass = await SCENE_IMPORT();

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: containerRef.current.clientWidth,
      height: Math.min(containerRef.current.clientWidth * 0.65, 600),
      backgroundColor: "#0a0a0f",
      physics: {
        default: "arcade",
        arcade: { gravity: { x: 0, y: 0 }, debug: false },
      },
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [SceneClass],
    });
    gameRef.current = game;
  }, [destroyGame]);

  useEffect(() => {
    const onScore = (data: { score: number; streak: number }) => {
      setScore(data.score);
    };
    const onTimer = (data: { timeLeft: number }) => {
      setTimeLeft(data.timeLeft);
    };
    const onGameOver = (data: {
      score: number;
      xp?: number;
      correct?: number;
      total?: number;
    }) => {
      setScore(data.score);
      if (data.correct !== undefined) setCorrect(data.correct);
      if (data.total !== undefined) setTotal(data.total);
      const xp = data.xp || Math.max(10, Math.floor(data.score / 10));
      setXpEarned(xp);
      addXP(xp);
      setTotalXp(getXP());
      setPhase("gameover");
    };

    EventBus.on("score-update", onScore);
    EventBus.on("timer-update", onTimer);
    EventBus.on("game-over", onGameOver);

    return () => {
      EventBus.off("score-update", onScore);
      EventBus.off("timer-update", onTimer);
      EventBus.off("game-over", onGameOver);
      destroyGame();
    };
  }, [destroyGame]);

  const lvlInfo = getLevelInfo(totalXp);

  return (
    <div className="min-h-screen bg-black text-white">
      <Navbar />

      <div className="flex flex-col items-center justify-center p-4 pt-8">
        {/* Back link */}
        <div className="max-w-5xl w-full mb-4">
          <Link
            href="/education/games"
            className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
            Trading Games
          </Link>
        </div>

        {/* MENU SCREEN */}
        {phase === "menu" && (
          <div className="w-full max-w-3xl bg-[#0d1117] border border-indigo-500/20 p-8 sm:p-10 rounded-[2rem] shadow-[0_0_80px_rgba(30,27,75,0.9)] text-center relative overflow-hidden">
            {/* Background glow orbs */}
            <div className="absolute top-[-30%] left-[-10%] w-[60%] h-[60%] bg-[radial-gradient(circle,rgba(99,102,241,0.15)_0%,transparent_70%)] pointer-events-none" />
            <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-[radial-gradient(circle,rgba(244,63,94,0.1)_0%,transparent_70%)] pointer-events-none" />
            {/* Top accent bar */}
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-orange-500 via-indigo-500 to-rose-500" />

            <div className="relative z-10">
              {/* Icon + tagline */}
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-3xl shadow-lg shadow-indigo-500/10">
                  {"\u26E9\uFE0F"}
                </div>
              </div>
              <p className="text-indigo-400 font-bold tracking-[0.4em] text-xs uppercase mb-2">
                Isometric 3D Adventure
              </p>
              <h1 className="text-4xl md:text-5xl font-black mb-3 text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-rose-500 to-indigo-400">
                JIGOKU NO SHINOBI
              </h1>
              <p className="text-base text-slate-400 font-light mb-1 italic">
                &ldquo;Follow the rhythm of Fibonacci to reach the Scroll of
                Truth.&rdquo;
              </p>
              <p className="text-xs text-slate-600 mb-6">
                5 levels &bull; Trading concepts &bull; Skill-based puzzles
              </p>

              {/* Player XP badge */}
              <div className="inline-flex items-center gap-2.5 bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-2 mb-8">
                <div className="w-6 h-6 rounded-md bg-amber-500/20 flex items-center justify-center">
                  <span className="text-xs">{"\u26A1"}</span>
                </div>
                <span className="text-sm font-bold text-amber-300">
                  Lv.{lvlInfo.level} &mdash; {lvlInfo.title}
                </span>
                <span className="text-xs text-slate-500 border-l border-slate-700 pl-2.5">
                  {totalXp.toLocaleString()} XP
                </span>
              </div>

              {/* Controls */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8 text-left">
                <div className="bg-[#161b22]/80 p-5 rounded-2xl border border-indigo-500/20 hover:border-indigo-500/40 transition-colors">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-base">
                      {"\u2694\uFE0F"}
                    </div>
                    <h4 className="text-indigo-300 font-bold">
                      Arrow Keys / WASD
                    </h4>
                  </div>
                  <p className="text-sm text-slate-400">
                    Navigate the isometric temple. Collect Fibonacci tokens,
                    dodge traps, find the exit.
                  </p>
                </div>
                <div className="bg-[#161b22]/80 p-5 rounded-2xl border border-amber-500/20 hover:border-amber-500/40 transition-colors">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-base">
                      {"\u{1F4DC}"}
                    </div>
                    <h4 className="text-amber-300 font-bold">
                      5 Trading Scrolls
                    </h4>
                  </div>
                  <p className="text-sm text-slate-400">
                    Each level teaches a trading concept: Fibonacci, Elliott
                    Wave, S/R, RSI, and integration.
                  </p>
                </div>
              </div>

              {/* Level concept cards */}
              <div className="grid grid-cols-5 gap-2 mb-8">
                {[
                  { name: "Fibonacci", icon: "\u{1F300}" },
                  { name: "Elliott", icon: "\u{1F4C8}" },
                  { name: "S/R", icon: "\u{1F9F1}" },
                  { name: "RSI", icon: "\u{1F30A}" },
                  { name: "Final Boss", icon: "\u2B50" },
                ].map((c, i) => (
                  <div
                    key={c.name}
                    className="bg-[#161b22]/60 border border-slate-700/40 hover:border-indigo-500/30 rounded-xl p-2 text-center transition-colors"
                  >
                    <p className="text-base mb-0.5">{c.icon}</p>
                    <p className="text-[9px] text-slate-600">Lv.{i + 1}</p>
                    <p className="text-[10px] font-bold text-indigo-300 leading-tight">
                      {c.name}
                    </p>
                  </div>
                ))}
              </div>

              <button
                onClick={startGame}
                className="relative overflow-hidden group px-12 py-4 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 rounded-2xl font-black text-lg tracking-wider transition-all active:scale-95 shadow-lg shadow-indigo-500/20"
              >
                <span className="relative z-10">
                  ENTER THE TEMPLE {"\u26E9\uFE0F"}
                </span>
                <div className="absolute inset-0 h-full w-full scale-0 rounded-2xl transition-all duration-300 ease-out group-hover:scale-100 group-hover:bg-white/5" />
              </button>
              <p className="mt-3 text-xs text-slate-600">
                Keyboard &bull; 5 Levels &bull; +{XP_TABLE.shinobi_level_clear}{" "}
                XP per level
              </p>
            </div>
          </div>
        )}

        {/* GAME SCREEN */}
        {phase === "playing" && (
          <div className="max-w-5xl w-full flex flex-col md:flex-row gap-6">
            {/* Left Panel: Info */}
            <div className="w-full md:w-72 flex flex-col gap-4">
              <div className="bg-white/[0.03] border border-white/[0.06] p-6 rounded-xl shadow-xl">
                <p className="text-xs text-slate-400 font-bold tracking-widest uppercase mb-1">
                  Score
                </p>
                <p className="text-4xl font-black text-[#00f0ff] mb-2">
                  {score}
                </p>

                <div className="grid grid-cols-2 gap-2 mb-4">
                  <div className="bg-white/[0.02] rounded-xl p-2 text-center">
                    <p className="text-xs text-slate-600">Time</p>
                    <p className="text-lg font-bold text-white">
                      {Math.floor(timeLeft / 60)}:
                      {String(timeLeft % 60).padStart(2, "0")}
                    </p>
                  </div>
                  <div className="bg-white/[0.02] rounded-xl p-2 text-center">
                    <p className="text-xs text-slate-600">Correct</p>
                    <p className="text-lg font-bold text-[#00ff88]">
                      {correct}
                    </p>
                  </div>
                </div>

                <div className="text-sm space-y-2 text-slate-400 border-t border-white/[0.06] pt-4">
                  <p>{"\u{1F537}"} Fibonacci Tokens</p>
                  <p>{"\u{1F52E}"} Chakra Orbs (heal)</p>
                  <p>{"\u2B50"} Golden Gems (+25 XP)</p>
                  <p>{"\u{1F7E2}"} Order Blocks (speed)</p>
                  <p>{"\u{1F534}"} Traps (slow)</p>
                  <p>{"\u2620\uFE0F"} Dead Zones (damage)</p>
                </div>
              </div>

              {/* Lore Scrolls */}
              <div className="bg-white/[0.03] border border-white/[0.06] p-4 rounded-xl shadow-xl">
                <p className="text-xs text-slate-500 uppercase tracking-widest mb-3">
                  Level Concepts
                </p>
                <div className="space-y-2">
                  {LORE_SCROLLS.map((s) => (
                    <div
                      key={s.level}
                      className="flex items-center gap-2 text-xs"
                    >
                      <span className="text-amber-400">{"\u{1F4DC}"}</span>
                      <span className="text-slate-400">
                        Lv.{s.level}: {s.concept}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Panel: Phaser Game */}
            <div className="flex-1 relative bg-white/[0.02] rounded-xl border border-white/[0.06] shadow-2xl overflow-hidden">
              <div
                ref={containerRef}
                className="w-full rounded-xl"
                style={{ minHeight: 400 }}
              />
            </div>
          </div>
        )}

        {/* GAME OVER */}
        {phase === "gameover" && (
          <div className="max-w-lg w-full bg-[#0d1117] border border-amber-500/30 rounded-3xl shadow-[0_0_100px_rgba(251,191,36,0.25)] overflow-hidden relative">
            {/* Top accent */}
            <div className="h-1 w-full bg-gradient-to-r from-amber-500 via-yellow-300 to-orange-500" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(251,191,36,0.06)_0%,transparent_60%)] pointer-events-none" />

            <div className="p-8 relative z-10 text-center">
              {/* Trophy icon */}
              <div className="flex justify-center mb-4">
                <div className="w-20 h-20 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-4xl shadow-lg shadow-amber-500/10">
                  {"\u{1F3C6}"}
                </div>
              </div>

              <h2 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 mb-3">
                TEMPLE CLEARED!
              </h2>
              <p className="text-sm text-slate-400 mb-6">
                {correct}/{total} objectives completed
              </p>

              {/* Stats grid */}
              <div className="grid grid-cols-3 gap-3 mb-6">
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">
                    XP Earned
                  </p>
                  <p className="text-2xl font-bold text-amber-300">
                    +{xpEarned}
                  </p>
                </div>
                <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-xl p-3">
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">
                    Total XP
                  </p>
                  <p className="text-2xl font-bold text-cyan-300">
                    {totalXp.toLocaleString()}
                  </p>
                </div>
                <div className="bg-slate-800/60 border border-slate-700/40 rounded-xl p-3">
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">
                    Score
                  </p>
                  <p className="text-2xl font-bold text-white">{score}</p>
                </div>
              </div>

              {/* Concept mastery list */}
              <div className="text-left bg-[#161b22]/40 border border-slate-800 rounded-xl p-4 mb-6">
                <p className="text-xs text-slate-500 uppercase tracking-widest mb-3">
                  Concepts Explored
                </p>
                <div className="space-y-1.5">
                  {[
                    "Fibonacci Retracement",
                    "Elliott Wave Theory",
                    "Support & Resistance",
                    "RSI Indicator",
                    "Full Integration",
                  ].map((c, i) => (
                    <div key={c} className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
                        <span className="text-[9px] text-emerald-400">
                          {"\u2713"}
                        </span>
                      </div>
                      <span className="text-xs text-slate-300">
                        Lv.{i + 1} &mdash; {c}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={startGame}
                  className="flex-1 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 rounded-xl font-bold text-white transition-colors text-sm"
                >
                  Play Again
                </button>
                <Link
                  href="/education/games"
                  className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl font-bold text-white text-center transition-colors text-sm"
                >
                  Back to Games
                </Link>
              </div>

              {/* Level info */}
              <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-600">
                <span>
                  Lv.{lvlInfo.level} &mdash; {lvlInfo.title}
                </span>
                <span>&bull;</span>
                <span>{totalXp.toLocaleString()} XP</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
