"use client";

import { useEffect, useRef, useState, useCallback } from "react";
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
  { ssr: false, loading: () => <div className="w-full rounded-xl bg-slate-900/50 border border-white/10 flex items-center justify-center text-slate-400 text-sm" style={{ height: 400 }}>Loading game engine...</div> },
);

type GameState = "menu" | "playing" | "gameover";

function useContainerSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 640, h: 380 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      const isPortrait = window.innerHeight > window.innerWidth;
      const h = isPortrait ? Math.round(w * 0.7) : Math.round(w * 0.594);
      setSize({ w: Math.min(w, 800), h: Math.min(h, 500) });
    };
    update();
    window.addEventListener("resize", update);
    const mo = new ResizeObserver(update);
    mo.observe(el);
    return () => { window.removeEventListener("resize", update); mo.disconnect(); };
  }, []);
  return { ref, size };
}

export default function BollingerStormPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const { data: wallet } = useCoinBalance();
  const [gameState, setGameState] = useState<GameState>("menu");
  const [score, setScore] = useState(0);
  const [roundInfo, setRoundInfo] = useState({ round: 0, total: 5 });
  const [gameKey, setGameKey] = useState(0);
  const { ref: containerRef, size: containerSize } = useContainerSize();

  useEffect(() => {
    (async () => { try { setMe(await getMe()); } catch { setMe(null); } finally { setLoading(false); } })();
  }, []);

  const configFactory = useCallback((Phaser: typeof import("phaser")) => {
    const BollingerStormScene = require("@/lib/scenes/BollingerStormScene").default;
    const scene = new BollingerStormScene();
    scene.onScoreChange = (s: number, _streak: number, round: number, total: number) => {
      setScore(s); setRoundInfo({ round, total });
    };
    scene.onGameOver = async (finalScore: number) => {
      setScore(finalScore); setGameState("gameover");
      if (finalScore >= 500) await addXP("bollinger_storm_perfect");
      else await addXP("bollinger_storm_complete");
      recordGameComplete("bollinger_storm", finalScore);
      checkAchievements();
    };
    return {
      type: Phaser.AUTO, width: containerSize.w, height: containerSize.h, backgroundColor: "#0a0e17",
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_HORIZONTALLY },
      physics: { default: "arcade" as const, arcade: { gravity: { x: 0, y: 0 }, debug: false } },
      scene: [scene],
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only rebuild on gameKey, not resize
  }, [gameKey]);

  const startGame = () => { setScore(0); setRoundInfo({ round: 1, total: 5 }); setGameKey((k) => k + 1); setGameState("playing"); recordGamePlay("bollinger_storm"); };
  const handleSignOut = async () => { await signOut(); setMe(null); };
  const userLabel = me?.displayName || me?.email || null;

  if (loading) return (<div className="min-h-screen flex flex-col"><SiteNav userLabel={null} /><main className="flex-1 flex items-center justify-center"><p className="text-slate-400">Loading...</p></main><SiteFooter /></div>);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav userLabel={userLabel} coinBalance={wallet?.balance} onSignOut={me ? handleSignOut : undefined} />
      <main className="flex-1">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-5">
          <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
            <Link href="/" className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block">&larr; Back to Games</Link>
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-300/80 mb-2">Band Squeeze Prediction</p>
            <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">Bollinger <span className="text-gradient">Storm</span></h1>
            <p className="mt-2 text-sm text-slate-300">Identify Bollinger Band states. Now powered by Phaser engine.</p>
          </section>

          {gameState === "menu" && (
            <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-2xl font-bold text-white mx-auto mb-4">BB</div>
              <h2 className="text-xl font-bold text-white mb-2">Bollinger Band Challenge</h2>
              <p className="text-sm text-slate-300 mb-6 max-w-md mx-auto">5 charts with Bollinger Bands. Is it Squeeze, Expansion, or Normal?</p>
              <button type="button" onClick={startGame} className="inline-flex justify-center rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-8 py-3 text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors">Start Game</button>
            </section>
          )}

          {gameState === "playing" && <LearningPopup gameId="bollinger_storm" />}
          {gameState === "playing" && (
            <>
              <div className="flex items-center justify-between glass-panel rounded-xl px-4 py-2">
                <span className="text-sm text-slate-400">Round <span className="text-white font-bold">{roundInfo.round}/{roundInfo.total}</span></span>
                <span className="text-sm text-slate-400">Score <span className="text-yellow-300 font-bold">{score}</span></span>
              </div>
              <div ref={containerRef} className="rounded-2xl overflow-hidden border border-white/10 relative" style={{ minHeight: 240, touchAction: "none" }}>
                <FPSMonitor />
                <PhaserGame key={gameKey} configFactory={configFactory} />
              </div>
            </>
          )}

          {gameState === "gameover" && (
            <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
              <h2 className="text-2xl font-bold text-white mb-2">Game Over!</h2>
              <p className="text-4xl font-bold text-yellow-300 tabular-nums mb-1">{score}</p>
              <p className="text-sm text-slate-400 mb-1">Total Points</p>
              <p className="text-xs text-emerald-300 mb-4">+{score >= 500 ? "150" : "50"} XP earned!</p>
              <ShareButtons game="Bollinger Storm" score={score} path="/bollinger-storm" />
              <div className="flex items-center justify-center gap-3 mt-4">
                <button type="button" onClick={startGame} className="inline-flex justify-center rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-6 py-3 text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors">Play Again</button>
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
