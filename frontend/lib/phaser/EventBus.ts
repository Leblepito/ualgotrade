/**
 * EventBus — Singleton event emitter for React ↔ Phaser communication.
 * Type-safe event map with on/off/emit/once pattern.
 */

import Phaser from "phaser";

/** Type-safe event map for all game events */
export interface GameEventMap {
  "scene-ready": Phaser.Scene;
  "score-update": { score: number; streak: number };
  "game-over": { score: number; xp: number; correct: number; total: number };
  "xp-earned": { amount: number; source: string };
  "pause-toggle": { paused: boolean };
  "timer-update": { timeLeft: number };
}

type EventKey = keyof GameEventMap;

class GameEventBus extends Phaser.Events.EventEmitter {
  private static instance: GameEventBus;

  private constructor() {
    super();
  }

  /** Get singleton instance */
  static getInstance(): GameEventBus {
    if (!GameEventBus.instance) {
      GameEventBus.instance = new GameEventBus();
    }
    return GameEventBus.instance;
  }

  /** Type-safe event listener */
  typedOn<K extends EventKey>(event: K, fn: (data: GameEventMap[K]) => void, context?: unknown): this {
    return this.on(event, fn, context);
  }

  /** Type-safe one-time listener */
  typedOnce<K extends EventKey>(event: K, fn: (data: GameEventMap[K]) => void, context?: unknown): this {
    return this.once(event, fn, context);
  }

  /** Type-safe event emission */
  typedEmit<K extends EventKey>(event: K, data: GameEventMap[K]): boolean {
    return this.emit(event, data);
  }

  /** Type-safe remove listener */
  typedOff<K extends EventKey>(event: K, fn?: (data: GameEventMap[K]) => void, context?: unknown): this {
    return this.off(event, fn, context);
  }

  /** Remove all listeners — call on component unmount */
  cleanup(): void {
    this.removeAllListeners();
  }
}

/** Singleton event bus instance */
export const EventBus = GameEventBus.getInstance();
