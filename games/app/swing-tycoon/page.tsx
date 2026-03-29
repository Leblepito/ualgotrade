"use client";

import { useEffect, useState, useCallback, useRef } from "react";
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
import { isMobile } from "@/lib/touch";
import LearningPopup from "@/components/games/LearningPopup";

const PhaserGame = dynamic(
  () => import("@/components/PhaserGame").then((m) => ({ default: m.PhaserGame })),
  {
    ssr: false,
    loading: () => (
      <div
        className="w-full rounded-xl bg-slate-900/50 border border-white/10 flex items-center justify-center text-slate-400 text-sm"
        style={{ height: 420 }}
      >
        Loading trading engine...
      </div>
    ),
  },
);

type GameState = "menu" | "playing" | "gameover";

function useContainerSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 640, h: 400 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      const mobile = isMobile();
      const h = mobile ? Math.round(w * 0.7) : Math.round(w * 0.56);
      setSize({ w: Math.min(w, 800), h: Math.min(h, 480) });
    };
    update();
    window.addEventListener("resize", update);
    const mo = new ResizeObserver(update);
    mo.observe(el);
    return () => { window.removeEventListener("resize", update); mo.disconnect(); };
  }, []);
  return { ref, size };
}

export default function SwingTycoonPage() {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const { data: wallet } = useCoinBalance();
  const [gameState, setGameState] = useState<GameState>("menu");
  const [gameKey, setGameKey] = useState(0);
  const { ref: containerRef, size: containerSize } = useContainerSize();

  // Live stats from scene
  const [price, setPrice] = useState(0);
  const [pnl, setPnl] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [round, setRound] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [finalStats, setFinalStats] = useState({ totalPnL: 0, bestTrade: 0, maxDD: 0 });

  useEffect(() => {
    (async () => {
      try { setMe(await getMe()); } catch { setMe(null); } finally { setLoading(false); }
    })();
  }, []);

  const configFactory = useCallback((Phaser: typeof import("phaser")) => {
    const SwingTycoonScene = require("@/lib/scenes/SwingTycoonScene").default;
    const scene = new SwingTycoonScene();

    scene.onStateUpdate = (p: number, pnl: number, tl: number, r: number) => {
      setPrice(p);
      setPnl(pnl);
      setTimeLeft(Math.ceil(tl / 1000));
      setRound(r);
    };

    scene.onRoundEnd = (_r: number, _rpnl: number, _total: number) => {
      // Round transition handled in scene
    };

    scene.onGameEnd = async (score: number, totalPnL: number, bestTrade: number, maxDD: number) => {
      setFinalScore(score);
      setFinalStats({ totalPnL, bestTrade, maxDD });
      setGameState("gameover");
      if (score >= 1000) await addXP("swing_tycoon_perfect");
      else await addXP("swing_tycoon_complete");
      recordGameComplete("swing_tycoon", score);
      checkAchievements();
    };

    return {
      type: Phaser.AUTO,
      width: containerSize.w,
      height: containerSize.h,
      backgroundColor: "#070b12",
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_HORIZONTALLY },
      physics: { default: "arcade" as const, arcade: { gravity: { x: 0, y: 0 }, debug: false } },
      input: { activePointers: 2 },
      scene: [scene],
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only rebuild on gameKey, not resize
  }, [gameKey]);

  const startGame = () => {
    setPrice(0); setPnl(0); setTimeLeft(60); setRound(1);
    setFinalScore(0); setFinalStats({ totalPnL: 0, bestTrade: 0, maxDD: 0 });
    setGameKey((k) => k + 1);
    setGameState("playing");
    recordGamePlay("swing_tycoon");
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
            <p className="text-xs uppercase tracking-[0.2em] text-emerald-300/80 mb-2">Swing Trading Simulator</p>
            <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">
              Swing Trader <span className="text-gradient">Tycoon</span>
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Trade a simulated market — buy/sell, set SL/TP by dragging, maximize profit in 5 rounds.
              u2Coin rewards are sanal para (virtual currency).
            </p>
          </section>

          {gameState === "menu" && (
            <>
              <GlobalProgress compact coinBalance={wallet?.balance} />
              <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-600 flex items-center justify-center text-2xl mx-auto mb-4">
                  ST
                </div>
                <h2 className="text-xl font-bold text-white mb-2">Ready to Trade?</h2>
                <p className="text-sm text-slate-300 mb-4 max-w-md mx-auto">
                  5 rounds, 60 seconds each. Buy or sell, drag your Stop Loss and Take Profit lines. Maximize your PnL!
                </p>
                <div className="grid grid-cols-3 gap-3 max-w-sm mx-auto mb-6">
                  <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-2 text-center">
                    <p className="text-xs text-slate-500">Rounds</p>
                    <p className="text-lg font-bold text-white">5</p>
                  </div>
                  <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-2 text-center">
                    <p className="text-xs text-slate-500">Time</p>
                    <p className="text-lg font-bold text-white">60s</p>
                  </div>
                  <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-2 text-center">
                    <p className="text-xs text-slate-500">XP</p>
                    <p className="text-lg font-bold text-emerald-300">75-200</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="inline-flex justify-center rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-500 px-8 py-3 text-sm font-bold text-slate-950 hover:from-emerald-300 hover:to-cyan-400 transition-colors"
                >
                  Start Trading
                </button>
              </section>
            </>
          )}

          {gameState === "playing" && <LearningPopup gameId="swing_tycoon" />}
          {gameState === "playing" && (
            <>
              {/* Live Stats Bar */}
              <div className="flex items-center justify-between glass-panel rounded-xl px-4 py-2">
                <span className="text-sm text-slate-400">
                  Round <span className="text-white font-bold">{round}/5</span>
                </span>
                <span className="text-sm font-mono text-yellow-300 font-bold">{timeLeft}s</span>
                <span className={`text-sm font-mono font-bold ${pnl >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                  {pnl >= 0 ? "+" : ""}{pnl.toFixed(2)}
                </span>
                <span className="text-sm font-mono text-white">${price.toFixed(2)}</span>
              </div>

              {/* Game Container */}
              <div ref={containerRef} className="rounded-2xl overflow-hidden border border-white/10 relative" style={{ minHeight: 280, touchAction: "none" }}>
                <FPSMonitor />
                <PhaserGame key={gameKey} configFactory={configFactory} />
              </div>

              {/* Instructions */}
              <p className="text-[10px] text-slate-600 text-center">
                BUY/SELL to open position. Drag red (SL) and green (TP) lines to adjust. CLOSE to exit manually.
              </p>
            </>
          )}

          {gameState === "gameover" && (
            <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center">
              <h2 className="text-2xl font-bold text-white mb-2">Trading Session Complete!</h2>
              <p className="text-4xl font-bold text-yellow-300 tabular-nums mb-1">{finalScore}</p>
              <p className="text-sm text-slate-400 mb-4">Final Score</p>

              <div className="grid grid-cols-3 gap-3 max-w-sm mx-auto mb-4">
                <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-3 text-center">
                  <p className="text-[10px] text-slate-500">Total PnL</p>
                  <p className={`text-lg font-bold tabular-nums ${finalStats.totalPnL >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                    {finalStats.totalPnL >= 0 ? "+" : ""}{finalStats.totalPnL.toFixed(1)}
                  </p>
                </div>
                <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-3 text-center">
                  <p className="text-[10px] text-slate-500">Best Trade</p>
                  <p className="text-lg font-bold text-emerald-300 tabular-nums">+{finalStats.bestTrade.toFixed(1)}</p>
                </div>
                <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] p-3 text-center">
                  <p className="text-[10px] text-slate-500">Max DD</p>
                  <p className="text-lg font-bold text-rose-300 tabular-nums">{finalStats.maxDD.toFixed(1)}</p>
                </div>
              </div>

              <p className="text-xs text-emerald-300 mb-4">
                +{finalScore >= 1000 ? XP_TABLE.swing_tycoon_perfect : XP_TABLE.swing_tycoon_complete} XP earned! (sanal para rewards)
              </p>

              <ShareButtons game="Swing Tycoon" score={finalScore} path="/swing-tycoon" />
              <div className="flex items-center justify-center gap-3 mt-4">
                <button
                  type="button"
                  onClick={startGame}
                  className="inline-flex justify-center rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-500 px-6 py-3 text-sm font-bold text-slate-950 hover:from-emerald-300 hover:to-cyan-400 transition-colors"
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
