"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { addXP, getXP, getLevelInfo, XP_TABLE } from "@/lib/game-engine";
import { EventBus } from "@/lib/phaser/EventBus";

// ==========================================
// LORE & METAPHOR DICTIONARY
// ==========================================
const GAME_LORE = {
  character: {
    name: "Kai",
    title: "Risk Guardian",
    icon: "\u{1F3B0}",
    desc: "Kai is the guardian of capital. He knows that the best traders are not the ones who win the most, but the ones who protect their bankroll the best.",
  },
  indicator: {
    name: "Risk Management",
    metaphor: "The Shield of Discipline",
    desc: "Position sizing, drawdown limits, Kelly criterion, and kill switches \u2014 these are the tools that separate professional traders from gamblers.",
  },
  mechanic: {
    name: "Quiz Roulette",
    metaphor: "Spin for Knowledge",
    desc: "Answer 10 risk management questions. Correct answers spin the wheel for 10\u201350 bonus XP. Wrong answers shake the wheel. Topics: position sizing, drawdown, ATR stops, profit factor, and kill switches.",
  },
};

type GamePhase = "menu" | "playing" | "gameover";

const SCENE_IMPORT = () =>
  import("@/lib/phaser/scenes/RiskRouletteScene").then(
    (m) => m.RiskRouletteScene,
  );

export default function RiskRoulettePage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<unknown>(null);
  const [phase, setPhase] = useState<GamePhase>("menu");
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [total, setTotal] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [totalXp, setTotalXp] = useState(0);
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
    setStreak(0);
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
      setStreak(data.streak);
    };
    const onTimer = (data: { timeLeft: number }) => {
      setTimeLeft(data.timeLeft);
    };
    const onGameOver = (data: {
      score: number;
      xp: number;
      correct: number;
      total: number;
    }) => {
      setScore(data.score);
      setCorrect(data.correct);
      setTotal(data.total);
      setPhase("gameover");
      const xp = data.xp;
      addXP(xp);
      setXpEarned(xp);
      setTotalXp(getXP());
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
          <div className="max-w-2xl w-full bg-white/[0.03] border border-white/[0.06] p-8 rounded-xl shadow-2xl relative overflow-hidden">
            <div className="absolute -top-20 -right-20 w-64 h-64 bg-violet-600 rounded-full mix-blend-multiply filter blur-3xl opacity-15" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-fuchsia-600 rounded-full mix-blend-multiply filter blur-3xl opacity-10" />

            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 border border-white/[0.06] flex items-center justify-center text-2xl">
                {GAME_LORE.character.icon}
              </div>
              <div>
                <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-fuchsia-500">
                  Risk Roulette
                </h1>
                <p className="text-xs text-slate-500">
                  Risk Management Quiz Game
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-4 bg-gradient-to-r from-violet-950/50 to-transparent p-4 rounded-xl border border-white/[0.06]">
                <div className="text-4xl shrink-0">
                  {GAME_LORE.character.icon}
                </div>
                <div>
                  <h3 className="text-base font-bold text-violet-300 mb-1">
                    {GAME_LORE.character.name} &mdash;{" "}
                    {GAME_LORE.character.title}
                  </h3>
                  <p className="text-slate-400 text-sm">
                    {GAME_LORE.character.desc}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 bg-gradient-to-r from-fuchsia-950/50 to-transparent p-4 rounded-xl border border-white/[0.06]">
                <div className="text-4xl shrink-0">{"\u{1F6E1}\uFE0F"}</div>
                <div>
                  <h3 className="text-base font-bold text-fuchsia-300 mb-1">
                    {GAME_LORE.indicator.metaphor}{" "}
                    <span className="text-xs font-normal text-slate-600">
                      ({GAME_LORE.indicator.name})
                    </span>
                  </h3>
                  <p className="text-slate-400 text-sm">
                    {GAME_LORE.indicator.desc}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 bg-gradient-to-r from-amber-950/50 to-transparent p-4 rounded-xl border border-white/[0.06]">
                <div className="text-4xl shrink-0">{"\u{1F3B2}"}</div>
                <div>
                  <h3 className="text-base font-bold text-amber-400 mb-1">
                    {GAME_LORE.mechanic.metaphor}{" "}
                    <span className="text-xs font-normal text-slate-600">
                      ({GAME_LORE.mechanic.name})
                    </span>
                  </h3>
                  <p className="text-slate-400 text-sm mb-2">
                    {GAME_LORE.mechanic.desc}
                  </p>
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                    <p className="text-xs font-bold text-amber-300">
                      MISSION: Answer all 10 questions correctly. Each right
                      answer spins the wheel for bonus XP!
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Sample Questions Preview */}
            <div className="mt-5 bg-white/[0.02] border border-white/[0.06] rounded-xl p-4">
              <p className="text-xs text-slate-500 uppercase tracking-widest mb-3">
                Sample Topics
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  "Position Sizing",
                  "Max Drawdown",
                  "Kelly Criterion",
                  "ATR Stop-Loss",
                  "Profit Factor",
                  "Daily Trade Limits",
                ].map((topic) => (
                  <div
                    key={topic}
                    className="flex items-center gap-1.5 text-xs"
                  >
                    <span className="text-violet-400">{"\u25C6"}</span>
                    <span className="text-slate-400">{topic}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Level Badge */}
            <div className="mt-5 flex items-center gap-3 bg-amber-500/5 border border-amber-500/15 rounded-xl px-4 py-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-lg">
                {"\u26A1"}
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-amber-400">
                  Lv.{lvl.level} &mdash; {lvl.title}
                </p>
                <p className="text-xs text-slate-500">
                  {totalXp.toLocaleString()} XP &middot; +
                  {XP_TABLE.risk_roulette_correct} XP per correct answer
                </p>
              </div>
            </div>

            <button
              onClick={startGame}
              className="mt-5 w-full py-4 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-cyan-400 hover:to-blue-500 rounded-xl font-black text-xl text-black shadow-[0_0_30px_rgba(6,182,212,0.3)] transition-all hover:scale-[1.02] active:scale-95"
            >
              SPIN THE WHEEL {"\u{1F3B0}"}
            </button>
          </div>
        )}

        {/* GAME SCREEN */}
        {phase === "playing" && (
          <div className="max-w-5xl w-full flex flex-col md:flex-row gap-6">
            {/* Left Panel */}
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
                    <p className="text-xs text-slate-600">Streak</p>
                    <p className="text-lg font-bold text-[#ffaa00]">{streak}</p>
                  </div>
                  <div className="bg-white/[0.02] rounded-xl p-2 text-center">
                    <p className="text-xs text-slate-600">Time</p>
                    <p className="text-lg font-bold text-white">
                      {Math.floor(timeLeft / 60)}:
                      {String(timeLeft % 60).padStart(2, "0")}
                    </p>
                  </div>
                </div>

                <div className="text-sm space-y-2 text-slate-400 border-t border-white/[0.06] pt-4">
                  <p>{"\u2705"} Correct = Spin wheel (10-50 XP)</p>
                  <p>{"\u274C"} Wrong = Wheel shakes (0 XP)</p>
                  <p>{"\u{1F4CA}"} 10 questions, 120s total</p>
                  <p>{"\u{1F6E1}\uFE0F"} Topics: sizing, drawdown, Kelly</p>
                </div>
              </div>

              {/* Risk Formulas */}
              <div className="bg-white/[0.03] border border-white/[0.06] p-4 rounded-xl shadow-xl">
                <p className="text-xs text-slate-500 uppercase tracking-widest mb-3">
                  Key Formulas
                </p>
                <div className="space-y-2 text-xs text-slate-400 font-mono">
                  <p>Size = Risk / |Entry - SL|</p>
                  <p>Max Risk = 2% per trade</p>
                  <p>Kill Switch = 15% DD</p>
                  <p>Half-Kelly = (bp-q)/b / 2</p>
                </div>
              </div>
            </div>

            {/* Right Panel: Phaser */}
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
          <div className="max-w-md w-full bg-white/[0.03] border border-white/[0.06] p-8 rounded-xl shadow-2xl text-center">
            <div className="text-7xl mb-4">{"\u{1F3B0}"}</div>
            <h2 className="text-3xl font-black text-white mb-2">
              Wheel Stopped
            </h2>
            <p className="text-slate-400 mb-6">
              {correct}/{total} risk questions answered correctly
            </p>

            <div className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4 mb-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Final Score</span>
                <span className="text-2xl font-black text-[#00f0ff]">
                  {score}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">XP Earned</span>
                <span className="text-lg font-bold text-[#ffaa00]">
                  +{xpEarned}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                <span className="text-sm text-slate-400">Total XP</span>
                <span className="text-lg font-bold text-[#00f0ff]">
                  {totalXp.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Level</span>
                <span className="text-sm font-bold text-amber-400">
                  Lv.{lvl.level} &mdash; {lvl.title}
                </span>
              </div>
            </div>

            <button
              onClick={startGame}
              className="w-full py-4 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-cyan-400 hover:to-blue-500 rounded-xl font-black text-xl text-black shadow-[0_0_30px_rgba(6,182,212,0.3)] transition-all hover:scale-[1.02] active:scale-95"
            >
              SPIN AGAIN {"\u{1F3B0}"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
