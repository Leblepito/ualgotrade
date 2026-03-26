/**
 * Base Phaser game configuration factory.
 * Creates standardized game configs matching u2Algo design system.
 */

/**
 * Create a Phaser game configuration object.
 * @param sceneClass - The Phaser.Scene class (or array) to use
 * @param parentId - DOM element ID or reference for the game canvas
 */
export function createGameConfig(
  sceneClass: unknown,
  parentId?: string | HTMLElement,
): Record<string, unknown> {
  return {
    type: "auto",
    scene: sceneClass,
    parent: parentId,
    backgroundColor: "#0a0a0f",
    pixelArt: false,
    physics: {
      default: "arcade",
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false,
      },
    },
    scale: {
      mode: 3, // Phaser.Scale.RESIZE
      parent: parentId,
      autoCenter: 1, // Phaser.Scale.CENTER_BOTH
    },
    audio: {
      disableWebAudio: false,
    },
    render: {
      antialias: true,
      antialiasGL: true,
    },
  };
}
