/**
 * EventBus — Lightweight event emitter for React ↔ Phaser communication.
 * SSR-safe: no Phaser dependency at module level.
 */

/** Type-safe event map for all game events */
export interface GameEventMap {
  "scene-ready": unknown;
  "score-update": { score: number; streak: number };
  "game-over": { score: number; xp: number; correct: number; total: number };
  "xp-earned": { amount: number; source: string };
  "pause-toggle": { paused: boolean };
  "timer-update": { timeLeft: number };
}

type EventKey = keyof GameEventMap;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Listener = (...args: any[]) => void;

class GameEventBus {
  private static instance: GameEventBus;
  private listeners = new Map<string, Set<Listener>>();

  private constructor() {}

  static getInstance(): GameEventBus {
    if (!GameEventBus.instance) {
      GameEventBus.instance = new GameEventBus();
    }
    return GameEventBus.instance;
  }

  typedOn<K extends EventKey>(event: K, fn: (data: GameEventMap[K]) => void): this {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(fn as Listener);
    return this;
  }

  typedOnce<K extends EventKey>(event: K, fn: (data: GameEventMap[K]) => void): this {
    const wrapped = (data: GameEventMap[K]) => {
      this.typedOff(event, wrapped);
      fn(data);
    };
    return this.typedOn(event, wrapped);
  }

  typedEmit<K extends EventKey>(event: K, data: GameEventMap[K]): boolean {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return false;
    for (const fn of set) fn(data);
    return true;
  }

  typedOff<K extends EventKey>(event: K, fn?: (data: GameEventMap[K]) => void): this {
    if (!fn) {
      this.listeners.delete(event);
    } else {
      this.listeners.get(event)?.delete(fn as Listener);
    }
    return this;
  }

  /** Phaser-compatible aliases */
  on(event: string, fn: Listener): this { return this.typedOn(event as EventKey, fn as never); }
  off(event: string, fn?: Listener): this { return this.typedOff(event as EventKey, fn as never); }
  emit(event: string, ...args: unknown[]): boolean { return this.typedEmit(event as EventKey, args[0] as never); }
  once(event: string, fn: Listener): this { return this.typedOnce(event as EventKey, fn as never); }

  cleanup(): void {
    this.listeners.clear();
  }
}

/** Singleton event bus instance */
export const EventBus = GameEventBus.getInstance();
