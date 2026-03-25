"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { addXP, getXP, getLevelInfo, XP_TABLE } from "@/lib/game-engine";

// ==========================================
// LORE & METAPHOR DICTIONARY
// ==========================================
const GAME_LORE = {
  character: {
    name: "Lumi",
    title: "Energy Surfer",
    icon: "\u{1F9D9}\u200D\u2642\uFE0F",
    desc: "Lumi is a young guardian who can read the flow of the market river. He surfs on price waves.",
  },
  indicator: {
    name: "Bollinger Bands",
    metaphor: "Magic River Walls",
    desc: "Magical shields on the right and left of the river. They show how wavy (volatile) the river is.",
  },
  mechanic: {
    name: "Bollinger Squeeze",
    metaphor: "Calm Before the Storm",
    desc: "When the magic walls get very close together (narrowing), the river's energy compresses. This signals a coming storm (sharp price movement)!",
  },
};

type BollingerBand = {
  upper: number;
  lower: number;
  sma: number;
  bandwidth: number;
};

type JournalEntry = {
  title: string;
  text: string;
  type: "success" | "error";
};

type EngineState = {
  prices: number[];
  bands: BollingerBand[];
  tick: number;
  isSqueezing: boolean;
  breakoutDirection: number | null;
  animationId: number | null;
  clue: "up" | "down" | null;
};

type GameState = "lore" | "playing" | "squeeze_event" | "result";

const calculateBollingerBands = (prices: number[], period = 20, multiplier = 2): BollingerBand | null => {
  if (prices.length < period) return null;
  const slice = prices.slice(prices.length - period);
  const sma = slice.reduce((a, b) => a + b, 0) / period;
  const variance = slice.reduce((a, b) => a + Math.pow(b - sma, 2), 0) / period;
  const stdDev = Math.sqrt(variance);
  return {
    upper: sma + stdDev * multiplier,
    lower: sma - stdDev * multiplier,
    sma,
    bandwidth: stdDev * multiplier * 2,
  };
};

export default function BollingerStormPage() {
  const [gameState, setGameState] = useState<GameState>("lore");
  const [score, setScore] = useState(0);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [sessionXp, setSessionXp] = useState(0);
  const [totalXp, setTotalXp] = useState(0);
  const [rounds, setRounds] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setTotalXp(getXP()); }, []);

  const engineRef = useRef<EngineState>({
    prices: [],
    bands: [],
    tick: 0,
    isSqueezing: false,
    breakoutDirection: null,
    animationId: null,
    clue: null,
  });

  const startGame = () => {
    engineRef.current = {
      prices: [100],
      bands: [],
      tick: 0,
      isSqueezing: false,
      breakoutDirection: null,
      animationId: null,
      clue: Math.random() > 0.5 ? "up" : "down",
    };
    setGameState("playing");
  };

  // GAME LOOP
  useEffect(() => {
    if (gameState !== "playing" && gameState !== "result") return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const state = engineRef.current;

    const resize = () => {
      const parent = canvas.parentElement;
      if (parent) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
      }
    };
    window.addEventListener("resize", resize);
    resize();

    const loop = () => {
      // 1. Price Generation (Random Walk)
      if (gameState === "playing") {
        const lastPrice = state.prices[state.prices.length - 1];
        let volatility = 2;

        // Squeeze mechanic
        if (state.tick > 100 && state.tick < 150) {
          volatility = 0.5;
        }
        const change = (Math.random() - 0.5) * volatility;
        const newPrice = lastPrice + change;
        state.prices.push(newPrice);
        state.tick++;

        if (state.prices.length > 100) state.prices.shift();

        const band = calculateBollingerBands(state.prices, 20, 2);
        if (band) {
          state.bands.push(band);
          if (state.bands.length > 100) state.bands.shift();

          if (band.bandwidth < 1.5 && state.tick > 130 && !state.isSqueezing) {
            state.isSqueezing = true;
            if (state.animationId) cancelAnimationFrame(state.animationId);
            setGameState("squeeze_event");
            return;
          }
        }
      }

      // 2. Render
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Grid
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1;
      for (let i = 0; i < canvas.width; i += 50) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, canvas.height);
        ctx.stroke();
      }
      for (let i = 0; i < canvas.height; i += 50) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(canvas.width, i);
        ctx.stroke();
      }

      // Scaling
      const minPrice = Math.min(...state.prices) - 10;
      const maxPrice = Math.max(...state.prices) + 10;
      const range = maxPrice - minPrice;
      const getY = (price: number) => canvas.height - ((price - minPrice) / range) * canvas.height;
      const getX = (index: number) => (index / 100) * canvas.width;

      // Bollinger Bands (Magic Shields)
      if (state.bands.length > 0) {
        // Channel fill
        ctx.beginPath();
        state.bands.forEach((b, i) => {
          const x = getX(i + (100 - state.bands.length));
          if (i === 0) ctx.moveTo(x, getY(b.upper));
          else ctx.lineTo(x, getY(b.upper));
        });
        for (let i = state.bands.length - 1; i >= 0; i--) {
          const x = getX(i + (100 - state.bands.length));
          ctx.lineTo(x, getY(state.bands[i].lower));
        }
        ctx.fillStyle = "rgba(56, 189, 248, 0.1)";
        ctx.fill();

        // Upper band
        ctx.beginPath();
        state.bands.forEach((b, i) => {
          const x = getX(i + (100 - state.bands.length));
          ctx.lineTo(x, getY(b.upper));
        });
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.stroke();

        // Lower band
        ctx.beginPath();
        state.bands.forEach((b, i) => {
          const x = getX(i + (100 - state.bands.length));
          ctx.lineTo(x, getY(b.lower));
        });
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Price line (Energy Flow)
      ctx.beginPath();
      state.prices.forEach((p, i) => {
        const x = getX(i + (100 - state.prices.length));
        if (i === 0) ctx.moveTo(x, getY(p));
        else ctx.lineTo(x, getY(p));
      });
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 3;
      ctx.shadowColor = "#fff";
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Lumi character at price tip
      if (state.prices.length > 0) {
        const lastX = getX(99);
        const lastY = getY(state.prices[state.prices.length - 1]);
        ctx.font = "30px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(GAME_LORE.character.icon, lastX, lastY - 15);
      }

      // Clue (Order Block footprint) - appears approaching squeeze
      if (state.tick > 80 && state.tick <= 150) {
        ctx.globalAlpha = (state.tick - 80) / 70;
        const clueY = state.clue === "up" ? getY(maxPrice - 5) : getY(minPrice + 5);
        ctx.font = "40px Arial";
        ctx.fillText("\u{1F9B6}", canvas.width / 2, clueY);
        ctx.fillStyle = "#94a3b8";
        ctx.font = "12px Arial";
        ctx.fillText("Giant's Footprint (Hidden Clue)", canvas.width / 2, clueY + 25);
        ctx.globalAlpha = 1;
      }

      state.animationId = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      if (engineRef.current.animationId) {
        cancelAnimationFrame(engineRef.current.animationId);
      }
    };
  }, [gameState]);

  // SQUEEZE DECISION
  const handleGuess = (guess: "up" | "down") => {
    const state = engineRef.current;
    const isCorrect = guess === state.clue;

    const force = isCorrect ? (guess === "up" ? 15 : -15) : guess === "up" ? -15 : 15;

    for (let i = 0; i < 20; i++) {
      const lastPrice = state.prices[state.prices.length - 1];
      state.prices.push(lastPrice + force / 20 + (Math.random() - 0.5));
      state.prices.shift();

      const band = calculateBollingerBands(state.prices, 20, 2);
      if (band) {
        state.bands.push(band);
        state.bands.shift();
      }
    }

    setRounds((r) => r + 1);
    if (isCorrect) {
      setScore((s) => s + 100);
      const xp = XP_TABLE.bollinger_correct_guess;
      addXP(xp);
      setSessionXp((x) => x + xp);
      setTotalXp(getXP());
      setJournal((j) => [
        { title: `Successful Surf! +${xp} XP`, text: "You read the Giant's Footprint correctly and caught the Bollinger breakout.", type: "success" },
        ...j,
      ]);
    } else {
      setJournal((j) => [
        { title: "Caught by the Wave!", text: "Price broke out the other way after the squeeze. Watch the clues more carefully!", type: "error" },
        ...j,
      ]);
    }
    setGameState("result");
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

        {/* 1. LORE SCREEN */}
        {gameState === "lore" && (
          <div className="max-w-2xl w-full bg-[#0d1117] border border-cyan-500/20 p-8 rounded-3xl shadow-2xl relative overflow-hidden">
            <div className="absolute -top-20 -right-20 w-64 h-64 bg-cyan-600 rounded-full mix-blend-multiply filter blur-3xl opacity-15" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-blue-600 rounded-full mix-blend-multiply filter blur-3xl opacity-10" />

            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 flex items-center justify-center text-2xl">
                ⚡
              </div>
              <div>
                <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">
                  Lumi&apos;s Storm Valley
                </h1>
                <p className="text-xs text-slate-500">Bollinger Squeeze Trading Game</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-4 bg-gradient-to-r from-cyan-950/50 to-transparent p-4 rounded-2xl border border-cyan-500/15">
                <div className="text-4xl shrink-0">{GAME_LORE.character.icon}</div>
                <div>
                  <h3 className="text-base font-bold text-cyan-300 mb-1">
                    {GAME_LORE.character.name} — {GAME_LORE.character.title}
                  </h3>
                  <p className="text-slate-400 text-sm">{GAME_LORE.character.desc}</p>
                </div>
              </div>

              <div className="flex items-start gap-4 bg-gradient-to-r from-blue-950/50 to-transparent p-4 rounded-2xl border border-blue-500/15">
                <div className="text-4xl shrink-0">{"\u{1F6E1}\uFE0F"}</div>
                <div>
                  <h3 className="text-base font-bold text-blue-300 mb-1">
                    {GAME_LORE.indicator.metaphor}{" "}
                    <span className="text-xs font-normal text-slate-600">({GAME_LORE.indicator.name})</span>
                  </h3>
                  <p className="text-slate-400 text-sm">{GAME_LORE.indicator.desc}</p>
                </div>
              </div>

              <div className="flex items-start gap-4 bg-gradient-to-r from-amber-950/50 to-transparent p-4 rounded-2xl border border-amber-500/20">
                <div className="text-4xl shrink-0">{"\u26A1"}</div>
                <div>
                  <h3 className="text-base font-bold text-amber-400 mb-1">
                    {GAME_LORE.mechanic.metaphor}{" "}
                    <span className="text-xs font-normal text-slate-600">({GAME_LORE.mechanic.name})</span>
                  </h3>
                  <p className="text-slate-400 text-sm mb-2">{GAME_LORE.mechanic.desc}</p>
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                    <p className="text-xs font-bold text-amber-300">
                      MISSION: When the walls narrow, find the Giant&apos;s Footprint and predict the storm&apos;s direction!
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Level Badge */}
            <div className="mt-5 flex items-center gap-3 bg-amber-500/5 border border-amber-500/15 rounded-xl px-4 py-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-lg">⚡</div>
              <div className="flex-1">
                <p className="text-sm font-bold text-amber-400">
                  Lv.{getLevelInfo(totalXp).level} — {getLevelInfo(totalXp).title}
                </p>
                <p className="text-xs text-slate-500">{totalXp.toLocaleString()} XP · +30 XP per correct guess</p>
              </div>
            </div>

            <button
              onClick={startGame}
              className="mt-5 w-full py-4 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 rounded-xl font-black text-xl shadow-[0_0_30px_rgba(6,182,212,0.3)] transition-all hover:scale-[1.02] active:scale-95"
            >
              START SURFING ⚡
            </button>
          </div>
        )}

        {/* 2. GAME & SIMULATION SCREEN */}
        {gameState !== "lore" && (
          <div className="max-w-4xl w-full flex flex-col md:flex-row gap-6">
            {/* Left Panel: Info & Journal */}
            <div className="w-full md:w-72 flex flex-col gap-4">
              <div className="bg-[#0d1117] border border-slate-800 p-6 rounded-3xl shadow-xl">
                <p className="text-xs text-slate-400 font-bold tracking-widest uppercase mb-1">Score</p>
                <p className="text-4xl font-black text-[#00f0ff] mb-2">{score}</p>

                {/* XP & Rounds Stats */}
                <div className="grid grid-cols-2 gap-2 mb-4">
                  <div className="bg-[#161b22]/60 rounded-xl p-2 text-center">
                    <p className="text-xs text-slate-600">Round</p>
                    <p className="text-lg font-bold text-white">{rounds}</p>
                  </div>
                  <div className="bg-[#161b22]/60 rounded-xl p-2 text-center">
                    <p className="text-xs text-slate-600">Session XP</p>
                    <p className="text-lg font-bold text-[#ffaa00]">+{sessionXp}</p>
                  </div>
                </div>

                {/* Total XP & Level */}
                <div className="bg-[#ffaa00]/10 border border-[#ffaa00]/20 rounded-xl p-3 mb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm">{"\u26A1"}</span>
                    <span className="text-xs font-bold text-[#ffaa00]">
                      Lv.{getLevelInfo(totalXp).level} — {getLevelInfo(totalXp).title}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{totalXp.toLocaleString()} Total XP</p>
                </div>

                <div className="text-sm space-y-2 text-slate-400 border-t border-slate-800 pt-4">
                  <p>{"\u{1F7E6}"} Dashed Lines: Magic Shield (BB)</p>
                  <p>{"\u2B1C"} White Line: Price River</p>
                  <p>{"\u{1F9B6}"} Footprint: Hidden Clue</p>
                  <p>{"\u26A1"} Squeeze: Calm Before Storm</p>
                </div>
              </div>

              <div className="bg-[#0d1117] border border-slate-800 p-5 rounded-3xl shadow-xl flex-1 max-h-64 overflow-y-auto">
                <h3 className="font-bold text-slate-300 mb-3 flex items-center gap-2">
                  <span>{"\u{1F4D6}"}</span> Trading Journal
                </h3>
                <div className="space-y-3">
                  {journal.length === 0 ? (
                    <p className="text-sm text-slate-600 italic">No events yet...</p>
                  ) : (
                    journal.map((j, i) => (
                      <div
                        key={i}
                        className={`p-3 rounded-xl border ${
                          j.type === "success"
                            ? "bg-emerald-900/20 border-emerald-800/50"
                            : "bg-rose-900/20 border-rose-800/50"
                        }`}
                      >
                        <p className={`text-sm font-bold mb-1 ${j.type === "success" ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                          {j.title}
                        </p>
                        <p className="text-xs text-slate-300">{j.text}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Right Panel: Canvas */}
            <div className="flex-1 relative bg-[#0d1117] p-2 rounded-3xl border border-slate-800 shadow-2xl h-[400px] md:h-[600px]">
              <canvas ref={canvasRef} className="w-full h-full rounded-2xl block" />

              {/* Squeeze Event UI */}
              {gameState === "squeeze_event" && (
                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm rounded-3xl flex flex-col items-center justify-center z-10 p-6 text-center border-2 border-amber-500/50 animate-pulse">
                  <div className="text-6xl mb-4">{"\u26A1"}</div>
                  <h2 className="text-3xl font-black text-[#ffaa00] mb-2">CALM BEFORE THE STORM!</h2>
                  <p className="text-slate-300 mb-6">
                    The magic shields have narrowed (Bollinger Squeeze). Price is about to explode. Remember the footprint clue?
                  </p>

                  <div className="flex gap-4 w-full max-w-sm">
                    <button
                      onClick={() => handleGuess("up")}
                      className="flex-1 py-4 bg-emerald-600 hover:bg-emerald-500 rounded-2xl font-black text-xl shadow-lg transition active:scale-95"
                    >
                      UP {"\u{1F680}"}
                    </button>
                    <button
                      onClick={() => handleGuess("down")}
                      className="flex-1 py-4 bg-rose-600 hover:bg-rose-500 rounded-2xl font-black text-xl shadow-lg transition active:scale-95"
                    >
                      DOWN {"\u{1F573}\uFE0F"}
                    </button>
                  </div>
                </div>
              )}

              {/* Result Screen */}
              {gameState === "result" && (
                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm rounded-3xl flex flex-col items-center justify-center z-10 p-6 text-center">
                  <h2 className="text-3xl font-black text-white mb-2">Storm Passed</h2>
                  <p className="text-slate-400 mb-4">Check the Trading Journal for results.</p>

                  {/* XP Summary */}
                  <div className="bg-[#161b22]/60 border border-slate-700 rounded-2xl p-4 mb-6 w-full max-w-xs">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-slate-400">Session XP</span>
                      <span className="text-lg font-bold text-[#ffaa00]">+{sessionXp}</span>
                    </div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-slate-400">Rounds</span>
                      <span className="text-lg font-bold text-white">{rounds}</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-700">
                      <span className="text-sm text-slate-400">Total XP</span>
                      <span className="text-lg font-bold text-[#00f0ff]">{totalXp.toLocaleString()}</span>
                    </div>
                  </div>

                  <button
                    onClick={startGame}
                    className="py-4 px-8 bg-cyan-600 hover:bg-cyan-500 rounded-2xl font-black text-xl shadow-lg transition active:scale-95"
                  >
                    FIND NEW RIVER
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
