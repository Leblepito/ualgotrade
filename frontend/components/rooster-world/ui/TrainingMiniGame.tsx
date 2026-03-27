"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";

// ============================================================
// Types
// ============================================================

interface TrainingMiniGameProps {
  trainingId: string;
  onComplete: (statGain: number, xpGain: number) => void;
  onClose: () => void;
}

type GameMode = "tap_targets" | "dodge" | "timing_bar" | "memory_pattern";
type GamePhase = "ready" | "playing" | "result" | "daily_limit";

const TRAINING_CONFIG: Record<string, { mode: GameMode; stat: string; icon: string; label: string; color: string }> = {
  str_training: { mode: "tap_targets", stat: "STR", icon: "⚔️", label: "Strength Training", color: "#ff3366" },
  agi_training: { mode: "dodge", stat: "AGI", icon: "💨", label: "Agility Training", color: "#00f0ff" },
  def_training: { mode: "timing_bar", stat: "DEF", icon: "🛡️", label: "Defense Training", color: "#00ff88" },
  wis_training: { mode: "memory_pattern", stat: "WIS", icon: "🧠", label: "Wisdom Training", color: "#a855f7" },
};

const GAME_DURATION = 30_000; // 30 seconds
const DAILY_LIMIT = 5;

// ============================================================
// Tap Targets (STR)
// ============================================================

function TapTargetsGame({
  onScore,
  timeLeft,
}: {
  onScore: (hits: number) => void;
  timeLeft: number;
}) {
  const [grid, setGrid] = useState<boolean[]>(Array(24).fill(false));
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [flashCell, setFlashCell] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Difficulty: interval decreases as time passes
  const interval = useMemo(() => {
    const elapsed = GAME_DURATION - timeLeft;
    const progress = elapsed / GAME_DURATION;
    return Math.max(200, 500 - progress * 300);
  }, [timeLeft]);

  // Light up random cell
  useEffect(() => {
    if (timeLeft <= 0) {
      onScore(Math.max(0, hits - Math.floor(misses / 2)));
      return;
    }

    timerRef.current = setTimeout(() => {
      const newGrid = Array(24).fill(false);
      const idx = Math.floor(Math.random() * 24);
      newGrid[idx] = true;
      setGrid(newGrid);
    }, interval);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [hits, misses, interval, timeLeft, onScore]);

  const handleClick = useCallback((idx: number) => {
    if (grid[idx]) {
      setHits((h) => h + 1);
      setFlashCell(idx);
      setTimeout(() => setFlashCell(null), 150);
      setGrid(Array(24).fill(false));
    } else {
      setMisses((m) => m + 1);
    }
  }, [grid]);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-6 text-sm">
        <span className="text-[#00ff88] font-bold">Hits: {hits}</span>
        <span className="text-[#ff3366]">Misses: {misses}</span>
      </div>
      <div className="grid grid-cols-6 gap-2">
        {grid.map((lit, idx) => (
          <button
            key={idx}
            onClick={() => handleClick(idx)}
            className="flex h-14 w-14 items-center justify-center rounded-xl border-2 transition-all duration-100 active:scale-90 sm:h-16 sm:w-16"
            style={{
              borderColor: lit ? "#ff3366" : "rgba(255,255,255,0.06)",
              backgroundColor: lit
                ? "rgba(255,51,102,0.3)"
                : flashCell === idx
                  ? "rgba(0,255,136,0.3)"
                  : "rgba(255,255,255,0.02)",
              boxShadow: lit ? "0 0 20px rgba(255,51,102,0.4)" : "none",
              cursor: "pointer",
            }}
          >
            {lit && <span className="text-2xl">🎯</span>}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-slate-500">Tap the red cells as fast as you can!</p>
    </div>
  );
}

// ============================================================
// Dodge (AGI)
// ============================================================

interface Arrow {
  id: number;
  fromLeft: boolean;
  y: number;
  x: number;
  dodged: boolean;
}

function DodgeGame({
  onScore,
  timeLeft,
}: {
  onScore: (dodges: number) => void;
  timeLeft: number;
}) {
  const [playerPos, setPlayerPos] = useState<"left" | "center" | "right">("center");
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [dodges, setDodges] = useState(0);
  const [hitsReceived, setHitsReceived] = useState(0);
  const nextId = useRef(0);
  const _frameRef = useRef<number>(0);

  // Spawn arrows
  useEffect(() => {
    if (timeLeft <= 0) {
      onScore(Math.max(0, dodges));
      return;
    }

    const elapsed = GAME_DURATION - timeLeft;
    const speed = Math.min(3, 1 + (elapsed / GAME_DURATION) * 2);
    const spawnInterval = Math.max(400, 900 - (elapsed / GAME_DURATION) * 500);

    const spawner = setInterval(() => {
      const fromLeft = Math.random() > 0.5;
      setArrows((prev) => [
        ...prev,
        {
          id: nextId.current++,
          fromLeft,
          y: 50,
          x: fromLeft ? -10 : 110,
          dodged: false,
        },
      ]);
    }, spawnInterval);

    // Move arrows
    const mover = setInterval(() => {
      setArrows((prev) => {
        const updated = prev.map((a) => ({
          ...a,
          x: a.fromLeft ? a.x + speed * 2 : a.x - speed * 2,
        }));

        // Check collisions
        const playerX = playerPos === "left" ? 20 : playerPos === "right" ? 80 : 50;
        const stillActive: Arrow[] = [];

        for (const arrow of updated) {
          const arrowCenterX = arrow.x;
          const hit = Math.abs(arrowCenterX - playerX) < 12 && !arrow.dodged;

          if (hit) {
            setHitsReceived((h) => h + 1);
            continue; // remove arrow
          }

          // Arrow passed player zone safely
          if ((arrow.fromLeft && arrow.x > 90) || (!arrow.fromLeft && arrow.x < 10)) {
            if (!arrow.dodged) {
              setDodges((d) => d + 1);
              arrow.dodged = true;
            }
            continue; // remove
          }

          stillActive.push(arrow);
        }

        return stillActive;
      });
    }, 50);

    return () => {
      clearInterval(spawner);
      clearInterval(mover);
    };
  }, [timeLeft, playerPos, dodges, onScore]);

  // Keyboard controls
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "ArrowLeft" || e.key === "a") setPlayerPos("left");
      else if (e.key === "ArrowRight" || e.key === "d") setPlayerPos("right");
      else if (e.key === "ArrowDown" || e.key === "s") setPlayerPos("center");
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  const playerX = playerPos === "left" ? "15%" : playerPos === "right" ? "75%" : "45%";

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-6 text-sm">
        <span className="text-[#00ff88] font-bold">Dodged: {dodges}</span>
        <span className="text-[#ff3366]">Hit: {hitsReceived}</span>
      </div>

      {/* Arena */}
      <div className="relative h-48 w-full max-w-md overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.02]">
        {/* Player */}
        <div
          className="absolute bottom-4 h-12 w-12 transition-all duration-150 flex items-center justify-center text-2xl"
          style={{ left: playerX }}
        >
          🐓
        </div>

        {/* Arrows */}
        {arrows.map((arrow) => (
          <div
            key={arrow.id}
            className="absolute text-xl"
            style={{
              left: `${arrow.x}%`,
              top: "40%",
              transform: arrow.fromLeft ? "scaleX(1)" : "scaleX(-1)",
            }}
          >
            {arrow.fromLeft ? "➡️" : "⬅️"}
          </div>
        ))}

        {/* Lane markers */}
        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/10" />
      </div>

      {/* Touch controls */}
      <div className="flex gap-3">
        {(["left", "center", "right"] as const).map((pos) => (
          <button
            key={pos}
            onPointerDown={() => setPlayerPos(pos)}
            className="flex h-12 w-20 items-center justify-center rounded-xl border text-sm font-bold transition-all active:scale-95"
            style={{
              borderColor: playerPos === pos ? "#00f0ff" : "rgba(255,255,255,0.1)",
              backgroundColor: playerPos === pos ? "rgba(0,240,255,0.15)" : "rgba(255,255,255,0.03)",
              color: playerPos === pos ? "#00f0ff" : "rgb(148,163,184)",
            }}
          >
            {pos === "left" ? "← Left" : pos === "right" ? "Right →" : "Center"}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-slate-500">Use arrow keys or buttons to dodge incoming attacks!</p>
    </div>
  );
}

// ============================================================
// Timing Bar (DEF)
// ============================================================

function TimingBarGame({
  onScore,
  timeLeft,
}: {
  onScore: (hits: number) => void;
  timeLeft: number;
}) {
  const [barPos, setBarPos] = useState(0); // 0..100
  const [score, setScore] = useState(0);
  const [lastResult, setLastResult] = useState<"perfect" | "good" | "miss" | null>(null);
  const frameRef = useRef<number>(0);
  const directionRef = useRef(1);
  const scoreRef = useRef(0);

  // Oscillate bar
  useEffect(() => {
    if (timeLeft <= 0) {
      onScore(scoreRef.current);
      return;
    }

    let pos = barPos;
    const elapsed = GAME_DURATION - timeLeft;
    const speed = 0.8 + (elapsed / GAME_DURATION) * 1.2;

    function animate() {
      pos += directionRef.current * speed;
      if (pos >= 100) {
        pos = 100;
        directionRef.current = -1;
      } else if (pos <= 0) {
        pos = 0;
        directionRef.current = 1;
      }
      setBarPos(pos);
      frameRef.current = requestAnimationFrame(animate);
    }

    frameRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, onScore]);

  const handleRelease = useCallback(() => {
    if (barPos >= 35 && barPos <= 65) {
      const isPerfect = barPos >= 45 && barPos <= 55;
      const gain = isPerfect ? 2 : 1;
      setScore((s) => s + gain);
      scoreRef.current += gain;
      setLastResult(isPerfect ? "perfect" : "good");
    } else {
      setLastResult("miss");
    }
    setTimeout(() => setLastResult(null), 500);
  }, [barPos]);

  // Keyboard
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        handleRelease();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [handleRelease]);

  const greenLeft = 35;
  const greenRight = 65;
  const perfectLeft = 45;
  const perfectRight = 55;

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex items-center gap-6 text-sm">
        <span className="text-[#00ff88] font-bold">Score: {score}</span>
        {lastResult && (
          <span
            className="font-bold animate-pulse"
            style={{
              color: lastResult === "perfect" ? "#FFD700" : lastResult === "good" ? "#00ff88" : "#ff3366",
            }}
          >
            {lastResult === "perfect" ? "PERFECT!" : lastResult === "good" ? "Good!" : "Miss!"}
          </span>
        )}
      </div>

      {/* Vertical timing bar */}
      <div className="relative h-64 w-16 overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.02]">
        {/* Green zone */}
        <div
          className="absolute left-0 right-0"
          style={{
            top: `${100 - greenRight}%`,
            height: `${greenRight - greenLeft}%`,
            backgroundColor: "rgba(0,255,136,0.12)",
            borderTop: "1px solid rgba(0,255,136,0.3)",
            borderBottom: "1px solid rgba(0,255,136,0.3)",
          }}
        />

        {/* Perfect zone */}
        <div
          className="absolute left-0 right-0"
          style={{
            top: `${100 - perfectRight}%`,
            height: `${perfectRight - perfectLeft}%`,
            backgroundColor: "rgba(255,215,0,0.15)",
            borderTop: "1px solid rgba(255,215,0,0.4)",
            borderBottom: "1px solid rgba(255,215,0,0.4)",
          }}
        />

        {/* Moving indicator */}
        <div
          className="absolute left-1 right-1 h-2 rounded-full transition-none"
          style={{
            bottom: `${barPos}%`,
            backgroundColor:
              barPos >= 45 && barPos <= 55
                ? "#FFD700"
                : barPos >= 35 && barPos <= 65
                  ? "#00ff88"
                  : "#ff3366",
            boxShadow: `0 0 10px ${
              barPos >= 45 && barPos <= 55
                ? "rgba(255,215,0,0.6)"
                : barPos >= 35 && barPos <= 65
                  ? "rgba(0,255,136,0.6)"
                  : "rgba(255,51,102,0.4)"
            }`,
          }}
        />
      </div>

      <button
        onPointerDown={handleRelease}
        className="rounded-xl border border-[#00ff88]/30 bg-[#00ff88]/10 px-8 py-3 text-sm font-bold text-[#00ff88] transition-all active:scale-95 active:bg-[#00ff88]/20"
      >
        RELEASE!
      </button>
      <p className="text-[11px] text-slate-500">Press Space or tap when the bar is in the green zone!</p>
    </div>
  );
}

// ============================================================
// Memory Pattern (WIS)
// ============================================================

function MemoryPatternGame({
  onScore,
  timeLeft,
}: {
  onScore: (correct: number) => void;
  timeLeft: number;
}) {
  const SYMBOLS = ["📈", "📉", "🔄", "📊", "🎯", "💹", "🏦", "⚡"];
  const [phase, setPhase] = useState<"show" | "input">("show");
  const [pattern, setPattern] = useState<string[]>([]);
  const [playerInput, setPlayerInput] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(1);
  const [lastResult, setLastResult] = useState<"correct" | "wrong" | null>(null);
  const scoreRef = useRef(0);

  // Generate pattern for current round
  const patternLength = useMemo(() => Math.min(3 + Math.floor(round / 2), 7), [round]);

  const generatePattern = useCallback(() => {
    const shuffled = [...SYMBOLS].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, patternLength);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patternLength]);

  // Start new round
  useEffect(() => {
    if (timeLeft <= 0) {
      onScore(scoreRef.current);
      return;
    }

    const newPattern = generatePattern();
    setPattern(newPattern);
    setPlayerInput([]);
    setPhase("show");

    const showTimer = setTimeout(() => {
      setPhase("input");
    }, 2000);

    return () => clearTimeout(showTimer);
  }, [round, timeLeft, onScore, generatePattern]);

  const handleSymbolClick = useCallback(
    (symbol: string) => {
      if (phase !== "input") return;

      const nextIdx = playerInput.length;
      const newInput = [...playerInput, symbol];
      setPlayerInput(newInput);

      if (symbol !== pattern[nextIdx]) {
        // Wrong
        setLastResult("wrong");
        setTimeout(() => {
          setLastResult(null);
          setRound((r) => r + 1);
        }, 800);
        return;
      }

      if (newInput.length === pattern.length) {
        // Completed correctly
        const gain = 1;
        setScore((s) => s + gain);
        scoreRef.current += gain;
        setLastResult("correct");
        setTimeout(() => {
          setLastResult(null);
          setRound((r) => r + 1);
        }, 800);
      }
    },
    [phase, playerInput, pattern],
  );

  // Available symbols for input (show all 6 options, shuffled)
  const options = useMemo(() => {
    const unique = [...new Set([...pattern, ...SYMBOLS.slice(0, 6)])].slice(0, 6);
    return unique.sort(() => Math.random() - 0.5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex items-center gap-6 text-sm">
        <span className="text-[#a855f7] font-bold">Score: {score}</span>
        <span className="text-slate-400">Round {round}</span>
        {lastResult && (
          <span
            className="font-bold animate-pulse"
            style={{ color: lastResult === "correct" ? "#00ff88" : "#ff3366" }}
          >
            {lastResult === "correct" ? "Correct!" : "Wrong!"}
          </span>
        )}
      </div>

      {/* Pattern display */}
      <div className="flex items-center gap-3 h-20">
        {phase === "show" ? (
          pattern.map((sym, i) => (
            <div
              key={i}
              className="flex h-14 w-14 items-center justify-center rounded-xl border border-[#a855f7]/30 bg-[#a855f7]/10 text-2xl animate-pulse"
            >
              {sym}
            </div>
          ))
        ) : (
          <>
            {pattern.map((_, i) => (
              <div
                key={i}
                className="flex h-14 w-14 items-center justify-center rounded-xl border text-2xl"
                style={{
                  borderColor: playerInput[i]
                    ? playerInput[i] === pattern[i]
                      ? "rgba(0,255,136,0.5)"
                      : "rgba(255,51,102,0.5)"
                    : "rgba(255,255,255,0.1)",
                  backgroundColor: playerInput[i]
                    ? playerInput[i] === pattern[i]
                      ? "rgba(0,255,136,0.1)"
                      : "rgba(255,51,102,0.1)"
                    : "rgba(255,255,255,0.02)",
                }}
              >
                {playerInput[i] ?? "?"}
              </div>
            ))}
          </>
        )}
      </div>

      {/* Instruction */}
      <p className="text-xs text-slate-400">
        {phase === "show" ? "Memorize the pattern..." : "Tap the symbols in order!"}
      </p>

      {/* Options grid */}
      {phase === "input" && (
        <div className="grid grid-cols-3 gap-3">
          {options.map((sym, i) => (
            <button
              key={`${sym}-${i}`}
              onClick={() => handleSymbolClick(sym)}
              className="flex h-16 w-16 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-2xl transition-all hover:bg-white/[0.08] active:scale-90"
            >
              {sym}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================
// Main TrainingMiniGame container
// ============================================================

export function TrainingMiniGame({ trainingId, onComplete, onClose }: TrainingMiniGameProps) {
  const config = TRAINING_CONFIG[trainingId];
  const [phase, setPhase] = useState<GamePhase>("ready");
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION);
  const [finalScore, setFinalScore] = useState(0);
  const [statGain, setStatGain] = useState(0);
  const [xpGain, setXpGain] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Fallback for unknown training
  const mode = config?.mode ?? "tap_targets";
  const statName = config?.stat ?? "STR";
  const statIcon = config?.icon ?? "⚔️";
  const label = config?.label ?? "Training";
  const color = config?.color ?? "#00f0ff";

  // Daily limit check (localStorage-based)
  const dailyKey = `training_${trainingId}_${new Date().toISOString().slice(0, 10)}`;
  const [dailyCount, setDailyCount] = useState(0);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(dailyKey);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stored) setDailyCount(parseInt(stored, 10));
    } catch {
      // no-op
    }
  }, [dailyKey]);

  // Countdown timer
  useEffect(() => {
    if (phase !== "playing") return;

    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 100) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return t - 100;
      });
    }, 100);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [phase]);

  // ESC to close
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const handleStart = useCallback(() => {
    if (dailyCount >= DAILY_LIMIT) {
      setPhase("daily_limit");
      return;
    }
    setTimeLeft(GAME_DURATION);
    setPhase("playing");
  }, [dailyCount]);

  const handleGameScore = useCallback(
    (score: number) => {
      setFinalScore(score);
      // Calculate gains based on score thresholds
      let gain: number;
      if (score >= 20) gain = 3;
      else if (score >= 10) gain = 2;
      else gain = 1;

      const xp = score * 5 + gain * 10;
      setStatGain(gain);
      setXpGain(xp);
      setPhase("result");

      // Track daily usage
      const newCount = dailyCount + 1;
      setDailyCount(newCount);
      try {
        localStorage.setItem(dailyKey, String(newCount));
      } catch {
        // no-op
      }
    },
    [dailyCount, dailyKey],
  );

  const handleContinue = useCallback(() => {
    onComplete(statGain, xpGain);
  }, [onComplete, statGain, xpGain]);

  const timeLeftSeconds = Math.ceil(timeLeft / 1000);
  const timerPct = (timeLeft / GAME_DURATION) * 100;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-xl">
      <div className="flex w-[95vw] max-w-lg flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0a0a0f]">
        {/* ---- Header ---- */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="text-lg">{statIcon}</span>
            <h2 className="text-sm font-bold text-white">{label}</h2>
            <span
              className="rounded-md px-2 py-0.5 text-[11px] font-bold"
              style={{ backgroundColor: `${color}15`, color, border: `1px solid ${color}33` }}
            >
              {statName}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Timer */}
            {phase === "playing" && (
              <div className="flex items-center gap-2">
                <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-100"
                    style={{
                      width: `${timerPct}%`,
                      backgroundColor: timerPct > 30 ? color : "#ff3366",
                    }}
                  />
                </div>
                <span
                  className="text-sm font-bold tabular-nums"
                  style={{ color: timeLeftSeconds <= 5 ? "#ff3366" : color }}
                >
                  {timeLeftSeconds}s
                </span>
              </div>
            )}
            <button
              onClick={onClose}
              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-sm text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          </div>
        </div>

        {/* ---- Body ---- */}
        <div className="flex-1 p-6">
          {/* Ready screen */}
          {phase === "ready" && (
            <div className="flex flex-col items-center gap-6 py-8">
              <div
                className="flex h-20 w-20 items-center justify-center rounded-full border-2 text-4xl"
                style={{ borderColor: color, backgroundColor: `${color}10` }}
              >
                {statIcon}
              </div>
              <div className="text-center">
                <h3 className="text-lg font-bold text-white">{label}</h3>
                <p className="mt-1 text-sm text-slate-400">
                  Train your {statName} stat in 30 seconds!
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Daily: {dailyCount}/{DAILY_LIMIT}
                </p>
              </div>
              <button
                onClick={handleStart}
                className="rounded-xl px-8 py-3 text-sm font-bold text-white transition-all hover:brightness-110 active:scale-95"
                style={{ background: `linear-gradient(to right, ${color}, ${color}cc)` }}
              >
                Start Training
              </button>
            </div>
          )}

          {/* Playing */}
          {phase === "playing" && (
            <>
              {mode === "tap_targets" && <TapTargetsGame onScore={handleGameScore} timeLeft={timeLeft} />}
              {mode === "dodge" && <DodgeGame onScore={handleGameScore} timeLeft={timeLeft} />}
              {mode === "timing_bar" && <TimingBarGame onScore={handleGameScore} timeLeft={timeLeft} />}
              {mode === "memory_pattern" && <MemoryPatternGame onScore={handleGameScore} timeLeft={timeLeft} />}
            </>
          )}

          {/* Result screen */}
          {phase === "result" && (
            <div className="flex flex-col items-center gap-5 py-6">
              <div className="text-center">
                <p className="text-sm text-slate-400">Training Complete!</p>
                <p className="mt-2 text-5xl font-bold" style={{ color }}>
                  +{statGain}
                </p>
                <p className="mt-1 text-lg font-semibold text-white">{statName}</p>
              </div>

              <div className="flex items-center gap-4">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-2 text-center">
                  <p className="text-[10px] text-slate-500">Score</p>
                  <p className="text-lg font-bold text-white">{finalScore}</p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-2 text-center">
                  <p className="text-[10px] text-slate-500">XP Earned</p>
                  <p className="text-lg font-bold text-[#00f0ff]">+{xpGain}</p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-2 text-center">
                  <p className="text-[10px] text-slate-500">Daily</p>
                  <p className="text-lg font-bold text-slate-300">{dailyCount}/{DAILY_LIMIT}</p>
                </div>
              </div>

              <button
                onClick={handleContinue}
                className="mt-2 rounded-xl px-8 py-3 text-sm font-bold text-white transition-all hover:brightness-110 active:scale-95"
                style={{ background: `linear-gradient(to right, ${color}, ${color}cc)` }}
              >
                Continue
              </button>
            </div>
          )}

          {/* Daily limit reached */}
          {phase === "daily_limit" && (
            <div className="flex flex-col items-center gap-5 py-8">
              <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-500/30 bg-amber-500/10 text-3xl">
                ⏰
              </div>
              <div className="text-center">
                <h3 className="text-lg font-bold text-amber-400">Daily Limit Reached</h3>
                <p className="mt-1 text-sm text-slate-400">
                  You have completed {DAILY_LIMIT}/{DAILY_LIMIT} training sessions today.
                </p>
                <p className="mt-2 text-xs text-slate-500">Come back tomorrow for more training!</p>
              </div>
              <button
                onClick={onClose}
                className="rounded-xl border border-white/10 bg-white/5 px-8 py-3 text-sm font-semibold text-slate-300 transition-colors hover:bg-white/10"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
