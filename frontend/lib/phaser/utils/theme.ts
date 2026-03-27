/**
 * Phaser design tokens matching u2Algo design system.
 * Use these constants in all Phaser scenes for visual consistency.
 */

import * as Phaser from "phaser";

/** Numeric color values for Phaser graphics */
export const COLORS = {
  cyan: 0x00f0ff,
  green: 0x00ff88,
  red: 0xff3366,
  amber: 0xffaa00,
  purple: 0xa855f7,
  bg: 0x0a0a0f,
  cardBg: 0x1a1a2e,
  white: 0xffffff,
  muted: 0x94a3b8,
  border: 0x1e293b,
} as const;

/** Hex string color values for CSS/text styling */
export const HEX_COLORS = {
  cyan: "#00f0ff",
  green: "#00ff88",
  red: "#ff3366",
  amber: "#ffaa00",
  purple: "#a855f7",
  bg: "#0a0a0f",
  cardBg: "#1a1a2e",
  white: "#ffffff",
  muted: "#94a3b8",
} as const;

/** Font configuration */
export const FONTS = {
  heading: "Inter, sans-serif",
  mono: "JetBrains Mono, monospace",
  size: {
    sm: 14,
    md: 18,
    lg: 24,
    xl: 36,
    xxl: 48,
  },
} as const;

/**
 * Create a particle burst effect at a position.
 * @param scene - The Phaser scene
 * @param x - X position
 * @param y - Y position
 * @param color - Particle color (numeric)
 * @param count - Number of particles (default: 8)
 */
export function createParticleBurst(
  scene: Phaser.Scene,
  x: number,
  y: number,
  color: number = COLORS.cyan,
  count: number = 8,
): void {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const speed = 100 + Math.random() * 100;
    const particle = scene.add.circle(x, y, 3, color, 1);
    scene.tweens.add({
      targets: particle,
      x: x + Math.cos(angle) * speed,
      y: y + Math.sin(angle) * speed - 50,
      alpha: 0,
      scale: 0.2,
      duration: 500,
      ease: "Power2",
      onComplete: () => particle.destroy(),
    });
  }
}

/**
 * Create a rounded rectangle with glow effect.
 * @param scene - The Phaser scene
 * @param x - X position (center)
 * @param y - Y position (center)
 * @param w - Width
 * @param h - Height
 * @param color - Fill color (numeric)
 * @param alpha - Fill alpha (default: 0.15)
 */
export function createGlowRect(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number = COLORS.cyan,
  alpha: number = 0.15,
): Phaser.GameObjects.Graphics {
  const gfx = scene.add.graphics();

  // Glow layer
  gfx.fillStyle(color, alpha * 0.3);
  gfx.fillRoundedRect(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 14);

  // Main rect
  gfx.fillStyle(color, alpha);
  gfx.fillRoundedRect(x - w / 2, y - h / 2, w, h, 10);

  // Border
  gfx.lineStyle(1, color, alpha * 2);
  gfx.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 10);

  return gfx;
}
