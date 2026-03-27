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
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
  }, [configFactory]);

  return <div ref={containerRef} id="phaser-container" className="w-full h-full" />;
}
