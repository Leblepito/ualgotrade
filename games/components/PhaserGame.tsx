"use client";
import { useEffect, useRef } from "react";

/**
 * PhaserGame wrapper — lazily imports Phaser to avoid SSR issues.
 * Pass a config factory that receives the Phaser module.
 */
export function PhaserGame({ configFactory }: { configFactory: (Phaser: typeof import("phaser")) => import("phaser").Types.Core.GameConfig }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<import("phaser").Game | null>(null);

  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

    let destroyed = false;

    import("phaser").then((Phaser) => {
      if (destroyed || !containerRef.current) return;
      const config = configFactory(Phaser);
      gameRef.current = new Phaser.Game({
        ...config,
        parent: containerRef.current,
      });
    });

    return () => {
      destroyed = true;
      const game = gameRef.current;
      if (game) {
        gameRef.current = null; // prevent double-destroy
        try {
          // Explicitly shutdown all scenes before destroying game
          game.scene.scenes.forEach((s) => {
            if (typeof (s as any).shutdown === "function") {
              (s as any).shutdown();
            }
          });
          game.destroy(true, false); // removeCanvas=true, noReturn=false
        } catch {
          // Scene may already be destroyed if game errored
        }
      }
      // Remove any orphaned canvas elements
      if (containerRef.current) {
        const canvases = containerRef.current.querySelectorAll("canvas");
        canvases.forEach((c) => c.remove());
      }
    };
  }, [configFactory]);

  return <div ref={containerRef} id="phaser-container" className="w-full h-full" />;
}
