/**
 * usePhaser — Custom hook for managing a Phaser.Game instance in React.
 * SSR-safe: only initializes when `typeof window !== "undefined"`.
 * Cleans up on unmount via `game.destroy(true)`.
 */
"use client";

import { useEffect, useRef, type RefObject } from "react";

type PhaserModule = typeof import("phaser");

export interface UsePhaserOptions {
  /** Phaser game configuration (scene, physics, etc.) */
  config: Record<string, unknown>;
  /** Ref to the container div for Phaser canvas */
  containerRef: RefObject<HTMLDivElement | null>;
  /** Whether to auto-start the game (default: true) */
  autoStart?: boolean;
}

export interface UsePhaserReturn {
  /** Ref to the Phaser.Game instance (null until initialized) */
  gameRef: RefObject<unknown | null>;
  /** Manually destroy the game */
  destroy: () => void;
}

export function usePhaser({ config, containerRef, autoStart = true }: UsePhaserOptions): UsePhaserReturn {
  const gameRef = useRef<unknown | null>(null);

  function destroy() {
    if (gameRef.current) {
      (gameRef.current as { destroy: (removeCanvas: boolean) => void }).destroy(true);
      gameRef.current = null;
    }
  }

  useEffect(() => {
    if (typeof window === "undefined" || !autoStart) return;
    if (!containerRef.current) return;
    if (gameRef.current) return;

    let cancelled = false;

    (async () => {
      const Phaser: PhaserModule = await import("phaser");

      if (cancelled || !containerRef.current) return;

      const gameConfig: Phaser.Types.Core.GameConfig = {
        ...config,
        type: Phaser.AUTO,
        parent: containerRef.current,
        scale: {
          mode: Phaser.Scale.RESIZE,
          parent: containerRef.current,
          autoCenter: Phaser.Scale.CENTER_BOTH,
          ...(config.scale as object || {}),
        },
        physics: {
          default: "arcade",
          arcade: { gravity: { x: 0, y: 0 }, debug: false },
          ...(config.physics as object || {}),
        },
        backgroundColor: (config.backgroundColor as string) || "#0a0a0f",
        pixelArt: (config.pixelArt as boolean) ?? false,
        audio: { disableWebAudio: false, ...(config.audio as object || {}) },
        scene: config.scene as Phaser.Types.Scenes.SceneType,
      };

      gameRef.current = new Phaser.Game(gameConfig);
    })();

    return () => {
      cancelled = true;
      destroy();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  return { gameRef, destroy };
}
