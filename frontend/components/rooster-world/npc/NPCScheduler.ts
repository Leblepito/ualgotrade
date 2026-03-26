// ============================================================
// NPCScheduler — Game time & NPC schedule management
// Game time runs at 12x speed: 1 real hour = 12 game hours
// Full game day = 2 real hours
// ============================================================

import { getNPCById } from "@/lib/rooster-world/npcs";
import type { NPCScheduleEntry } from "@/lib/rooster-world/npcs";

// -------------------------------------------------------
// Game Time
// -------------------------------------------------------

const GAME_MS_PER_DAY = 2 * 60 * 60 * 1000; // 2 real hours = 1 game day

export interface GameTime {
  hour: number;
  minute: number;
  dayProgress: number; // 0-1
  isDay: boolean;
}

export function getGameTime(): GameTime {
  const now = Date.now();
  const dayProgress = (now % GAME_MS_PER_DAY) / GAME_MS_PER_DAY;
  const totalMinutes = Math.floor(dayProgress * 24 * 60);
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  const isDay = hour >= 6 && hour < 18;
  return { hour, minute, dayProgress, isDay };
}

export function formatGameTime(time: GameTime): string {
  const h = String(time.hour).padStart(2, "0");
  const m = String(time.minute).padStart(2, "0");
  return `${h}:${m}`;
}

// -------------------------------------------------------
// NPC Position from Schedule
// -------------------------------------------------------

function getActiveScheduleEntry(schedule: NPCScheduleEntry[], hour: number): NPCScheduleEntry | null {
  if (schedule.length === 0) return null;

  // Find the latest entry whose hour <= current hour
  let best: NPCScheduleEntry | null = null;
  for (const entry of schedule) {
    if (entry.hour <= hour) {
      if (!best || entry.hour > best.hour) {
        best = entry;
      }
    }
  }

  // If no entry found (hour is before the first schedule entry), wrap to last entry of previous day
  if (!best) {
    let latest: NPCScheduleEntry | null = null;
    for (const entry of schedule) {
      if (!latest || entry.hour > latest.hour) {
        latest = entry;
      }
    }
    best = latest;
  }

  return best;
}

export function getNPCPosition(npcId: string, hour: number): [number, number, number] | null {
  const npc = getNPCById(npcId);
  if (!npc) return null;

  const entry = getActiveScheduleEntry(npc.schedule, hour);
  if (!entry) return npc.position;

  // "retire" action means NPC is sleeping — return null
  if (entry.action === "retire") return null;

  return entry.position;
}

// -------------------------------------------------------
// Shop Open Hours
// -------------------------------------------------------

const SHOP_HOURS: Record<string, [number, number]> = {
  sensei_tanaka: [6, 18],
  madame_mei: [18, 6], // overnight — wraps around midnight
  master_kang: [8, 20],
  nurse_hana: [0, 24], // always open
  farmer_park: [5, 17],
  sage_ryuu: [18, 6], // overnight
  arena_suriya: [8, 22],
};

export function isShopOpen(npcId: string, hour: number): boolean {
  const hours = SHOP_HOURS[npcId];
  if (!hours) return false;

  const [open, close] = hours;

  // 24-hour shop
  if (open === 0 && close === 24) return true;

  // Normal range (e.g., 8-20)
  if (open < close) return hour >= open && hour < close;

  // Overnight range (e.g., 18-6 → open from 18 to midnight, and midnight to 6)
  return hour >= open || hour < close;
}

// -------------------------------------------------------
// NPC Greetings (time + relation based)
// -------------------------------------------------------

export function getNPCGreeting(npcId: string, hour: number, relationLevel: number): string {
  const npc = getNPCById(npcId);
  if (!npc) return "...";

  // Time-based prefix
  let timeGreeting: string;
  if (hour >= 6 && hour < 12) {
    timeGreeting = "Good morning!";
  } else if (hour >= 12 && hour < 17) {
    timeGreeting = "Good afternoon.";
  } else if (hour >= 17 && hour < 22) {
    timeGreeting = "Good evening.";
  } else {
    timeGreeting = "This late? You should rest...";
  }

  // Relation-based suffix
  if (relationLevel >= 2) {
    return `${timeGreeting} Ah, my dear friend! I have something special for you today.`;
  }
  if (relationLevel >= 1) {
    return `${timeGreeting} Welcome back! Always good to see a familiar face.`;
  }

  // Level 0 — formal, use NPC's default greeting
  return `${timeGreeting} ${npc.greeting}`;
}
