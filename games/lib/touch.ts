/**
 * Shared mobile touch utilities for u2Algo games.
 * - SwipeDetector: reusable swipe detection for React components
 * - PhaserVirtualJoystick: Phaser-native joystick for arcade games
 * - Mobile detection + haptic feedback
 */

// ---------------------------------------------------------------------------
// Mobile Detection
// ---------------------------------------------------------------------------

export function isMobile(): boolean {
  if (typeof window === "undefined") return false;
  return /Android|iPhone|iPad|iPod|webOS|BlackBerry|Opera Mini|IEMobile/i.test(
    navigator.userAgent,
  ) || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
}

export function isPortrait(): boolean {
  if (typeof window === "undefined") return false;
  return window.innerHeight > window.innerWidth;
}

export function vibrate(pattern: number | number[] = 10): void {
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    navigator.vibrate(pattern);
  }
}

// ---------------------------------------------------------------------------
// Swipe Detector (for React components)
// ---------------------------------------------------------------------------

export type SwipeDirection = "up" | "down" | "left" | "right" | "tap";

export interface SwipeConfig {
  minSwipeDistance?: number; // px, default 40
  maxTapDistance?: number;   // px, default 10
  onSwipe: (dir: SwipeDirection) => void;
}

export class SwipeDetector {
  private startX = 0;
  private startY = 0;
  private config: Required<SwipeConfig>;

  constructor(config: SwipeConfig) {
    this.config = {
      minSwipeDistance: config.minSwipeDistance ?? 40,
      maxTapDistance: config.maxTapDistance ?? 10,
      onSwipe: config.onSwipe,
    };
  }

  handleTouchStart = (e: React.TouchEvent | TouchEvent): void => {
    const touch = e.touches[0];
    if (!touch) return;
    this.startX = touch.clientX;
    this.startY = touch.clientY;
  };

  handleTouchEnd = (e: React.TouchEvent | TouchEvent): void => {
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - this.startX;
    const dy = touch.clientY - this.startY;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    if (absDx < this.config.maxTapDistance && absDy < this.config.maxTapDistance) {
      this.config.onSwipe("tap");
      return;
    }

    if (absDx < this.config.minSwipeDistance && absDy < this.config.minSwipeDistance) {
      return; // Too short for swipe, too long for tap
    }

    if (absDx > absDy) {
      this.config.onSwipe(dx > 0 ? "right" : "left");
    } else {
      this.config.onSwipe(dy > 0 ? "down" : "up");
    }
  };

  /** Attach to a DOM element directly (for non-React use) */
  attach(el: HTMLElement): () => void {
    const cancel = () => { this.startX = 0; this.startY = 0; };
    el.addEventListener("touchstart", this.handleTouchStart, { passive: true });
    el.addEventListener("touchend", this.handleTouchEnd, { passive: true });
    el.addEventListener("touchcancel", cancel, { passive: true });
    return () => {
      el.removeEventListener("touchstart", this.handleTouchStart);
      el.removeEventListener("touchend", this.handleTouchEnd);
      el.removeEventListener("touchcancel", cancel);
    };
  }
}

// ---------------------------------------------------------------------------
// React Hook: useSwipe
// ---------------------------------------------------------------------------

export function swipeHandlers(config: SwipeConfig) {
  const detector = new SwipeDetector(config);
  return {
    onTouchStart: detector.handleTouchStart,
    onTouchEnd: detector.handleTouchEnd,
  };
}

// ---------------------------------------------------------------------------
// Phaser Virtual Joystick
// ---------------------------------------------------------------------------

export interface JoystickOutput {
  x: number; // -1 to 1
  y: number; // -1 to 1
  direction: "up" | "down" | "left" | "right" | "idle";
}

/**
 * Creates a virtual joystick using Phaser primitives.
 * Call in a Phaser Scene's create() method.
 */
export function createPhaserJoystick(
  scene: import("phaser").Scene,
  options: {
    x: number;
    y: number;
    radius?: number;
    knobRadius?: number;
    baseAlpha?: number;
    onChange?: (output: JoystickOutput) => void;
  },
): {
  base: import("phaser").GameObjects.Arc;
  knob: import("phaser").GameObjects.Arc;
  getOutput: () => JoystickOutput;
  destroy: () => void;
} {
  const radius = options.radius ?? 50;
  const knobRadius = options.knobRadius ?? 22;
  const baseAlpha = options.baseAlpha ?? 0.25;
  const { x, y } = options;

  const base = scene.add
    .circle(x, y, radius, 0xffffff, baseAlpha)
    .setDepth(100)
    .setScrollFactor(0);

  const knob = scene.add
    .circle(x, y, knobRadius, 0x00f0ff, 0.6)
    .setDepth(101)
    .setScrollFactor(0)
    .setInteractive({ draggable: false });

  let output: JoystickOutput = { x: 0, y: 0, direction: "idle" };
  let activePointer: number | null = null;

  const onDown = (pointer: import("phaser").Input.Pointer) => {
    if (activePointer !== null) return;
    const dist = Math.hypot(pointer.x - x, pointer.y - y);
    if (dist <= radius * 1.5) {
      activePointer = pointer.id;
    }
  };

  const onMove = (pointer: import("phaser").Input.Pointer) => {
    if (pointer.id !== activePointer || !pointer.isDown) return;
    const dx = pointer.x - x;
    const dy = pointer.y - y;
    const dist = Math.min(Math.hypot(dx, dy), radius);
    const angle = Math.atan2(dy, dx);

    const kx = x + Math.cos(angle) * dist;
    const ky = y + Math.sin(angle) * dist;
    knob.setPosition(kx, ky);

    const nx = (kx - x) / radius;
    const ny = (ky - y) / radius;

    let dir: JoystickOutput["direction"] = "idle";
    if (dist > radius * 0.3) {
      if (Math.abs(nx) > Math.abs(ny)) dir = nx > 0 ? "right" : "left";
      else dir = ny > 0 ? "down" : "up";
    }

    output = { x: nx, y: ny, direction: dir };
    options.onChange?.(output);
  };

  const onUp = (pointer: import("phaser").Input.Pointer) => {
    if (pointer.id !== activePointer) return;
    activePointer = null;
    knob.setPosition(x, y);
    output = { x: 0, y: 0, direction: "idle" };
    options.onChange?.(output);
  };

  scene.input.on("pointerdown", onDown);
  scene.input.on("pointermove", onMove);
  scene.input.on("pointerup", onUp);

  return {
    base,
    knob,
    getOutput: () => output,
    destroy: () => {
      scene.input.off("pointerdown", onDown);
      scene.input.off("pointermove", onMove);
      scene.input.off("pointerup", onUp);
      base.destroy();
      knob.destroy();
    },
  };
}

// ---------------------------------------------------------------------------
// Landscape Lock Hint
// ---------------------------------------------------------------------------

/** Returns true if device should rotate for better experience */
export function shouldShowRotateHint(): boolean {
  return isMobile() && isPortrait();
}
