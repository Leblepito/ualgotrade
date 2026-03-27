import * as Phaser from "phaser";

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
};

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
