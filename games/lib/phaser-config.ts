import * as Phaser from "phaser";

/** Detect mobile device at config time */
function detectMobile(): boolean {
  if (typeof window === "undefined") return false;
  return /Android|iPhone|iPad|iPod|webOS|BlackBerry|Opera Mini|IEMobile/i.test(
    navigator.userAgent,
  ) || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
}

/** Check if user prefers reduced motion */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export const DEFAULT_CONFIG: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "phaser-container",
  backgroundColor: "#0a0e17",
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: "arcade",
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },
  input: {
    activePointers: 2, // Support multi-touch (e.g. joystick + button)
  },
};

/** Mobile-optimized config: FIT mode, touch-first, performance tuned */
export function getMobileConfig(
  baseWidth = 640,
  baseHeight = 400,
): Partial<Phaser.Types.Core.GameConfig> {
  const mobile = detectMobile();
  if (!mobile) return {};
  return {
    width: baseWidth,
    height: baseHeight,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    render: {
      antialias: false,    // Better perf on mobile
      pixelArt: false,
      roundPixels: true,
    },
    fps: {
      target: 30,
      min: 24,
      forceSetTimeOut: false,
    },
  };
}

/** Create a Phaser game instance with merged config */
export function createGame(
  scenes: (typeof Phaser.Scene)[],
  overrides?: Partial<Phaser.Types.Core.GameConfig>,
): Phaser.Game {
  return new Phaser.Game({
    ...DEFAULT_CONFIG,
    ...overrides,
    scene: scenes,
  });
}
