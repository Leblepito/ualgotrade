"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { addXP, getXP, XP_TABLE } from "@/lib/game-engine";

// ==========================================
// OYUN HARITASI VE SABITLER
// 0: Pip (Nokta), 1: Duvar, 2: Bos, 3: Order Block (Guc), 8: Hayalet Kapisi, 9: FVG (Tunel)
// ==========================================
const MAP_LAYOUT: number[][] = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1],
  [1,3,1,1,0,1,1,1,0,1,0,1,1,1,0,1,1,3,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,1,1,0,1,0,1,1,1,1,1,0,1,0,1,1,0,1],
  [1,0,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0,0,1],
  [1,1,1,1,0,1,1,1,2,1,2,1,1,1,0,1,1,1,1],
  [2,2,2,1,0,1,2,2,2,2,2,2,2,1,0,1,2,2,2],
  [1,1,1,1,0,1,2,1,1,8,1,1,2,1,0,1,1,1,1],
  [9,2,2,2,0,2,2,1,2,2,2,1,2,2,0,2,2,2,9],
  [1,1,1,1,0,1,2,1,1,1,1,1,2,1,0,1,1,1,1],
  [2,2,2,1,0,1,2,2,2,2,2,2,2,1,0,1,2,2,2],
  [1,1,1,1,0,1,2,1,1,1,1,1,2,1,0,1,1,1,1],
  [1,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1],
  [1,3,1,1,0,1,1,1,0,1,0,1,1,1,0,1,1,3,1],
  [1,0,0,1,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1],
  [1,1,0,1,0,1,0,1,1,1,1,1,0,1,0,1,0,1,1],
  [1,0,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0,0,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
];

const CELL_SIZE = 20;
const ROWS = MAP_LAYOUT.length;
const COLS = MAP_LAYOUT[0].length;
const SPEED = 2;

type Direction = { x: number; y: number; angle: number };

const DIRS: Record<string, Direction> = {
  UP:    { x: 0, y: -1, angle: Math.PI * 1.5 },
  DOWN:  { x: 0, y: 1, angle: Math.PI * 0.5 },
  LEFT:  { x: -1, y: 0, angle: Math.PI },
  RIGHT: { x: 1, y: 0, angle: 0 },
  NONE:  { x: 0, y: 0, angle: 0 },
};

type Player = {
  x: number; y: number;
  dir: Direction; nextDir: Direction;
  mouthOpen: number; mouthDir: number;
};

type Ghost = {
  x: number; y: number;
  dir: Direction; color: string; name: string;
};

type GameEngine = {
  map: number[][];
  dotsTotal: number;
  dotsEaten: number;
  player: Player;
  ghosts: Ghost[];
  frightMode: number;
  frameCounter: number;
};

type GameState = "menu" | "playing" | "won" | "lost";

export default function MarketPacManPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [gameState, setGameState] = useState<GameState>("menu");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [message, setMessage] = useState("");
  const [sessionXp, setSessionXp] = useState(0);
  const [_totalXp, setTotalXp] = useState(0);
  const [highScore, setHighScore] = useState(0);

  useEffect(() => {
    setTotalXp(getXP());
    if (typeof window !== "undefined") {
      setHighScore(parseInt(localStorage.getItem("u2algo_pacman_highscore") || "0", 10));
    }
  }, []);

  // Save high score when game ends
  useEffect(() => {
    if ((gameState === "won" || gameState === "lost") && score > highScore) {
      setHighScore(score);
      if (typeof window !== "undefined") {
        localStorage.setItem("u2algo_pacman_highscore", String(score));
      }
    }
    if (gameState === "won" || gameState === "lost") {
      setTotalXp(getXP());
    }
  }, [gameState, score, highScore]);

  const engine = useRef<GameEngine>({
    map: [],
    dotsTotal: 0,
    dotsEaten: 0,
    player: { x: 9 * CELL_SIZE, y: 13 * CELL_SIZE, dir: DIRS.NONE, nextDir: DIRS.NONE, mouthOpen: 0, mouthDir: 1 },
    ghosts: [],
    frightMode: 0,
    frameCounter: 0,
  });

   
  const initGame = useCallback((fullReset = false) => {
    const st = engine.current;

    if (fullReset) {
      st.map = MAP_LAYOUT.map((row) => [...row]);
      st.dotsTotal = 0;
      st.dotsEaten = 0;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (st.map[r][c] === 0 || st.map[r][c] === 3) st.dotsTotal++;
        }
      }
      setScore(0);
      setLives(3);
      setSessionXp(0);
    }

    st.player = {
      x: 9 * CELL_SIZE, y: 13 * CELL_SIZE,
      dir: DIRS.NONE, nextDir: DIRS.NONE,
      mouthOpen: 0, mouthDir: 1,
    };

    st.ghosts = [
      { x: 9 * CELL_SIZE, y: 7 * CELL_SIZE, dir: DIRS.LEFT, color: "#ef4444", name: "Balina-1" },
      { x: 8 * CELL_SIZE, y: 9 * CELL_SIZE, dir: DIRS.UP, color: "#ec4899", name: "Balina-2" },
      { x: 10 * CELL_SIZE, y: 9 * CELL_SIZE, dir: DIRS.UP, color: "#0ea5e9", name: "Balina-3" },
    ];

    st.frightMode = 0;
    setMessage("READY!");
    setGameState("playing");
    setTimeout(() => setMessage(""), 2000);
  }, []);

  // GAME LOOP
  useEffect(() => {
    if (gameState !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let animationFrameId: number;
    const st = engine.current;

    const isAligned = (pos: number) => pos % CELL_SIZE === 0;
    const getGridPos = (v: number) => Math.floor(v / CELL_SIZE);

    const isValidMove = (gridX: number, gridY: number, dir: Direction) => {
      const targetX = gridX + dir.x;
      const targetY = gridY + dir.y;
      if (targetX < 0 || targetX >= COLS) return true;
      if (targetY < 0 || targetY >= ROWS) return false;
      const cell = st.map[targetY][targetX];
      return cell !== 1 && cell !== 8;
    };

    const movePlayer = () => {
      const p = st.player;
      const gX = getGridPos(p.x);
      const gY = getGridPos(p.y);

      if (p.x < -CELL_SIZE / 2) p.x = COLS * CELL_SIZE;
      if (p.x > COLS * CELL_SIZE) p.x = 0;

      if (isAligned(p.x) && isAligned(p.y)) {
        if (p.nextDir !== DIRS.NONE && isValidMove(gX, gY, p.nextDir)) {
          p.dir = p.nextDir;
        }
        if (!isValidMove(gX, gY, p.dir)) {
          p.dir = DIRS.NONE;
        }
      }
      p.x += p.dir.x * SPEED;
      p.y += p.dir.y * SPEED;

      if (p.dir !== DIRS.NONE) {
        p.mouthOpen += 0.15 * p.mouthDir;
        if (p.mouthOpen >= 0.7 || p.mouthOpen <= 0) p.mouthDir *= -1;
      }
    };

    const handleCollisions = () => {
      const p = st.player;
      if (!isAligned(p.x) || !isAligned(p.y)) return;
      const gX = getGridPos(p.x);
      const gY = getGridPos(p.y);
      if (gX >= 0 && gX < COLS && gY >= 0 && gY < ROWS) {
        const cell = st.map[gY][gX];
        if (cell === 0) {
          st.map[gY][gX] = 2;
          st.dotsEaten++;
          setScore((s) => s + 10);
          // XP for pip collection (every 10 pips = 1 XP)
          if (st.dotsEaten % 10 === 0) {
            addXP(XP_TABLE.pacman_dot);
            setSessionXp((x) => x + XP_TABLE.pacman_dot);
          }
        }
        if (cell === 3) {
          st.map[gY][gX] = 2;
          st.dotsEaten++;
          setScore((s) => s + 50);
          addXP(XP_TABLE.pacman_order_block);
          setSessionXp((x) => x + XP_TABLE.pacman_order_block);
          st.frightMode = 600;
          setMessage("BULL MARKET! HUNT THE WHALES!");
          setTimeout(() => setMessage(""), 2000);
        }
        if (st.dotsEaten === st.dotsTotal) {
          addXP(XP_TABLE.pacman_level_clear);
          setSessionXp((x) => x + XP_TABLE.pacman_level_clear);
          setGameState("won");
        }
      }
    };

    const moveGhosts = () => {
      st.ghosts.forEach((ghost) => {
        const gX = getGridPos(ghost.x);
        const gY = getGridPos(ghost.y);

        if (ghost.x < 0) ghost.x = COLS * CELL_SIZE;
        if (ghost.x > COLS * CELL_SIZE) ghost.x = 0;

        if (isAligned(ghost.x) && isAligned(ghost.y)) {
          const possibleDirs = [DIRS.UP, DIRS.DOWN, DIRS.LEFT, DIRS.RIGHT].filter((d) => {
            if (d.x === -ghost.dir.x && d.y === -ghost.dir.y) return false;
            return isValidMove(gX, gY, d);
          });

          if (possibleDirs.length === 0) {
            ghost.dir = { x: -ghost.dir.x, y: -ghost.dir.y, angle: ghost.dir.angle + Math.PI };
          } else {
            if (Math.random() > 0.5) {
              ghost.dir = possibleDirs[Math.floor(Math.random() * possibleDirs.length)];
            } else {
              let bestDir = possibleDirs[0];
              let minDistance = Infinity;
              possibleDirs.forEach((d) => {
                const targetX = gX + d.x;
                const targetY = gY + d.y;
                const sign = st.frightMode > 0 ? -1 : 1;
                const dist =
                  Math.pow(targetX - getGridPos(st.player.x), 2) * sign +
                  Math.pow(targetY - getGridPos(st.player.y), 2) * sign;
                if (dist < minDistance) {
                  minDistance = dist;
                  bestDir = d;
                }
              });
              ghost.dir = bestDir;
            }
          }
        }

        const ghostSpeed = st.frightMode > 0 ? SPEED / 2 : SPEED;
        ghost.x += ghost.dir.x * ghostSpeed;
        ghost.y += ghost.dir.y * ghostSpeed;

        const dist = Math.abs(ghost.x - st.player.x) + Math.abs(ghost.y - st.player.y);
        if (dist < CELL_SIZE - 5) {
          if (st.frightMode > 0) {
            setScore((s) => s + 200);
            addXP(XP_TABLE.pacman_whale_eaten);
            setSessionXp((x) => x + XP_TABLE.pacman_whale_eaten);
            ghost.x = 9 * CELL_SIZE;
            ghost.y = 9 * CELL_SIZE;
            setMessage("LIQUIDITY TAKEN! +200");
            setTimeout(() => setMessage(""), 1500);
          } else {
            setLives((l) => {
              if (l <= 1) {
                setGameState("lost");
                return 0;
              }
              initGame(false);
              return l - 1;
            });
          }
        }
      });
    };

    const draw = () => {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const x = c * CELL_SIZE;
          const y = r * CELL_SIZE;
          const val = st.map[r][c];

          if (val === 1) {
            ctx.fillStyle = "#1e3a8a";
            ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);
            ctx.strokeStyle = "#3b82f6";
            ctx.lineWidth = 2;
            ctx.strokeRect(x, y, CELL_SIZE, CELL_SIZE);
          } else if (val === 0) {
            ctx.fillStyle = "#10b981";
            ctx.beginPath();
            ctx.arc(x + CELL_SIZE / 2, y + CELL_SIZE / 2, 3, 0, Math.PI * 2);
            ctx.fill();
          } else if (val === 3) {
            const pulse = st.frameCounter % 30 < 15 ? 1 : 0.5;
            ctx.globalAlpha = pulse;
            ctx.font = `${CELL_SIZE - 2}px Arial`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("\u{1F9B6}", x + CELL_SIZE / 2, y + CELL_SIZE / 2 + 2);
            ctx.globalAlpha = 1;
          } else if (val === 9) {
            ctx.fillStyle = "rgba(139, 92, 246, 0.2)";
            ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);
          }
        }
      }

      // Player (Pac-Man shape)
      ctx.save();
      ctx.translate(st.player.x + CELL_SIZE / 2, st.player.y + CELL_SIZE / 2);
      ctx.rotate(st.player.dir.angle || 0);
      ctx.fillStyle = "#eab308";
      ctx.beginPath();
      ctx.arc(0, 0, CELL_SIZE / 2 - 2, st.player.mouthOpen, Math.PI * 2 - st.player.mouthOpen);
      ctx.lineTo(0, 0);
      ctx.fill();
      ctx.restore();

      // Ghosts (Whales)
      st.ghosts.forEach((ghost) => {
        ctx.font = `${CELL_SIZE}px Arial`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        let icon = "\u{1F40B}"; // whale
        if (st.frightMode > 0) {
          icon = st.frightMode < 120 && st.frameCounter % 20 < 10 ? "\u{1F976}" : "\u{1F43B}"; // cold face / bear
        }
        ctx.fillText(icon, ghost.x + CELL_SIZE / 2, ghost.y + CELL_SIZE / 2 + 2);
      });

      st.frameCounter++;
      if (st.frightMode > 0) st.frightMode--;
    };

    const loop = () => {
      movePlayer();
      handleCollisions();
      moveGhosts();
      draw();
      animationFrameId = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(animationFrameId);
  }, [gameState, initGame]);

  // KEYBOARD CONTROLS
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== "playing") return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.code) > -1) {
        e.preventDefault();
      }
      const k = e.key;
      const p = engine.current.player;
      if (k === "ArrowUp" || k === "w") p.nextDir = DIRS.UP;
      if (k === "ArrowDown" || k === "s") p.nextDir = DIRS.DOWN;
      if (k === "ArrowLeft" || k === "a") p.nextDir = DIRS.LEFT;
      if (k === "ArrowRight" || k === "d") p.nextDir = DIRS.RIGHT;
    };
    window.addEventListener("keydown", handleKeyDown, { passive: false });
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [gameState]);

  const setDir = (dirStr: string) => {
    if (gameState !== "playing") return;
    engine.current.player.nextDir = DIRS[dirStr];
  };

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

        <div className="max-w-4xl w-full flex flex-col md:flex-row gap-6 items-center md:items-start justify-center">
          {/* LEFT PANEL: Info & Score */}
          <div className="w-full md:w-64 flex flex-col gap-4">
            <div className="bg-[#0d1117] border border-slate-800 p-6 rounded-3xl shadow-2xl backdrop-blur-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-cyan-500 to-emerald-500" />
              <div className="flex items-center gap-2 mb-1">
                <span className="text-2xl">🟡</span>
                <h1 className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-300">
                  Market Pac-Man
                </h1>
              </div>
              <p className="text-xs text-slate-500 font-bold tracking-widest uppercase mb-5">Liquidity Hunt</p>

              {/* Score block */}
              <div className="bg-slate-950 rounded-2xl p-4 mb-4 border border-slate-800/50 space-y-3">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-[10px] text-slate-600 uppercase font-bold mb-0.5">Score</p>
                    <p className="text-3xl font-black text-[#00ff88] tabular-nums">{score}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-slate-600 uppercase font-bold mb-0.5">Session XP</p>
                    <p className="text-xl font-black text-amber-400 tabular-nums">+{sessionXp}</p>
                  </div>
                </div>
                {highScore > 0 && (
                  <div className="flex items-center gap-1.5 pt-2 border-t border-slate-800/50">
                    <span className="text-xs">🏆</span>
                    <span className="text-xs text-slate-500">Best:</span>
                    <span className="text-xs text-cyan-400 font-bold tabular-nums">{highScore}</span>
                  </div>
                )}
              </div>

              {/* Lives with animation */}
              <div className="mb-2">
                <p className="text-[10px] text-slate-600 uppercase font-bold mb-2">Lives</p>
                <div className="flex gap-2">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className={`transition-all duration-300 ${i < lives ? "opacity-100 scale-100" : "opacity-15 scale-75 grayscale"}`}>
                      <span className="text-2xl">{"\u{1F49B}"}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Dots progress */}
              {/* eslint-disable react-hooks/refs */}
              {gameState === "playing" && (
                <div className="mt-3 pt-3 border-t border-slate-800/50">
                  <div className="flex justify-between text-[10px] text-slate-600 mb-1">
                    <span>Pips collected</span>
                    <span className="text-emerald-400 font-bold tabular-nums">
                      {engine.current.dotsEaten}/{engine.current.dotsTotal}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 transition-all"
                      style={{ width: `${engine.current.dotsTotal > 0 ? (engine.current.dotsEaten / engine.current.dotsTotal) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              )}
              {/* eslint-enable react-hooks/refs */}
            </div>

            {/* Glossary Panel */}
            <div className="hidden md:block bg-[#0d1117] border border-slate-800 p-5 rounded-3xl shadow-xl">
              <h3 className="font-bold text-slate-300 mb-4 border-b border-slate-800 pb-2 text-sm">Game Glossary</h3>
              <ul className="space-y-3">
                <li className="flex items-start gap-3">
                  <span className="text-xl shrink-0">{"\u{1F40B}"}</span>
                  <div className="text-xs text-slate-400"><span className="font-bold text-rose-400">Whale:</span> Market makers hunting your pips.</div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-xl shrink-0">{"\u{1F9B6}"}</span>
                  <div className="text-xs text-slate-400"><span className="font-bold text-indigo-400">Order Block:</span> Triggers Bull Market mode.</div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-xl shrink-0">{"\u{1F43B}"}</span>
                  <div className="text-xs text-slate-400"><span className="font-bold text-amber-400">Bear Mode:</span> Whales flee after OB pickup.</div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="w-4 h-4 mt-0.5 bg-violet-900/60 border border-violet-500 rounded shrink-0" />
                  <div className="text-xs text-slate-400"><span className="font-bold text-violet-400">FVG:</span> Teleporter across the board.</div>
                </li>
              </ul>
            </div>
          </div>

          {/* CENTER: Game Canvas */}
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-cyan-600 rounded-[28px] blur opacity-20" />
            <div className="relative bg-slate-950 p-3 rounded-[24px] border border-slate-800 shadow-2xl">
              {/* Dynamic notification */}
              {message && gameState === "playing" && (
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-20 bg-[#0d1117]/90 backdrop-blur-md px-6 py-3 rounded-full border border-indigo-500/50 shadow-[0_0_30px_rgba(99,102,241,0.5)] animate-pulse">
                  <p className="text-indigo-300 font-bold tracking-widest uppercase text-sm">{message}</p>
                </div>
              )}

              <canvas
                ref={canvasRef}
                width={COLS * CELL_SIZE}
                height={ROWS * CELL_SIZE}
                className="bg-slate-950 rounded-xl block touch-none"
              />

              {/* MENU / GAME OVER OVERLAYS */}
              {gameState !== "playing" && (
                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm rounded-[24px] flex flex-col items-center justify-center z-30 p-6 text-center">
                  {gameState === "menu" && (
                    <>
                      <div className="text-7xl mb-4 animate-bounce">{"\u{1F911}"}</div>
                      <h2 className="text-3xl font-black text-white mb-2">Market Pac-Man</h2>
                      <p className="text-slate-400 mb-8 max-w-xs">
                        Collect Pips, grab Order Blocks, and hunt the Whales!
                      </p>
                      <button
                        onClick={() => initGame(true)}
                        className="bg-emerald-500 hover:bg-[#00ff88] text-slate-950 font-black text-xl px-10 py-4 rounded-full transition transform hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(16,185,129,0.3)]"
                      >
                        START GAME
                      </button>
                    </>
                  )}
                  {gameState === "won" && (
                    <>
                      <div className="text-7xl mb-4">{"\u{1F4C8}"}</div>
                      <h2 className="text-3xl font-black text-[#00ff88] mb-2">Target Hit!</h2>
                      <p className="text-slate-300 mb-2">All liquidity collected successfully.</p>
                      <p className="text-xl text-white font-bold mb-2">Score: {score}</p>
                      {sessionXp > 0 && <p className="text-[#ffaa00] font-bold mb-2">{"\u26A1"} +{sessionXp} XP earned</p>}
                      {score > highScore && <p className="text-[#00f0ff] font-bold mb-4">{"\u{1F3C6}"} New High Score!</p>}
                      <button
                        onClick={() => initGame(true)}
                        className="bg-indigo-500 hover:bg-indigo-400 text-white font-black text-xl px-8 py-4 rounded-full transition transform active:scale-95"
                      >
                        NEXT LEVEL
                      </button>
                    </>
                  )}
                  {gameState === "lost" && (
                    <>
                      <div className="text-7xl mb-4">{"\u{1F4C9}"}</div>
                      <h2 className="text-3xl font-black text-[#ff3366] mb-2">Stop Loss Hit!</h2>
                      <p className="text-slate-300 mb-2">The whales got you. Balance wiped.</p>
                      <p className="text-xl text-white font-bold mb-2">Final Score: {score}</p>
                      {sessionXp > 0 && <p className="text-[#ffaa00] font-bold mb-2">{"\u26A1"} +{sessionXp} XP earned</p>}
                      {score > highScore && <p className="text-[#00f0ff] font-bold mb-4">{"\u{1F3C6}"} New High Score!</p>}
                      <button
                        onClick={() => initGame(true)}
                        className="bg-rose-600 hover:bg-rose-500 text-white font-black text-xl px-8 py-4 rounded-full transition transform active:scale-95"
                      >
                        TRY AGAIN
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* MOBILE D-PAD */}
        <div className="md:hidden mt-8 grid grid-cols-3 gap-3">
          <div />
          <button onClick={() => setDir("UP")} className="w-16 h-16 bg-[#161b22] rounded-full flex items-center justify-center text-white text-3xl shadow-lg active:bg-indigo-600 active:scale-90 transition-all border border-slate-700">
            {"\u2B06\uFE0F"}
          </button>
          <div />
          <button onClick={() => setDir("LEFT")} className="w-16 h-16 bg-[#161b22] rounded-full flex items-center justify-center text-white text-3xl shadow-lg active:bg-indigo-600 active:scale-90 transition-all border border-slate-700">
            {"\u2B05\uFE0F"}
          </button>
          <button onClick={() => setDir("DOWN")} className="w-16 h-16 bg-[#161b22] rounded-full flex items-center justify-center text-white text-3xl shadow-lg active:bg-indigo-600 active:scale-90 transition-all border border-slate-700">
            {"\u2B07\uFE0F"}
          </button>
          <button onClick={() => setDir("RIGHT")} className="w-16 h-16 bg-[#161b22] rounded-full flex items-center justify-center text-white text-3xl shadow-lg active:bg-indigo-600 active:scale-90 transition-all border border-slate-700">
            {"\u27A1\uFE0F"}
          </button>
        </div>
      </div>
    </div>
  );
}
