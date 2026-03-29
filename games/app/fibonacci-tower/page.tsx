"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import { addXP, XP_TABLE } from "@/lib/xp";
import ShareButtons from "@/components/games/ShareButtons";
import FPSMonitor from "@/components/FPSMonitor";
import GlobalProgress from "@/components/games/GlobalProgress";
import { recordGamePlay, recordGameComplete } from "@/lib/progression";
import { checkAchievements } from "@/lib/achievements";
import LearningPopup from "@/components/games/LearningPopup";

const PhaserGame = dynamic(
  () => import("@/components/PhaserGame").then((m) => ({ default: m.PhaserGame })),
  {
    ssr: false,
    loading: () => (
      <div className="w-full rounded-xl bg-slate-900/50 border border-white/10 flex items-center justify-center text-slate-400 text-sm" style={{ height: 420 }}>
        Loading Fibonacci engine...
      </div>
    ),
  },
);

type GameState = "menu" | "playing" | "gameover";

export default function FibonacciTowerPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const { data: wallet } = useCoinBalance();
  const [gameState, setGameState] = useState<GameState>("menu");
  const [gameKey, setGameKey] = useState(0);
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(1);
  const [mistakes, setMistakes] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [towerHeight, setTowerHeight] = useState(0);
  const [perfect, setPerfect] = useState(false);

  useEffect(() => {
    (async () => {
      try { setMe(await getMe()); } catch { setMe(null); } finally { setLoading(false); }
    })();
  }, []);

  const configFactory = useCallback((Phaser: typeof import("phaser")) => {
    const FibonacciTowerScene = require("@/lib/scenes/FibonacciTowerScene").default;
    const scene = new FibonacciTowerScene();

    scene.onScoreChange = (s: number, r: number, total: number, m: number) => {
      setScore(s); setRound(r); setMistakes(m);
    };

    scene.onGameOver = async (finalScore: number, height: number, isPerfect: boolean) => {
      setFinalScore(finalScore);
      setTowerHeight(height);
      setPerfect(isPerfect);
      setGameState("gameover");
      if (isPerfect) await addXP("fibonacci_tower_perfect");
      else await addXP("fibonacci_tower_complete");
      recordGameComplete("fibonacci_tower", finalScore);
      checkAchievements();
    };

    return {
      type: Phaser.AUTO,
      width: 640,
      height: 420,
      backgroundColor: "#070b12",
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_HORIZONTALLY },
      physics: { default: "arcade" as const, arcade: { gravity: { x: 0, y: 0 }, debug: false } },
      scene: [scene],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameKey]);

  const startGame = () => {
    setScore(0); setRound(1); setMistakes(0);
    setFinalScore(0); setTowerHeight(0); setPerfect(false);
    setGameKey((k) => k + 1);
    setGameState("playing");
    recordGamePlay("fibonacci_tower");
  };

  const handleSignOut = async () => { await signOut(); setMe(null); };
  const userLabel = me?.displayName || me?.email || null;

  if (loading) return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={null} />
      <main className="flex-1 flex items-center justify-center"><p className="text-slate-400">Loading...</p></main>
      <SiteFooter />
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} coinBalance={wallet?.balance} onSignOut={me ? handleSignOut : undefined} />
      <main className="flex-1">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-5">
          {/* Header */}
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
            <Link href="/" className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block">
              &larr; Back to Games
            </Link>
            <p className="text-xs uppercase tracking-[0.2em] text-purple-300/80 mb-2">Fibonacci Mastery</p>
            <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">
              Fibonacci <span className="text-gradient">Tower</span>
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Identify the correct Fibonacci retracement level to build your tower. 3 mistakes and it collapses!
            </p>
          </section>

          {gameState === "menu" && (
            <>
              <GlobalProgress compact coinBalance={wallet?.balance} />
              <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-400 to-pink-600 flex items-center justify-center text-2xl mx-auto mb-4">
                  FT
                </div>
                <h2 className="text-xl font-bold text-white mb-2">Build Your Tower</h2>
                <p className="text-sm text-slate-300 mb-4 max-w-md mx-auto">
                  10 rounds of Fibonacci level identification. Each correct answer adds a floor. 3 wrong = tower collapses!
                </p>
                <div className="grid grid-cols-3 gap-3 max-w-sm mx-auto mb-6">
                  <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-2 text-center">
                    <p className="text-xs text-slate-500">Rounds</p>
                    <p className="text-lg font-bold text-white">10</p>
                  </div>
                  <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-2 text-center">
                    <p className="text-xs text-slate-500">Lives</p>
                    <p className="text-lg font-bold text-rose-300">3</p>
                  </div>
                  <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-2 text-center">
                    <p className="text-xs text-slate-500">XP</p>
                    <p className="text-lg font-bold text-purple-300">75-200</p>
                  </div>
                </div>
                <div className="flex flex-wrap justify-center gap-2 mb-6">
                  {["23.6%", "38.2%", "50%", "61.8%", "78.6%"].map((l) => (
                    <span key={l} className="text-xs px-2 py-1 rounded-lg bg-purple-500/20 text-purple-300 font-mono">{l}</span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="inline-flex justify-center rounded-xl bg-gradient-to-r from-purple-400 to-pink-500 px-8 py-3 text-sm font-bold text-white hover:from-purple-300 hover:to-pink-400 transition-colors"
                >
                  Start Building
                </button>
              </section>
            </>
          )}

          {gameState === "playing" && <LearningPopup gameId="fibonacci_tower" />}
          {gameState === "playing" && (
            <>
              <div className="flex items-center justify-between glass-panel rounded-xl px-4 py-2">
                <span className="text-sm text-slate-400">Round <span className="text-white font-bold">{round}/10</span></span>
                <span className="text-sm text-slate-400">
                  {"❤️".repeat(3 - mistakes)}{"🖤".repeat(mistakes)}
                </span>
                <span className="text-sm text-slate-400">Score <span className="text-yellow-300 font-bold">{score}</span></span>
              </div>
              <div className="rounded-2xl overflow-hidden border border-white/10 relative" style={{ minHeight: 280, touchAction: "none" }}>
                <FPSMonitor />
                <PhaserGame key={gameKey} configFactory={configFactory} />
              </div>
              <p className="text-[10px] text-slate-600 text-center">
                Tap the correct Fibonacci retracement level (23.6% / 38.2% / 50% / 61.8% / 78.6%)
              </p>
            </>
          )}

          {gameState === "gameover" && (
            <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
              <h2 className="text-2xl font-bold text-white mb-2">
                {perfect ? "Perfect Tower!" : towerHeight > 0 ? "Tower Complete!" : "Tower Collapsed!"}
              </h2>
              <p className="text-4xl font-bold text-yellow-300 tabular-nums mb-1">{finalScore}</p>
              <p className="text-sm text-slate-400 mb-1">Score</p>

              <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto mb-4">
                <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-3 text-center">
                  <p className="text-[10px] text-slate-500">Tower Height</p>
                  <p className="text-lg font-bold text-cyan-300">{towerHeight}/10</p>
                </div>
                <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-3 text-center">
                  <p className="text-[10px] text-slate-500">Mistakes</p>
                  <p className="text-lg font-bold text-rose-300">{mistakes}</p>
                </div>
              </div>

              <p className="text-xs text-emerald-300 mb-4">
                +{perfect ? XP_TABLE.fibonacci_tower_perfect : XP_TABLE.fibonacci_tower_complete} XP earned! (sanal para rewards)
              </p>

              <ShareButtons game="Fibonacci Tower" score={finalScore} path="/fibonacci-tower" />
              <div className="flex items-center justify-center gap-3 mt-4">
                <button type="button" onClick={startGame} className="inline-flex justify-center rounded-xl bg-gradient-to-r from-purple-400 to-pink-500 px-6 py-3 text-sm font-bold text-white hover:from-purple-300 hover:to-pink-400 transition-colors">
                  Play Again
                </button>
                <Link href="/" className="inline-flex justify-center rounded-xl border border-white/10 bg-white/5 px-6 py-3 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors">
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
