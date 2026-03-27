"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { addXP, getXP, getLevelInfo, XP_TABLE } from "@/lib/game-engine";
import { EventBus } from "@/lib/phaser/EventBus";

// ==========================================
// SMC BLOCK DEFINITIONS (kept for menu UI)
// ==========================================

type BlockId = "OB" | "BB" | "MB";

const BLOCK_LORE: Record<
  BlockId,
  { id: BlockId; name: string; icon: string; color: string; metaphor: string; desc: string }
> = {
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

type GamePhase = "menu" | "playing" | "gameover";

export default function BlockMasterPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<unknown | null>(null);

  const [phase, setPhase] = useState<GamePhase>("menu");
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [total, setTotal] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [totalXp, setTotalXp] = useState(0);

  useEffect(() => {
    setTotalXp(getXP());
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
    setStreak(0);
    setCorrect(0);
    setTotal(0);
    setXpEarned(0);

    const Phaser = (await import("phaser")).default;
    const { BlockMasterScene } = await import("@/lib/phaser/scenes/BlockMasterScene");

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
      scene: [BlockMasterScene],
    });

    gameRef.current = game;
  }, [destroyGame]);

  // EventBus listeners
  useEffect(() => {
    const onScoreUpdate = (data: { score: number; streak: number }) => {
      setScore(data.score);
      setStreak(data.streak);
    };

    const onGameOver = (data: { score: number; xp: number; correct: number; total: number }) => {
      setScore(data.score);
      setCorrect(data.correct);
      setTotal(data.total);
      setPhase("gameover");

      const xp = data.xp;
      addXP(xp);
      setXpEarned(xp);
      setTotalXp(getXP());
    };

    EventBus.on("score-update", onScoreUpdate);
    EventBus.on("game-over", onGameOver);

    return () => {
      EventBus.off("score-update", onScoreUpdate);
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
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Trading Games
          </Link>
        </div>

        {/* MENU */}
        {phase === "menu" && (
          <div className="max-w-2xl w-full bg-white/[0.03] border border-white/[0.06] p-8 rounded-xl shadow-2xl text-center relative overflow-hidden">
            <div className="absolute top-[-20%] right-[-10%] w-64 h-64 bg-indigo-600 rounded-full mix-blend-multiply filter blur-3xl opacity-20" />
            <div className="absolute bottom-0 left-[-5%] w-48 h-48 bg-cyan-600 rounded-full mix-blend-multiply filter blur-3xl opacity-10" />

            <div className="w-20 h-20 rounded-xl bg-gradient-to-br from-indigo-500/20 to-cyan-500/20 border border-white/[0.06] flex items-center justify-center text-4xl mx-auto mb-4 shadow-lg shadow-indigo-500/20">
              {"\u{1F9D9}\u200D\u2642\uFE0F"}
            </div>
            <h1 className="text-4xl font-black mb-2 text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">
              Lumi: Block Master
            </h1>
            <p className="text-slate-400 mb-6 font-medium text-sm max-w-md mx-auto">
              Smart Money Concepts (SMC) block identification. Read the footprints price leaves behind and identify the correct block!
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6 text-left">
              {(Object.values(BLOCK_LORE) as (typeof BLOCK_LORE)[BlockId][]).map((block) => {
                const blockColor =
                  block.color === "emerald"
                    ? "#34d399"
                    : block.color === "rose"
                      ? "#fb7185"
                      : "#fbbf24";
                return (
                  <div
                    key={block.id}
                    className="bg-white/[0.02] p-4 rounded-xl border border-white/[0.06] hover:border-slate-600/80 transition-colors"
                  >
                    <div className="text-2xl mb-2">{block.icon}</div>
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-xs font-black" style={{ color: blockColor }}>
                        {block.id}
                      </span>
                      <span className="text-xs text-slate-400">—</span>
                      <span className="text-xs font-semibold text-slate-300">{block.metaphor}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">{block.desc}</p>
                  </div>
                );
              })}
            </div>

            {/* XP + Level Badge */}
            <div className="mb-5 flex items-center justify-center gap-3 bg-indigo-500/5 border border-indigo-500/15 rounded-xl px-5 py-3">
              <div className="text-lg">{"\u26A1"}</div>
              <div className="text-left">
                <p className="text-sm font-bold text-indigo-300">
                  Level {lvl.level} — {lvl.title}
                </p>
                <p className="text-xs text-slate-500">
                  {totalXp.toLocaleString()} XP · +{XP_TABLE.block_master_correct} XP per correct block
                </p>
              </div>
            </div>

            <button
              onClick={startGame}
              className="w-full py-4 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-cyan-400 hover:to-blue-500 rounded-xl font-black text-xl text-black shadow-[0_0_25px_rgba(0,240,255,0.3)] transition-all hover:scale-[1.02] active:scale-95"
            >
              START SIMULATION
            </button>
          </div>
        )}

        {/* GAME SCREEN */}
        {phase === "playing" && (
          <div className="max-w-5xl w-full flex flex-col gap-4">
            {/* HUD */}
            <div className="flex justify-between items-center bg-white/[0.03] px-6 py-4 rounded-xl border border-white/[0.06] shadow-lg">
              <div className="flex items-center gap-6">
                <div>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Score</p>
                  <p className="text-2xl font-black text-[#00f0ff]">{score}</p>
                </div>
                {streak >= 3 && (
                  <div>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Streak</p>
                    <p className="text-2xl font-black text-[#ffaa00]">{streak}</p>
                  </div>
                )}
              </div>
              <div className="text-sm text-slate-400">
                {correct}/{total} correct
              </div>
            </div>

            {/* Phaser Game Container */}
            <div className="relative bg-white/[0.02] rounded-xl border border-white/[0.06] shadow-2xl overflow-hidden">
              <div
                ref={containerRef}
                className="w-full"
                style={{ minHeight: 400 }}
              />
            </div>

            {/* Hint */}
            <div className="bg-white/[0.02] p-4 rounded-xl text-xs text-slate-400 text-center border border-white/[0.06]">
              {"\u{1F4A1}"} <strong className="text-slate-300">Hint:</strong>{" "}
              If the previous high was swept (liquidity taken) {"\u2192"}{" "}
              <span className="text-[#ff3366] font-semibold">Breaker Block</span>.{" "}
              If it failed to make a new high {"\u2192"}{" "}
              <span className="text-[#ffaa00] font-semibold">Mitigation Block</span>.{" "}
              Last opposite candle before BOS {"\u2192"}{" "}
              <span className="text-[#00ff88] font-semibold">Order Block</span>.
            </div>
          </div>
        )}

        {/* GAME OVER */}
        {phase === "gameover" && (
          <div className="max-w-md w-full bg-white/[0.03] border border-white/[0.06] p-8 rounded-xl shadow-2xl text-center">
            <div className="text-7xl mb-6">{"\u{1F4C9}"}</div>
            <h2 className="text-3xl font-black text-white mb-2">Simulation Complete</h2>
            <p className="text-slate-400 mb-6">
              {correct}/{total} blocks identified correctly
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
              className="w-full py-4 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-cyan-400 hover:to-blue-500 rounded-xl font-black text-xl text-black shadow-[0_0_25px_rgba(0,240,255,0.3)] transition-all hover:scale-[1.02] active:scale-95"
            >
              TRY AGAIN
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
