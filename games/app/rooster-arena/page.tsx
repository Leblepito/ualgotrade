"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { getMe, signOut, type MeResult } from "@/lib/auth";
import { useCoinBalance } from "@/hooks/useCoinBalance";
import { addXP } from "@/lib/xp";
import ShareButtons from "@/components/games/ShareButtons";
import FPSMonitor from "@/components/FPSMonitor";
import { RoosterCard } from "@/components/rooster/RoosterCard";
import { RoosterCreator } from "@/components/rooster/RoosterCreator";
import { StatBars } from "@/components/rooster/StatBars";
import type { Rooster, BattleResult, DifficultyType } from "@/lib/rooster/types";
import { roosterStorage } from "@/lib/rooster/storage";
import { generateOpponent } from "@/lib/rooster/ai";
import { calcLevel, generateStats, calcPowerRating } from "@/lib/rooster/stats";
import { claimBattleWin, placeBattleBet, initBetFlush } from "@/lib/rooster/wallet";
import { recordGamePlay, recordGameComplete } from "@/lib/progression";
import { checkAchievements } from "@/lib/achievements";

// ---------------------------------------------------------------------------
// Dynamic Phaser import — SSR disabled
// ---------------------------------------------------------------------------

const PhaserGame = dynamic(
  () => import("@/components/PhaserGame").then((m) => ({ default: m.PhaserGame })),
  {
    ssr: false,
    loading: () => (
      <div
        className="w-full rounded-xl bg-slate-900/50 border border-white/10 flex items-center justify-center text-slate-400 text-sm"
        style={{ height: 500 }}
      >
        Loading battle engine...
      </div>
    ),
  }
);

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Screen = "roster" | "select" | "matchmaking" | "battle" | "result";

const DIFFICULTY_CONFIG: Record<
  DifficultyType,
  { label: string; color: string; ring: string; xpMultLabel: string; desc: string }
> = {
  easy:   { label: "Easy",   color: "bg-emerald-500/20 border-emerald-500/30 text-emerald-300", ring: "ring-emerald-400", xpMultLabel: "×1.0 XP", desc: "Weaker opponent, safe bet payout" },
  normal: { label: "Normal", color: "bg-yellow-500/20 border-yellow-500/30 text-yellow-300",   ring: "ring-yellow-400",  xpMultLabel: "×1.5 XP", desc: "Matched difficulty, standard payout" },
  hard:   { label: "Hard",   color: "bg-rose-500/20 border-rose-500/30 text-rose-300",         ring: "ring-rose-400",   xpMultLabel: "×2.0 XP", desc: "Counter-pattern opponent, high reward" },
};

const BET_OPTIONS = [0, 100, 500, 1000] as const;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function RoosterArenaPage() {
  // Auth
  const [me, setMe] = useState<MeResult | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const { data: wallet, refresh: refreshBalance } = useCoinBalance();

  // Screen state machine
  const [screen, setScreen] = useState<Screen>("roster");

  // Roster
  const [roosters, setRoosters] = useState<Rooster[]>([]);
  const [showCreator, setShowCreator] = useState(false);

  // Select screen
  const [selectedRooster, setSelectedRooster] = useState<Rooster | null>(null);
  const [difficulty, setDifficulty] = useState<DifficultyType>("normal");
  const [betAmount, setBetAmount] = useState<number>(0);
  const [showBetConfirm, setShowBetConfirm] = useState(false);

  // Matchmaking
  const [opponent, setOpponent] = useState<Rooster | null>(null);
  const [matchmakingDone, setMatchmakingDone] = useState(false);

  // Battle
  const [gameKey, setGameKey] = useState(0);
  const [battleResult, setBattleResult] = useState<BattleResult | null>(null);

  // Result XP display
  const [xpAwarded, setXpAwarded] = useState(0);
  const [leveledUp, setLeveledUp] = useState(false);
  const [levelUpDismissed, setLevelUpDismissed] = useState(false);
  const [prevLevel, setPrevLevel] = useState(1);
  const [xpBarKey, setXpBarKey] = useState(0);

  // beforeunload guard
  const isBattleActiveRef = useRef(false);

  // ---------------------------------------------------------------------------
  // Auth
  // ---------------------------------------------------------------------------

  useEffect(() => {
    (async () => {
      try { setMe(await getMe()); } catch { setMe(null); } finally { setAuthLoading(false); }
    })();
  }, []);

  useEffect(() => {
    initBetFlush();
  }, []);

  // Auto-dismiss level-up overlay after 3s
  useEffect(() => {
    if (!leveledUp || levelUpDismissed) return;
    const id = setTimeout(() => setLevelUpDismissed(true), 3000);
    return () => clearTimeout(id);
  }, [leveledUp, levelUpDismissed]);

  // ---------------------------------------------------------------------------
  // Load roosters from storage
  // ---------------------------------------------------------------------------

  useEffect(() => {
    setRoosters(roosterStorage.loadRoosters());
  }, []);

  // ---------------------------------------------------------------------------
  // beforeunload guard during active bet
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isBattleActiveRef.current && betAmount > 0) {
        e.preventDefault();
        e.returnValue = "You have an active battle with a bet. Leaving now will forfeit your bet.";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [betAmount]);

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  const handleSignOut = async () => { await signOut(); setMe(null); };
  const userLabel = me?.displayName || me?.email || null;

  const handleRoosterCreated = (rooster: Rooster) => {
    setRoosters(roosterStorage.loadRoosters());
    setShowCreator(false);
    void addXP("rooster_create");
  };

  const handleSelectRooster = (rooster: Rooster) => {
    setSelectedRooster(rooster);
    setScreen("select");
  };

  const handleEnterArena = () => {
    if (betAmount > 0) {
      setShowBetConfirm(true);
    } else {
      startMatchmaking();
    }
  };

  const startMatchmaking = () => {
    if (!selectedRooster) return;
    setShowBetConfirm(false);
    setMatchmakingDone(false);
    setOpponent(null);
    setScreen("matchmaking");
    recordGamePlay("rooster_arena");

    // 1.5 s fake matchmaking → generate opponent
    setTimeout(() => {
      const opp = generateOpponent(
        selectedRooster.level,
        difficulty,
        selectedRooster.style.pattern
      );
      setOpponent(opp);
      setMatchmakingDone(true);
    }, 1500);

    // 1.5 + 2 s → start battle
    setTimeout(async () => {
      if (betAmount > 0) {
        await placeBattleBet(betAmount);
      }
      isBattleActiveRef.current = true;
      setGameKey((k) => k + 1);
      setScreen("battle");
    }, 3500);
  };

  // Phaser configFactory — stable reference via useCallback + gameKey dependency
  const configFactory = useCallback(
    (Phaser: typeof import("phaser")) => {
      if (!selectedRooster || !opponent) {
        // Minimal fallback config — should never be reached in normal flow
        return {
          type: Phaser.AUTO,
          width: 800,
          height: 500,
          backgroundColor: "#0a0e17",
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          scene: [] as any,
        };
      }

      // Dynamic require so it never runs on the server
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const RoosterArenaScene = require("@/lib/scenes/RoosterArenaScene").default;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const scene: any = new RoosterArenaScene();

      scene.playerRooster = selectedRooster;
      scene.opponentRooster = opponent;
      scene.difficulty = difficulty;
      scene.betAmount = betAmount;
      scene.onBattleEnd = (result: BattleResult) => {
        isBattleActiveRef.current = false;
        setBattleResult(result);
        setScreen("result");
      };

      return {
        type: Phaser.AUTO,
        width: 800,
        height: 500,
        backgroundColor: "#0a0e17",
        scale: {
          mode: Phaser.Scale.FIT,
          autoCenter: Phaser.Scale.CENTER_BOTH,
        },
        physics: {
          default: "arcade" as const,
          arcade: { gravity: { x: 0, y: 0 }, debug: false },
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        scene: [scene] as any,
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gameKey]
  );

  // ---------------------------------------------------------------------------
  // Result handling — post-battle XP + coin + rooster update
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (screen !== "result" || !battleResult || !selectedRooster) return;

    const run = async () => {
      // XP
      const xpSource = battleResult.won ? "rooster_battle_win" : "rooster_battle_loss";
      const { xpAdded } = await addXP(xpSource);
      setXpAwarded(xpAdded);

      // Coin claim
      if (battleResult.won && battleResult.coinsEarned > 0) {
        await claimBattleWin(battleResult.coinsEarned);
        refreshBalance();
      }

      // Rooster XP update
      const newXp = selectedRooster.xp + battleResult.xpEarned;
      const levelInfo = calcLevel(newXp);
      const didLevelUp = levelInfo.level > selectedRooster.level;

      setPrevLevel(selectedRooster.level);
      setLeveledUp(false);
      setLevelUpDismissed(false);
      setXpBarKey((k) => k + 1);

      let updatedRooster: Rooster = {
        ...selectedRooster,
        xp: newXp,
        xpToNext: levelInfo.needed,
        level: levelInfo.level,
        wins: battleResult.won ? selectedRooster.wins + 1 : selectedRooster.wins,
        losses: battleResult.won ? selectedRooster.losses : selectedRooster.losses + 1,
      };

      if (didLevelUp) {
        updatedRooster = {
          ...updatedRooster,
          stats: generateStats(levelInfo.level, updatedRooster.style),
          powerRating: calcPowerRating(generateStats(levelInfo.level, updatedRooster.style)),
        };
        await addXP("rooster_level_up");
        setLeveledUp(true);
      }

      roosterStorage.saveRooster(updatedRooster);
      setSelectedRooster(updatedRooster);
      setRoosters(roosterStorage.loadRoosters());

      // Cross-game progression
      recordGameComplete("rooster_arena", battleResult.won ? 100 : 25);
      checkAchievements();
    };

    void run();
    // run only once when screen transitions to "result"
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  // ---------------------------------------------------------------------------
  // Loading state
  // ---------------------------------------------------------------------------

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteNav userLabel={null} />
        <main className="flex-1 flex items-center justify-center">
          <p className="text-slate-400">Loading...</p>
        </main>
        <SiteFooter />
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNav
        userLabel={userLabel}
        coinBalance={wallet?.balance}
        onSignOut={me ? handleSignOut : undefined}
      />

      <main className="flex-1">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 space-y-5">

          {/* ---------------------------------------------------------------- */}
          {/* ROSTER SCREEN                                                    */}
          {/* ---------------------------------------------------------------- */}
          {screen === "roster" && (
            <>
              {/* Header */}
              <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
                <Link
                  href="/"
                  className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block"
                >
                  &larr; Back to Games
                </Link>
                <p className="text-xs uppercase tracking-[0.2em] text-red-400/80 mb-2">RPG &bull; Battle &bull; Trading</p>
                <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">
                  Rooster <span className="text-gradient">Arena</span>
                </h1>
                <p className="mt-2 text-sm text-slate-300 max-w-2xl">
                  Create your rooster, customize its stats, and battle AI opponents.
                  Every move maps to a real trading concept — learn RSI, Bollinger Bands,
                  and more by fighting your way to the top.
                  <span className="text-slate-500"> (u2Coin bets = sanal para)</span>
                </p>
              </section>

              {/* Roster grid */}
              {!showCreator ? (
                <section className="glass-panel rounded-2xl p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-white font-semibold text-lg">Your Roosters</h2>
                    <button
                      type="button"
                      onClick={() => setShowCreator(true)}
                      aria-label="Create a new rooster"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-xs font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors"
                    >
                      + Create New
                    </button>
                  </div>

                  {roosters.length === 0 ? (
                    <div className="text-center py-12">
                      <div className="text-5xl mb-4">🐓</div>
                      <p className="text-white font-semibold mb-1">No roosters yet</p>
                      <p className="text-sm text-slate-400 mb-5">
                        Create your first rooster to start battling!
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowCreator(true)}
                        className="inline-flex justify-center rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-6 py-3 text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors"
                      >
                        Create Rooster
                      </button>
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {roosters.map((r) => (
                        <RoosterCard
                          key={r.id}
                          rooster={r}
                          onClick={() => handleSelectRooster(r)}
                        />
                      ))}
                    </div>
                  )}
                </section>
              ) : (
                <section className="glass-panel rounded-2xl p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-white font-semibold text-lg">Create Rooster</h2>
                    <button
                      type="button"
                      onClick={() => setShowCreator(false)}
                      className="text-xs text-slate-400 hover:text-slate-200 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                  <RoosterCreator
                    onComplete={handleRoosterCreated}
                    onCancel={() => setShowCreator(false)}
                    existingNames={roosters.map((r) => r.name)}
                  />
                </section>
              )}
            </>
          )}

          {/* ---------------------------------------------------------------- */}
          {/* SELECT SCREEN                                                    */}
          {/* ---------------------------------------------------------------- */}
          {screen === "select" && selectedRooster && (
            <>
              <section className="glass-panel rounded-2xl sm:rounded-3xl p-5 sm:p-7 animate-fade-in">
                <button
                  type="button"
                  onClick={() => setScreen("roster")}
                  className="text-xs text-slate-500 hover:text-slate-300 transition-colors mb-3 inline-block"
                >
                  &larr; Back to Roster
                </button>
                <h1 className="font-space text-2xl sm:text-3xl font-bold text-white">
                  Battle <span className="text-gradient">Setup</span>
                </h1>
              </section>

              {/* Selected rooster + stat bars */}
              <section className="glass-panel rounded-2xl p-5 sm:p-6">
                <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-3">
                  Your Fighter
                </h2>
                <div className="grid sm:grid-cols-2 gap-5 items-start">
                  <RoosterCard rooster={selectedRooster} selected />
                  <div>
                    <p className="text-xs text-slate-500 mb-2">Stats</p>
                    <StatBars stats={selectedRooster.stats} />
                    <div className="mt-3 flex gap-4 text-xs text-slate-400">
                      <span>W <span className="text-emerald-300 font-bold">{selectedRooster.wins}</span></span>
                      <span>L <span className="text-rose-300 font-bold">{selectedRooster.losses}</span></span>
                      <span>PWR <span className="text-yellow-300 font-bold">{selectedRooster.powerRating}</span></span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Difficulty */}
              <section className="glass-panel rounded-2xl p-5 sm:p-6">
                <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-3">
                  Difficulty
                </h2>
                <div className="grid sm:grid-cols-3 gap-3">
                  {(["easy", "normal", "hard"] as DifficultyType[]).map((d) => {
                    const cfg = DIFFICULTY_CONFIG[d];
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDifficulty(d)}
                        aria-pressed={difficulty === d}
                        aria-label={`${cfg.label} difficulty — ${cfg.desc}`}
                        className={`p-4 rounded-xl border text-left transition-all ${cfg.color} ${
                          difficulty === d ? `ring-2 ${cfg.ring}` : ""
                        }`}
                      >
                        <p className="font-bold capitalize mb-1">{cfg.label}</p>
                        <p className="text-xs opacity-80 mb-1">{cfg.xpMultLabel}</p>
                        <p className="text-xs opacity-60">{cfg.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Bet */}
              <section className="glass-panel rounded-2xl p-5 sm:p-6">
                <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-1">
                  Bet (u2Coin)
                </h2>
                <p className="text-xs text-slate-500 mb-3">
                  Win doubles your bet. Balance:{" "}
                  <span className="text-yellow-300 font-bold">
                    {(wallet?.balance ?? 0).toLocaleString()}
                  </span>
                </p>
                <div className="flex gap-3 flex-wrap">
                  {BET_OPTIONS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBetAmount(b)}
                      aria-pressed={betAmount === b}
                      aria-label={b === 0 ? "No bet" : `Bet ${b.toLocaleString()} u2Coin`}
                      className={`px-4 py-2 rounded-xl text-sm font-bold border transition-all ${
                        betAmount === b
                          ? "bg-yellow-500/20 border-yellow-400 text-yellow-300 ring-2 ring-yellow-400"
                          : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      {b === 0 ? "No Bet" : `${b.toLocaleString()} 🪙`}
                    </button>
                  ))}
                </div>
              </section>

              {/* Enter Arena */}
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleEnterArena}
                  disabled={!selectedRooster}
                  className="flex-1 inline-flex justify-center rounded-xl bg-gradient-to-r from-red-500 to-orange-600 px-6 py-3 text-sm font-bold text-white hover:from-red-400 hover:to-orange-500 transition-colors disabled:opacity-50"
                >
                  Enter Arena &rarr;
                </button>
                <button
                  type="button"
                  onClick={() => setScreen("roster")}
                  className="inline-flex justify-center rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors"
                >
                  Back
                </button>
              </div>

              {/* Bet confirm dialog */}
              {showBetConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
                  <div className="glass-panel rounded-2xl p-6 max-w-sm w-full">
                    <h3 className="text-white font-bold text-lg mb-2">Confirm Bet</h3>
                    <p className="text-slate-300 text-sm mb-4">
                      You are wagering{" "}
                      <span className="text-yellow-300 font-bold">
                        {betAmount.toLocaleString()} u2Coin
                      </span>{" "}
                      on this battle. If you lose, the bet is forfeited.
                    </p>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={startMatchmaking}
                        className="flex-1 rounded-xl bg-gradient-to-r from-red-500 to-orange-600 px-4 py-2 text-sm font-bold text-white hover:from-red-400 hover:to-orange-500 transition-colors"
                      >
                        Confirm & Fight
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowBetConfirm(false)}
                        className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ---------------------------------------------------------------- */}
          {/* MATCHMAKING SCREEN                                               */}
          {/* ---------------------------------------------------------------- */}
          {screen === "matchmaking" && (
            <section className="glass-panel rounded-2xl p-8 text-center animate-fade-in">
              {!matchmakingDone ? (
                <>
                  <div className="text-4xl mb-4 animate-pulse">🐓</div>
                  <h2 className="text-white font-bold text-xl mb-2">Finding opponent...</h2>
                  <p className="text-slate-400 text-sm">Scanning the arena for a worthy challenger</p>
                  <div className="mt-5 flex justify-center gap-1">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="inline-block w-2 h-2 rounded-full bg-cyan-400 animate-bounce"
                        style={{ animationDelay: `${i * 0.15}s` }}
                      />
                    ))}
                  </div>
                </>
              ) : (
                opponent && selectedRooster && (
                  <>
                    <h2 className="text-white font-bold text-xl mb-6">Match Found!</h2>
                    <div className="grid grid-cols-3 gap-4 items-center mb-6">
                      {/* Player */}
                      <div className="text-center">
                        <div
                          className="w-16 h-16 rounded-2xl mx-auto mb-2 flex items-center justify-center text-2xl border border-cyan-400/40"
                          style={{ backgroundColor: selectedRooster.style.bodyColor + "88" }}
                        >
                          🐓
                        </div>
                        <p className="text-white font-semibold text-sm">{selectedRooster.name}</p>
                        <p className="text-xs text-slate-400">Lv.{selectedRooster.level}</p>
                        <p className="text-xs text-cyan-300 mt-1">PWR {selectedRooster.powerRating}</p>
                      </div>

                      {/* VS */}
                      <div>
                        <p className="text-gradient font-space text-3xl font-black">VS</p>
                      </div>

                      {/* Opponent */}
                      <div className="text-center">
                        <div
                          className="w-16 h-16 rounded-2xl mx-auto mb-2 flex items-center justify-center text-2xl border border-rose-400/40"
                          style={{ backgroundColor: opponent.style.bodyColor + "88" }}
                        >
                          🐓
                        </div>
                        <p className="text-white font-semibold text-sm">{opponent.name}</p>
                        <p className="text-xs text-slate-400">Lv.{opponent.level}</p>
                        <p className="text-xs text-rose-300 mt-1">PWR {opponent.powerRating}</p>
                      </div>
                    </div>

                    {/* Stat comparison */}
                    <div className="text-left glass-card rounded-xl p-4 mb-4">
                      <p className="text-xs text-slate-500 uppercase tracking-widest mb-2">
                        Stat Comparison
                      </p>
                      {(["attack", "defense", "speed"] as const).map((stat) => {
                        const pv = selectedRooster.stats[stat];
                        const ov = opponent.stats[stat];
                        const max = Math.max(pv, ov, 1);
                        return (
                          <div key={stat} className="mb-2">
                            <div className="flex justify-between text-xs text-slate-400 mb-0.5">
                              <span>{pv}</span>
                              <span className="uppercase text-slate-500">{stat}</span>
                              <span>{ov}</span>
                            </div>
                            <div className="flex gap-1 h-1.5">
                              <div
                                className="rounded-full bg-cyan-400 transition-all"
                                style={{ width: `${(pv / max) * 50}%`, marginLeft: `${50 - (pv / max) * 50}%` }}
                              />
                              <div
                                className="rounded-full bg-rose-400 transition-all"
                                style={{ width: `${(ov / max) * 50}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <p className="text-xs text-slate-500 animate-pulse">Starting battle...</p>
                  </>
                )
              )}
            </section>
          )}

          {/* ---------------------------------------------------------------- */}
          {/* BATTLE SCREEN                                                    */}
          {/* ---------------------------------------------------------------- */}
          {screen === "battle" && selectedRooster && opponent && (
            <>
              <section className="glass-panel rounded-2xl sm:rounded-3xl p-4 flex items-center justify-between animate-fade-in">
                <div className="text-sm text-slate-300">
                  <span className="text-white font-bold">{selectedRooster.name}</span>
                  <span className="text-slate-500 mx-2">vs</span>
                  <span className="text-rose-300 font-bold">{opponent.name}</span>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-400">
                  <span className={`capitalize px-2 py-0.5 rounded-full text-xs font-semibold ${DIFFICULTY_CONFIG[difficulty].color}`}>
                    {difficulty}
                  </span>
                  {betAmount > 0 && (
                    <span className="text-yellow-300 font-bold">
                      {betAmount.toLocaleString()} 🪙
                    </span>
                  )}
                </div>
              </section>

              <div
                className="rounded-2xl overflow-hidden border border-white/10 flex justify-center bg-[#070b12] relative w-full"
                style={{ minHeight: 500 }}
              >
                <FPSMonitor />
                <PhaserGame key={gameKey} configFactory={configFactory} />
              </div>

              <p className="text-xs text-slate-500 text-center" aria-live="polite">
                Use the on-screen buttons to choose your moves each turn
              </p>
            </>
          )}

          {/* ---------------------------------------------------------------- */}
          {/* RESULT SCREEN                                                    */}
          {/* ---------------------------------------------------------------- */}
          {screen === "result" && battleResult && selectedRooster && (
            <section
              className="glass-panel rounded-2xl p-6 sm:p-8 animate-fade-in"
              aria-label="Battle result"
            >
              {/* Level-up overlay */}
              {leveledUp && !levelUpDismissed && (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Level up!"
                  onClick={() => setLevelUpDismissed(true)}
                >
                  <div className="glass-panel rounded-2xl p-8 max-w-sm w-full text-center animate-level-up-overlay animate-level-up-glow">
                    <div className="text-5xl mb-3">🏅</div>
                    <h2 className="font-space text-3xl font-black text-yellow-300 mb-1">LEVEL UP!</h2>
                    <p className="text-slate-300 text-sm mb-4">
                      {selectedRooster.name} reached{" "}
                      <span className="text-yellow-300 font-bold">Level {selectedRooster.level}</span>
                    </p>
                    <div className="grid grid-cols-3 gap-2 text-xs mb-5">
                      <div className="glass-card rounded-xl p-2 text-center">
                        <p className="text-slate-500">Was Lv.{prevLevel}</p>
                        <p className="text-emerald-300 font-bold mt-0.5">ATK +{selectedRooster.stats.attack}</p>
                      </div>
                      <div className="glass-card rounded-xl p-2 text-center">
                        <p className="text-slate-500">Now Lv.{selectedRooster.level}</p>
                        <p className="text-blue-300 font-bold mt-0.5">DEF +{selectedRooster.stats.defense}</p>
                      </div>
                      <div className="glass-card rounded-xl p-2 text-center">
                        <p className="text-slate-500">PWR</p>
                        <p className="text-cyan-300 font-bold mt-0.5">{selectedRooster.powerRating}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLevelUpDismissed(true)}
                      className="inline-flex justify-center rounded-xl bg-gradient-to-r from-yellow-500 to-amber-600 px-6 py-2.5 text-sm font-bold text-slate-950 hover:from-yellow-400 hover:to-amber-500 transition-colors"
                    >
                      Awesome!
                    </button>
                    <p className="text-xs text-slate-600 mt-2">Auto-closes or tap anywhere</p>
                  </div>
                </div>
              )}

              {/* aria-live region for screen readers */}
              <div aria-live="polite" className="sr-only">
                {battleResult.won ? "Victory! You won the battle." : "Defeat. Better luck next time."}
                {leveledUp ? ` ${selectedRooster.name} leveled up to level ${selectedRooster.level}!` : ""}
              </div>

              {/* Victory / Defeat */}
              <div className="text-center mb-6">
                <div
                  className={`text-5xl mb-3 ${battleResult.won ? "animate-victory-bounce" : "animate-defeat-fall"}`}
                  aria-hidden="true"
                >
                  {battleResult.won ? "🏆" : "💀"}
                </div>
                <h2
                  className={`font-space text-3xl font-black mb-1 ${
                    battleResult.won ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  {battleResult.won ? "Victory!" : "Defeat"}
                </h2>
                <p className="text-slate-400 text-sm">
                  {battleResult.won
                    ? `${selectedRooster.name} dominated the arena!`
                    : `${selectedRooster.name} fought bravely.`}
                </p>
              </div>

              {/* Rewards */}
              <div className="grid sm:grid-cols-2 gap-3 mb-6">
                <div className="glass-card rounded-xl p-4 text-center">
                  <p className="text-xs text-slate-500 uppercase tracking-widest mb-1">XP Earned</p>
                  <p className="text-2xl font-bold text-cyan-300">+{battleResult.xpEarned}</p>
                  {xpAwarded > 0 && (
                    <p className="text-xs text-emerald-400 mt-0.5">+{xpAwarded} global XP</p>
                  )}
                </div>
                <div className="glass-card rounded-xl p-4 text-center">
                  <p className="text-xs text-slate-500 uppercase tracking-widest mb-1">u2Coin</p>
                  <p className={`text-2xl font-bold ${battleResult.coinsEarned > 0 ? "text-yellow-300" : "text-slate-500"}`}>
                    {battleResult.coinsEarned > 0 ? `+${battleResult.coinsEarned.toLocaleString()}` : "—"}
                  </p>
                  {betAmount > 0 && !battleResult.won && (
                    <p className="text-xs text-rose-400 mt-0.5">−{betAmount.toLocaleString()} bet lost</p>
                  )}
                </div>
              </div>

              {/* Battle stats */}
              <div className="glass-card rounded-xl p-4 mb-4" aria-label="Battle statistics">
                <p className="text-xs text-slate-500 uppercase tracking-widest mb-3">Battle Stats</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                  <div>
                    <p className="text-slate-500 text-xs">Turns</p>
                    <p className="text-white font-bold">{battleResult.turnsPlayed}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">Damage Dealt</p>
                    <p className="text-emerald-300 font-bold">{battleResult.stats.damageDealt}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">Damage Taken</p>
                    <p className="text-rose-300 font-bold">{battleResult.stats.damageTaken}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">Critical Hits</p>
                    <p className="text-white font-bold">{battleResult.stats.criticalHits}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">Biggest Hit</p>
                    <p className="text-white font-bold">{battleResult.stats.biggestHit}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">Max Combo</p>
                    <p className="text-white font-bold">{battleResult.stats.comboMax}x</p>
                  </div>
                </div>
              </div>

              {/* Damage dealt vs taken comparison bars */}
              {(battleResult.stats.damageDealt > 0 || battleResult.stats.damageTaken > 0) && (
                <div className="glass-card rounded-xl p-4 mb-6" aria-label="Damage comparison">
                  <p className="text-xs text-slate-500 uppercase tracking-widest mb-3">Damage Comparison</p>
                  {(() => {
                    const maxDmg = Math.max(battleResult.stats.damageDealt, battleResult.stats.damageTaken, 1);
                    return (
                      <div className="space-y-2">
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-400">Dealt</span>
                            <span className="text-emerald-300 font-semibold">{battleResult.stats.damageDealt}</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-700/50 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-emerald-500 animate-stat-fill"
                              style={{ width: `${(battleResult.stats.damageDealt / maxDmg) * 100}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-400">Taken</span>
                            <span className="text-rose-300 font-semibold">{battleResult.stats.damageTaken}</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-700/50 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-rose-500 animate-stat-fill"
                              style={{ width: `${(battleResult.stats.damageTaken / maxDmg) * 100}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Rooster updated info */}
              <div className="glass-card rounded-xl p-4 mb-6" aria-label="Rooster progress">
                <p className="text-xs text-slate-500 uppercase tracking-widest mb-2">Rooster Progress</p>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-white font-semibold">{selectedRooster.name}</span>
                  <span className={`font-bold ${leveledUp ? "text-yellow-300 animate-level-up-glow" : "text-cyan-300"}`}>
                    Lv.{selectedRooster.level}
                    {leveledUp && " ↑"}
                  </span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-slate-700/50 overflow-hidden">
                  <div
                    key={xpBarKey}
                    className="h-full rounded-full bg-cyan-400 animate-xp-fill"
                    style={{ width: `${Math.min(100, (selectedRooster.xp / selectedRooster.xpToNext) * 100)}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedRooster.xp} / {selectedRooster.xpToNext} XP &nbsp;&bull;&nbsp;
                  W<span className="text-emerald-300 font-bold ml-1">{selectedRooster.wins}</span>&nbsp;
                  L<span className="text-rose-300 font-bold ml-1">{selectedRooster.losses}</span>
                </p>
              </div>

              {/* Share */}
              <div className="mb-5">
                <ShareButtons
                  game="Rooster Arena"
                  score={battleResult.stats.damageDealt}
                  path="/rooster-arena"
                  winRate={battleResult.won ? 100 : 0}
                />
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setBattleResult(null);
                    setScreen("select");
                  }}
                  className="inline-flex justify-center rounded-xl bg-gradient-to-r from-red-500 to-orange-600 px-6 py-3 text-sm font-bold text-white hover:from-red-400 hover:to-orange-500 transition-colors"
                >
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBattleResult(null);
                    setSelectedRooster(null);
                    setScreen("roster");
                  }}
                  className="inline-flex justify-center rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors"
                >
                  Back to Roster
                </button>
                <Link
                  href="/"
                  className="inline-flex justify-center rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors"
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
