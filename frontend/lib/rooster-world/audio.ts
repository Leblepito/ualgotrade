// ============================================================
// ROOSTER WORLD — AUDIO SYSTEM (Placeholder)
// Sound IDs mapped to future audio files
// Currently logs to console; replace with Howler.js or Web Audio API later
// ============================================================

export type SoundId =
  | "footstep"
  | "footstep_run"
  | "attack_hit"
  | "attack_miss"
  | "dodge_whoosh"
  | "defend_block"
  | "hurt"
  | "level_up"
  | "coin_collect"
  | "xp_gain"
  | "npc_greeting"
  | "shop_buy"
  | "shop_sell"
  | "quest_complete"
  | "quest_accept"
  | "crowd_cheer"
  | "crowd_boo"
  | "ambient_nature"
  | "ambient_market"
  | "ambient_forge"
  | "ambient_temple"
  | "ambient_arena"
  | "chat_message"
  | "chat_whisper"
  | "emote_crow"
  | "emote_dance"
  | "breed_success"
  | "egg_hatch"
  | "clan_war_start"
  | "victory_fanfare"
  | "defeat_sad"
  | "ui_click"
  | "ui_hover"
  | "ui_open"
  | "ui_close";

// Placeholder audio paths (future: public/audio/rooster-world/)
const SOUND_PATHS: Partial<Record<SoundId, string>> = {
  footstep: "/audio/rooster-world/footstep.mp3",
  attack_hit: "/audio/rooster-world/attack-hit.mp3",
  dodge_whoosh: "/audio/rooster-world/dodge-whoosh.mp3",
  level_up: "/audio/rooster-world/level-up.mp3",
  coin_collect: "/audio/rooster-world/coin-collect.mp3",
  victory_fanfare: "/audio/rooster-world/victory.mp3",
  emote_crow: "/audio/rooster-world/crow.mp3",
};

// Volume presets per sound category
const VOLUME_MAP: Partial<Record<SoundId, number>> = {
  footstep: 0.2,
  footstep_run: 0.3,
  attack_hit: 0.6,
  level_up: 0.8,
  ambient_nature: 0.15,
  ambient_market: 0.15,
  ui_click: 0.3,
  ui_hover: 0.1,
};

let audioEnabled = false;

export function enableAudio(): void {
  audioEnabled = true;
}

export function disableAudio(): void {
  audioEnabled = false;
}

export function isAudioEnabled(): boolean {
  return audioEnabled;
}

/**
 * Play a sound effect.
 * Currently a placeholder — logs to console in development.
 * Replace with Web Audio API or Howler.js when audio files are ready.
 */
export function playSound(soundId: SoundId, options?: { volume?: number; loop?: boolean }): void {
  if (!audioEnabled) return;

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const path = SOUND_PATHS[soundId];
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const volume = options?.volume ?? VOLUME_MAP[soundId] ?? 0.5;

  if (process.env.NODE_ENV === "development") {
    // Dev: silent log for debugging
    // console.debug(`[Audio] ${soundId} vol=${volume} path=${path ?? "no-file"}`);
  }

  // Future: actual audio playback
  // const audio = new Audio(path);
  // audio.volume = volume;
  // audio.loop = options?.loop ?? false;
  // audio.play().catch(() => {});
}

/**
 * Stop a looping sound.
 * Placeholder for future implementation.
 */
export function stopSound(_soundId: SoundId): void {
  // Future: track active audio elements and stop them
}

/**
 * Set master volume (0-1).
 * Placeholder for future implementation.
 */
export function setMasterVolume(_volume: number): void {
  // Future: scale all active sounds
}
