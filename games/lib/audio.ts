/**
 * SoundManager — centralized WebAudio SFX for all games.
 * Module-level singleton. No external audio files — all synthesized.
 * Persists volume/mute to localStorage.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type SoundEffect =
  | "trade_open"
  | "trade_close"
  | "level_up"
  | "achievement_unlock"
  | "error"
  | "countdown"
  | "correct"
  | "wrong"
  | "coin"
  | "click";

interface AudioPrefs {
  volume: number; // 0-1
  muted: boolean;
}

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

const PREFS_KEY = "u2algo_audio_prefs";

function loadPrefs(): AudioPrefs {
  if (typeof window === "undefined") return { volume: 0.5, muted: false };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? JSON.parse(raw) : { volume: 0.5, muted: false };
  } catch {
    return { volume: 0.5, muted: false };
  }
}

function savePrefs(prefs: AudioPrefs): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

// ---------------------------------------------------------------------------
// SoundManager
// ---------------------------------------------------------------------------

class SoundManager {
  private ctx: AudioContext | null = null;
  private prefs: AudioPrefs;
  private listeners: Set<() => void> = new Set();
  private unlocked = false;

  constructor() {
    this.prefs = loadPrefs();
  }

  private getCtx(): AudioContext | null {
    if (!this.ctx && typeof AudioContext !== "undefined") {
      this.ctx = new AudioContext();
    }
    if (this.ctx?.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  /**
   * Unlock audio on iOS/Android — must be called from a user gesture handler.
   * Creates AudioContext + resumes it within user interaction context.
   * Safe to call multiple times (idempotent).
   */
  unlock(): void {
    if (this.unlocked) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    // Play a silent buffer to unlock the AudioContext
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
    this.unlocked = true;
  }

  get isUnlocked(): boolean { return this.unlocked; }

  private vol(): number {
    return this.prefs.muted ? 0 : this.prefs.volume;
  }

  // -- Public API --

  get volume(): number { return this.prefs.volume; }
  get muted(): boolean { return this.prefs.muted; }

  setVolume(v: number): void {
    this.prefs.volume = Math.max(0, Math.min(1, v));
    savePrefs(this.prefs);
    this.notify();
  }

  toggleMute(): boolean {
    this.prefs.muted = !this.prefs.muted;
    savePrefs(this.prefs);
    this.notify();
    return this.prefs.muted;
  }

  /** Subscribe to mute/volume changes */
  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  play(effect: SoundEffect): void {
    const v = this.vol();
    if (v === 0) return;
    const ctx = this.getCtx();
    if (!ctx) return;

    switch (effect) {
      case "trade_open": this.playTone(ctx, "sine", 660, 1320, 0.08, v * 0.12); break;
      case "trade_close": this.playTone(ctx, "sine", 880, 440, 0.12, v * 0.1); break;
      case "correct": this.playChord(ctx, [523, 659, 784], v * 0.1); break;
      case "wrong": this.playTone(ctx, "sawtooth", 200, 80, 0.3, v * 0.1); break;
      case "level_up": this.playChord(ctx, [523, 659, 784, 1047], v * 0.12); break;
      case "achievement_unlock": this.playChord(ctx, [440, 554, 659, 880], v * 0.1); break;
      case "error": this.playTone(ctx, "square", 150, 80, 0.2, v * 0.08); break;
      case "countdown": this.playTone(ctx, "sine", 880, 880, 0.05, v * 0.06); break;
      case "coin": this.playCoin(ctx, v * 0.12); break;
      case "click": this.playTone(ctx, "sine", 1000, 1200, 0.04, v * 0.05); break;
    }
  }

  // -- Synthesizers --

  private playTone(
    ctx: AudioContext, type: OscillatorType,
    freqStart: number, freqEnd: number, dur: number, vol: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), ctx.currentTime + dur * 0.85);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + dur);
  }

  private playChord(ctx: AudioContext, freqs: number[], vol: number): void {
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = "sine"; osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.08;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.start(t); osc.stop(t + 0.15);
    });
  }

  private playCoin(ctx: AudioContext, vol: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.1);
  }
}

// Module-level singleton
export const soundManager = new SoundManager();

// Auto-unlock on first user interaction (iOS/Android autoplay policy)
if (typeof window !== "undefined") {
  const autoUnlock = () => {
    soundManager.unlock();
    window.removeEventListener("click", autoUnlock);
    window.removeEventListener("touchstart", autoUnlock);
    window.removeEventListener("keydown", autoUnlock);
  };
  window.addEventListener("click", autoUnlock, { once: true });
  window.addEventListener("touchstart", autoUnlock, { once: true });
  window.addEventListener("keydown", autoUnlock, { once: true });
}
