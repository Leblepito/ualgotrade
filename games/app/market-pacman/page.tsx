"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import { addXP } from "@/lib/xp";
import ShareButtons from "@/components/games/ShareButtons";
import FPSMonitor from "@/components/FPSMonitor";
import { recordGamePlay, recordGameComplete } from "@/lib/progression";
import { checkAchievements } from "@/lib/achievements";
import LearningPopup from "@/components/games/LearningPopup";

const PhaserGame = dynamic(
  () => import("@/components/PhaserGame").then((m) => ({ default: m.PhaserGame })),
  {
    ssr: false,
    loading: () => (
      <div className="w-full rounded-xl bg-slate-900/50 border border-white/10 flex items-center justify-center text-slate-400 text-sm" style={{ height: 460 }}>
        Loading game engine...
      </div>
    ),
  },
);

type GameState = "menu" | "playing" | "gameover";

export default function MarketPacmanPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const { data: wallet } = useCoinBalance();

  const [gameState, setGameState] = useState<GameState>("menu");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [won, setWon] = useState(false);
  const [gameKey, setGameKey] = useState(0);

  useEffect(() => {
    (async () => {
      try { setMe(await getMe()); } catch { setMe(null); } finally { setLoading(false); }
    })();
  }, []);

  const configFactory = useCallback((Phaser: typeof import("phaser")) => {
    // Dynamic import scene to avoid SSR
    const MarketPacmanScene = require("@/lib/scenes/MarketPacmanScene").default;
    const scene = new MarketPacmanScene();

    scene.onScoreUpdate = (s: number, l: number) => {
      setScore(s);
      setLives(l);
    };

    scene.onGameEnd = async (finalScore: number, didWin: boolean) => {
      setScore(finalScore);
      setWon(didWin);
      setGameState("gameover");
      await addXP("market_pacman_complete");
      recordGameComplete("market_pacman", finalScore);
      checkAchievements();
    };

    return {
      type: Phaser.AUTO,
      width: 19 * 32,
      height: 13 * 32 + 30,
      backgroundColor: "#0a0e17",
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_HORIZONTALLY },
      physics: {
        default: "arcade" as const,
        arcade: { gravity: { x: 0, y: 0 }, debug: false },
      },
      scene: [scene],
    };
  }, [gameKey]);

  const startGame = () => {
    setScore(0);
    setLives(3);
    setWon(false);
    setGameKey((k) => k + 1);
    setGameState("playing");
    recordGamePlay("market_pacman");
  };

  const handleSignOut = async () => { await signOut(); setMe(null); };
  const userLabel = me?.displayName || me?.email || null;

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteNav userLabel={null} />
        <main className="flex-1 flex items-center justify-center"><p className="text-slate-400">Loading...</p></main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} coinBalance={wallet?.balance} onSignOut={me ? handleSignOut : undefined} />

      <main className="flex-1">
        <div className="max-w-3xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-5">
          {/* Header */}
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
            <Link href="/" className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block">
              &larr; Back to Games
            </Link>
            <p className="text-xs uppercase tracking-[0.2em] text-yellow-400/80 mb-2">Maze + Price Action</p>
            <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">
              Market <span className="text-gradient">Pacman</span>
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Navigate the market maze, collect u2Coins, avoid bear ghosts. Eat bull power-ups to chase the bears!
              Arrow keys, WASD, or swipe to move.
            </p>
          </section>

          {gameState === "menu" && (
            <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-2xl font-bold text-white mx-auto mb-4">
                MP
              </div>
              <h2 className="text-xl font-bold text-white mb-2">Enter the Market Maze</h2>
              <p className="text-sm text-slate-300 mb-4 max-w-md mx-auto">
                Collect all u2Coins while avoiding bear ghosts. Grab green power-ups to become a bull and chase bears for bonus points!
              </p>
              <div className="flex flex-wrap gap-4 justify-center mb-6 text-xs text-slate-400">
                <span><span className="inline-block w-3 h-3 rounded-full bg-[#fcd34d] mr-1 align-middle" /> Coin (+10)</span>
                <span><span className="inline-block w-3 h-3 rounded-full bg-[#00ff88] mr-1 align-middle" /> Power-up (+50)</span>
                <span><span className="inline-block w-3 h-3 rounded-full bg-[#ff3366] mr-1 align-middle" /> Bear Ghost</span>
                <span><span className="inline-block w-3 h-3 rounded-full bg-[#00f0ff] mr-1 align-middle" /> You</span>
              </div>
              <button
                type="button"
                onClick={startGame}
                className="inline-flex justify-center rounded-xl bg-gradient-to-r from-yellow-500 to-orange-500 px-8 py-3 text-sm font-bold text-slate-950 hover:from-yellow-400 hover:to-orange-400 transition-colors"
              >
                Start Game
              </button>
            </section>
          )}

          {gameState === "playing" && <LearningPopup gameId="market_pacman" />}
          {gameState === "playing" && (
            <>
              <div className="flex items-center justify-between glass-panel rounded-xl px-4 py-2">
                <span className="text-sm text-slate-400">Score <span className="text-yellow-300 font-bold">{score}</span></span>
                <span className="text-sm text-slate-400">Lives <span className="text-cyan-300 font-bold">{"♥".repeat(Math.max(lives, 0))}</span></span>
              </div>

              <div className="rounded-2xl overflow-hidden border border-white/10 flex justify-center bg-[#0a0e17] relative w-full" style={{ minHeight: 300, touchAction: "none" }}>
                <FPSMonitor />
                <PhaserGame key={gameKey} configFactory={configFactory} />
              </div>

              <p className="text-xs text-slate-500 text-center">Arrow keys, WASD, or swipe to move</p>
            </>
          )}

          {gameState === "gameover" && (
            <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
              <h2 className={`text-2xl font-bold mb-2 ${won ? "text-emerald-300" : "text-rose-300"}`}>
                {won ? "Market Cleared!" : "Liquidated!"}
              </h2>
              <p className="text-4xl font-bold text-yellow-300 tabular-nums mb-1">{score}</p>
              <p className="text-sm text-slate-400 mb-1">Total Points</p>
              <p className="text-xs text-emerald-300 mb-4">+75 XP earned!</p>
              <ShareButtons game="Market Pacman" score={score} path="/market-pacman" />
              <div className="flex items-center justify-center gap-3 mt-4">
                <button
                  type="button"
                  onClick={startGame}
                  className="inline-flex justify-center rounded-xl bg-gradient-to-r from-yellow-500 to-orange-500 px-6 py-3 text-sm font-bold text-slate-950 hover:from-yellow-400 hover:to-orange-400 transition-colors"
                >
                  Play Again
                </button>
                <Link
                  href="/"
                  className="inline-flex justify-center rounded-xl border border-white/10 bg-white/5 px-6 py-3 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors"
                >
                  Back to Games
                </Link>
              </div>
            </section>
          )}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
