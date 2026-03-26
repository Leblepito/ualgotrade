/**
 * PhaserGameContainer — Bridge component between React and Phaser.
 * Manages game lifecycle, event forwarding, and HTML overlay UI.
 */
"use client";

import { useRef, useState, useEffect, forwardRef, useImperativeHandle, useCallback } from "react";
import { usePhaser } from "@/lib/phaser/usePhaser";
import { EventBus, type GameEventMap } from "@/lib/phaser/EventBus";
import { createGameConfig } from "@/lib/phaser/config";
import { Pause, Play, Trophy } from "lucide-react";

interface PhaserGameContainerProps {
  /** Phaser Scene class to instantiate */
  sceneClass: unknown;
  /** Callback when game ends */
  onGameOver?: (data: GameEventMap["game-over"]) => void;
  /** Callback when XP is earned */
  onXPEarned?: (data: GameEventMap["xp-earned"]) => void;
  /** Additional CSS classes */
  className?: string;
}

export interface PhaserGameContainerHandle {
  destroy: () => void;
}

export const PhaserGameContainer = forwardRef<PhaserGameContainerHandle, PhaserGameContainerProps>(
  function PhaserGameContainer({ sceneClass, onGameOver, onXPEarned, className = "" }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [score, setScore] = useState(0);
    const [streak, setStreak] = useState(0);
    const [paused, setPaused] = useState(false);
    const [gameOver, setGameOver] = useState<GameEventMap["game-over"] | null>(null);

    const config = createGameConfig(sceneClass);
    const { destroy } = usePhaser({ config, containerRef });

    useImperativeHandle(ref, () => ({ destroy }));

    const handleTogglePause = useCallback(() => {
      const next = !paused;
      setPaused(next);
      EventBus.typedEmit("pause-toggle", { paused: next });
    }, [paused]);

    useEffect(() => {
      const onScore = (data: GameEventMap["score-update"]) => {
        setScore(data.score);
        setStreak(data.streak);
      };

      const onOver = (data: GameEventMap["game-over"]) => {
        setGameOver(data);
        onGameOver?.(data);
      };

      const onXP = (data: GameEventMap["xp-earned"]) => {
        onXPEarned?.(data);
      };

      EventBus.typedOn("score-update", onScore);
      EventBus.typedOn("game-over", onOver);
      EventBus.typedOn("xp-earned", onXP);

      return () => {
        EventBus.typedOff("score-update", onScore);
        EventBus.typedOff("game-over", onOver);
        EventBus.typedOff("xp-earned", onXP);
        EventBus.cleanup();
      };
    }, [onGameOver, onXPEarned]);

    return (
      <div className={`relative w-full min-h-[400px] rounded-xl overflow-hidden border border-white/[0.06] ${className}`}>
        {/* Phaser canvas container */}
        <div ref={containerRef} className="w-full h-full min-h-[400px]" />

        {/* HTML Overlay UI */}
        <div className="absolute top-0 left-0 right-0 flex items-center justify-between p-3 pointer-events-none z-10">
          {/* Score */}
          <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur-sm border border-white/[0.08]">
            <Trophy className="w-3.5 h-3.5 text-[#00f0ff]" />
            <span className="text-sm font-bold text-white tabular-nums">{score}</span>
            {streak >= 3 && (
              <span className="text-[10px] font-bold text-[#ffaa00] bg-[#ffaa00]/10 px-1.5 py-0.5 rounded">
                x{streak}
              </span>
            )}
          </div>

          {/* Pause */}
          <button
            onClick={handleTogglePause}
            className="pointer-events-auto w-8 h-8 rounded-lg bg-black/60 backdrop-blur-sm border border-white/[0.08] flex items-center justify-center text-slate-400 hover:text-white transition-colors"
          >
            {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
        </div>

        {/* Game Over Overlay */}
        {gameOver && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/80 backdrop-blur-sm">
            <div className="text-center p-6 rounded-2xl border border-white/[0.08] bg-white/[0.03] max-w-sm mx-4">
              <div className="text-4xl mb-3">🏆</div>
              <h3 className="text-xl font-bold text-white mb-1">Game Over!</h3>
              <div className="grid grid-cols-2 gap-3 mt-4 mb-4">
                <div className="rounded-lg bg-white/[0.04] p-2">
                  <div className="text-lg font-bold text-[#00f0ff] tabular-nums">{gameOver.score}</div>
                  <div className="text-[10px] text-slate-500">Score</div>
                </div>
                <div className="rounded-lg bg-white/[0.04] p-2">
                  <div className="text-lg font-bold text-[#00ff88] tabular-nums">+{gameOver.xp} XP</div>
                  <div className="text-[10px] text-slate-500">Earned</div>
                </div>
                <div className="rounded-lg bg-white/[0.04] p-2">
                  <div className="text-lg font-bold text-white tabular-nums">{gameOver.correct}/{gameOver.total}</div>
                  <div className="text-[10px] text-slate-500">Correct</div>
                </div>
                <div className="rounded-lg bg-white/[0.04] p-2">
                  <div className="text-lg font-bold text-[#ffaa00] tabular-nums">
                    {gameOver.total > 0 ? Math.round((gameOver.correct / gameOver.total) * 100) : 0}%
                  </div>
                  <div className="text-[10px] text-slate-500">Accuracy</div>
                </div>
              </div>
              <button
                onClick={() => window.location.reload()}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white text-sm font-bold hover:opacity-90 transition-opacity"
              >
                Play Again
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }
);
