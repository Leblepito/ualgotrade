"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { addXP, getXP, getLevelInfo } from "@/lib/game-engine";
import { EventBus } from "@/lib/phaser/EventBus";

type GamePhase = "menu" | "playing" | "gameover";

export default function MarketPacManPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<unknown | null>(null);

  const [phase, setPhase] = useState<GamePhase>("menu");
  const [score, setScore] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [totalXp, setTotalXp] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [_total, setTotal] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    setTotalXp(getXP());
    if (typeof window !== "undefined") {
      setHighScore(parseInt(localStorage.getItem("u2algo_pacman_highscore") || "0", 10));
    }
  }, []);

  const destroyGame = useCallback(() => {
    if (gameRef.current) {
      (gameRef.current as { destroy: (removeCanvas: boolean) => void }).destroy(true);
      gameRef.current = null;
    }
  }, []);

  const startGame = useCallback(async () => {
    if (!containerRef.current) return;

    destroyGame();
    setPhase("playing");
    setScore(0);
    setXpEarned(0);
    setCorrect(0);
    setTotal(0);
    setTimeLeft(0);

    const Phaser = (await import("phaser")).default;
    const { MarketPacmanScene } = await import("@/lib/phaser/scenes/MarketPacmanScene");

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: containerRef.current.clientWidth,
      height: Math.min(containerRef.current.clientWidth * 0.75, 520),
      backgroundColor: "#0a0a0f",
      physics: {
        default: "arcade",
        arcade: { gravity: { x: 0, y: 0 }, debug: false },
      },
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [MarketPacmanScene],
    });

    gameRef.current = game;
  }, [destroyGame]);

  // EventBus listeners
  useEffect(() => {
    const onScoreUpdate = (data: { score: number; streak: number }) => {
      setScore(data.score);
    };

    const onTimerUpdate = (data: { timeLeft: number }) => {
      setTimeLeft(data.timeLeft);
    };

    const onGameOver = (data: { score: number; xp: number; correct: number; total: number }) => {
      setScore(data.score);
      setCorrect(data.correct);
      setTotal(data.total);
      setPhase("gameover");

      const xp = data.xp;
      addXP(xp);
      setXpEarned(xp);
      const updatedXp = getXP();
      setTotalXp(updatedXp);

      // Save high score
      if (data.score > highScore) {
        setHighScore(data.score);
        if (typeof window !== "undefined") {
          localStorage.setItem("u2algo_pacman_highscore", String(data.score));
        }
      }
    };

    EventBus.on("score-update", onScoreUpdate);
    EventBus.on("timer-update", onTimerUpdate);
    EventBus.on("game-over", onGameOver);

    return () => {
      EventBus.off("score-update", onScoreUpdate);
      EventBus.off("timer-update", onTimerUpdate);
      EventBus.off("game-over", onGameOver);
      destroyGame();
    };
  }, [destroyGame, highScore]);

  const lvl = getLevelInfo(totalXp);

  return (
    <div className="min-h-screen bg-black text-white">
      <Navbar />

      <div className="flex flex-col items-center justify-center p-4 pt-8">
        {/* Back link */}
        <div className="max-w-4xl w-full mb-4">
          <Link
            href="/education/games"
            className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Trading Games
          </Link>
        </div>

        {/* MENU */}
        {phase === "menu" && (
          <div className="max-w-2xl w-full flex flex-col md:flex-row gap-6 items-center md:items-start justify-center">
            {/* Left: Info Panel */}
            <div className="w-full md:w-64 flex flex-col gap-4">
              <div className="bg-white/[0.03] border border-white/[0.06] p-6 rounded-xl shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-cyan-500 to-emerald-500" />
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-2xl">{"\u{1F7E1}"}</span>
                  <h1 className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-300">
                    Market Pac-Man
                  </h1>
                </div>
                <p className="text-xs text-slate-500 font-bold tracking-widest uppercase mb-5">
                  Liquidity Hunt
                </p>

                <p className="text-sm text-slate-400 mb-6">
                  Collect Pips, grab Order Blocks, and hunt the Whales!
                  Use arrow keys or WASD to move.
                </p>

                {highScore > 0 && (
                  <div className="flex items-center gap-1.5 mb-4 bg-white/[0.02] border border-white/[0.06] rounded-xl p-3">
                    <span className="text-xs">{"\u{1F3C6}"}</span>
                    <span className="text-xs text-slate-500">Best Score:</span>
                    <span className="text-xs text-[#00f0ff] font-bold">{highScore}</span>
                  </div>
                )}

                {/* Level Badge */}
                <div className="flex items-center gap-2 bg-amber-500/5 border border-amber-500/15 rounded-xl p-3">
                  <span className="text-sm">{"\u26A1"}</span>
                  <div>
                    <p className="text-xs font-bold text-amber-400">
                      Lv.{lvl.level} — {lvl.title}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {totalXp.toLocaleString()} XP
                    </p>
                  </div>
                </div>
              </div>

              {/* Glossary */}
              <div className="hidden md:block bg-white/[0.03] border border-white/[0.06] p-5 rounded-xl shadow-xl">
                <h3 className="font-bold text-slate-300 mb-4 border-b border-white/[0.06] pb-2 text-sm">
                  Game Glossary
                </h3>
                <ul className="space-y-3">
                  <li className="flex items-start gap-3">
                    <span className="text-xl shrink-0">{"\u{1F40B}"}</span>
                    <div className="text-xs text-slate-400">
                      <span className="font-bold text-[#ff3366]">Whale:</span> Market makers hunting
                      your pips.
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-xl shrink-0">{"\u{1F9B6}"}</span>
                    <div className="text-xs text-slate-400">
                      <span className="font-bold text-indigo-400">Order Block:</span> Triggers Bull
                      Market mode.
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-xl shrink-0">{"\u{1F43B}"}</span>
                    <div className="text-xs text-slate-400">
                      <span className="font-bold text-[#ffaa00]">Bear Mode:</span> Whales flee after
                      OB pickup.
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="w-4 h-4 mt-0.5 bg-violet-900/60 border border-violet-500 rounded shrink-0" />
                    <div className="text-xs text-slate-400">
                      <span className="font-bold text-violet-400">FVG:</span> Teleporter across the
                      board.
                    </div>
                  </li>
                </ul>
              </div>
            </div>

            {/* Right: Start Button */}
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <div className="text-7xl mb-6 animate-bounce">{"\u{1F911}"}</div>
                <button
                  onClick={startGame}
                  className="bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-cyan-400 hover:to-blue-500 text-black font-black text-xl px-10 py-4 rounded-xl transition-all hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(0,240,255,0.3)]"
                >
                  START GAME
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GAME SCREEN */}
        {phase === "playing" && (
          <div className="max-w-5xl w-full flex flex-col md:flex-row gap-6 items-center md:items-start justify-center">
            {/* Left Panel: Score & Info */}
            <div className="w-full md:w-64 flex flex-col gap-4">
              <div className="bg-white/[0.03] border border-white/[0.06] p-6 rounded-xl shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-cyan-500 to-emerald-500" />
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-2xl">{"\u{1F7E1}"}</span>
                  <h1 className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-300">
                    Market Pac-Man
                  </h1>
                </div>
                <p className="text-xs text-slate-500 font-bold tracking-widest uppercase mb-5">
                  Liquidity Hunt
                </p>

                {/* Score block */}
                <div className="bg-white/[0.02] rounded-xl p-4 mb-4 border border-white/[0.06] space-y-3">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-bold mb-0.5">Score</p>
                      <p className="text-3xl font-black text-[#00ff88] tabular-nums">{score}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-slate-400 uppercase font-bold mb-0.5">Time</p>
                      <p className="text-xl font-black text-white tabular-nums">
                        {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}
                      </p>
                    </div>
                  </div>
                  {highScore > 0 && (
                    <div className="flex items-center gap-1.5 pt-2 border-t border-white/[0.06]">
                      <span className="text-xs">{"\u{1F3C6}"}</span>
                      <span className="text-xs text-slate-500">Best:</span>
                      <span className="text-xs text-[#00f0ff] font-bold tabular-nums">{highScore}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Glossary Panel */}
              <div className="hidden md:block bg-white/[0.03] border border-white/[0.06] p-5 rounded-xl shadow-xl">
                <h3 className="font-bold text-slate-300 mb-4 border-b border-white/[0.06] pb-2 text-sm">
                  Game Glossary
                </h3>
                <ul className="space-y-3">
                  <li className="flex items-start gap-3">
                    <span className="text-xl shrink-0">{"\u{1F40B}"}</span>
                    <div className="text-xs text-slate-400">
                      <span className="font-bold text-[#ff3366]">Whale:</span> Market makers hunting
                      your pips.
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-xl shrink-0">{"\u{1F9B6}"}</span>
                    <div className="text-xs text-slate-400">
                      <span className="font-bold text-indigo-400">Order Block:</span> Triggers Bull
                      Market mode.
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-xl shrink-0">{"\u{1F43B}"}</span>
                    <div className="text-xs text-slate-400">
                      <span className="font-bold text-[#ffaa00]">Bear Mode:</span> Whales flee after
                      OB pickup.
                    </div>
                  </li>
                </ul>
              </div>
            </div>

            {/* Center: Phaser Game Canvas */}
            <div className="relative flex-1">
              <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-cyan-600 rounded-xl blur opacity-20" />
              <div className="relative bg-white/[0.02] rounded-xl border border-white/[0.06] shadow-2xl overflow-hidden">
                <div
                  ref={containerRef}
                  className="w-full"
                  style={{ minHeight: 480 }}
                />
              </div>
            </div>
          </div>
        )}

        {/* GAME OVER */}
        {phase === "gameover" && (
          <div className="max-w-md w-full bg-white/[0.03] border border-white/[0.06] p-8 rounded-xl shadow-2xl text-center">
            <div className="text-7xl mb-4">{score > 0 && correct > 0 ? "\u{1F4C8}" : "\u{1F4C9}"}</div>
            <h2 className="text-3xl font-black text-white mb-2">
              {correct > 0 ? "Game Over" : "Stop Loss Hit!"}
            </h2>
            <p className="text-slate-400 mb-6">
              {correct > 0
                ? "The whales finally caught you."
                : "The whales got you. Balance wiped."}
            </p>

            <div className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4 mb-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Final Score</span>
                <span className="text-2xl font-black text-[#00f0ff]">{score}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">XP Earned</span>
                <span className="text-lg font-bold text-[#ffaa00]">+{xpEarned}</span>
              </div>
              {score > highScore && (
                <div className="flex items-center justify-center gap-2 pt-2 border-t border-white/[0.06]">
                  <span>{"\u{1F3C6}"}</span>
                  <span className="text-[#00f0ff] font-bold">New High Score!</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                <span className="text-sm text-slate-400">Total XP</span>
                <span className="text-lg font-bold text-[#00f0ff]">{totalXp.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Level</span>
                <span className="text-sm font-bold text-amber-400">
                  Lv.{lvl.level} — {lvl.title}
                </span>
              </div>
            </div>

            <button
              onClick={startGame}
              className="w-full py-4 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-cyan-400 hover:to-blue-500 rounded-xl font-black text-xl text-black shadow-[0_0_30px_rgba(0,240,255,0.3)] transition-all hover:scale-[1.02] active:scale-95"
            >
              TRY AGAIN
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
