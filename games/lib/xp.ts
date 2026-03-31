/**
 * XP system for games — instant server POST, localStorage as cache.
 * Prevents XP loss on tab close.
 */

import { getAccessToken } from "@/lib/auth";
import { apiBaseUrl } from "@/lib/publicEnv";

const XP_CACHE_KEY = "u2algo_games_xp";
const DAILY_LIMIT = 5000;

export const XP_TABLE = {
  block_master_complete: 50,
  block_master_perfect: 150,
  bollinger_storm_complete: 50,
  bollinger_storm_perfect: 150,
  market_pacman_complete: 75,
  trading_arena_complete: 75,
  predict_correct: 25,
  bot_bet_correct: 25,
  daily_login: 10,
  streak_bonus: 20,
  rooster_battle_win: 100,
  rooster_battle_loss: 25,
  rooster_create: 50,
  rooster_level_up: 75,
  swing_tycoon_complete: 75,
  swing_tycoon_perfect: 200,
  fibonacci_tower_complete: 75,
  fibonacci_tower_perfect: 200,
  tournament_win: 150,
  tutorial_complete: 50,
  challenge_complete: 25,
} as const;

type XPSource = keyof typeof XP_TABLE;

interface XPPendingEntry {
  id: string;
  source: XPSource;
  amount: number;
  timestamp: number;
}

interface XPCache {
  total: number;
  level: number;
  todayEarned: number;
  todayDate: string;
  pending: XPPendingEntry[];
}

/** Generate a unique idempotency key to prevent replay attacks */
function generateId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function loadCache(): XPCache {
  if (typeof window === "undefined") {
    return { total: 0, level: 1, todayEarned: 0, todayDate: today(), pending: [] };
  }
  try {
    const raw = localStorage.getItem(XP_CACHE_KEY);
    if (!raw) return { total: 0, level: 1, todayEarned: 0, todayDate: today(), pending: [] };
    const cache = JSON.parse(raw) as XPCache;
    // Reset daily counter if new day
    if (cache.todayDate !== today()) {
      cache.todayEarned = 0;
      cache.todayDate = today();
    }
    return cache;
  } catch {
    return { total: 0, level: 1, todayEarned: 0, todayDate: today(), pending: [] };
  }
}

function saveCache(cache: XPCache): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(XP_CACHE_KEY, JSON.stringify(cache));
}

/** Calculate level from total XP (100 XP per level, scaling) */
export function getLevelInfo(totalXP: number): { level: number; current: number; needed: number; progress: number } {
  const MAX_LEVEL = 999;
  let level = 1;
  let xpForNext = 100;
  let remaining = Math.max(0, totalXP);

  while (remaining >= xpForNext && level < MAX_LEVEL) {
    remaining -= xpForNext;
    level++;
    xpForNext = Math.floor(100 * (1 + (level - 1) * 0.15));
  }

  if (level >= MAX_LEVEL) {
    return { level: MAX_LEVEL, current: remaining, needed: 0, progress: 1 };
  }

  return {
    level,
    current: remaining,
    needed: xpForNext,
    progress: xpForNext > 0 ? remaining / xpForNext : 0,
  };
}

/** Get current XP state from cache */
export function getXPState(): { total: number; level: number; todayEarned: number; dailyLimit: number } {
  const cache = loadCache();
  const { level } = getLevelInfo(cache.total);
  return { total: cache.total, level, todayEarned: cache.todayEarned, dailyLimit: DAILY_LIMIT };
}

/** Add XP — posts to server immediately, caches locally as backup.
 *  Amount is derived from XP_TABLE (server-authoritative), never client-supplied. */
export async function addXP(source: XPSource): Promise<{ success: boolean; newTotal: number; xpAdded: number }> {
  const amount = XP_TABLE[source];
  if (!amount || amount <= 0) return { success: false, newTotal: loadCache().total, xpAdded: 0 };

  const cache = loadCache();

  // Daily limit check
  if (cache.todayDate !== today()) {
    cache.todayEarned = 0;
    cache.todayDate = today();
  }

  if (cache.todayEarned + amount > DAILY_LIMIT) {
    return { success: false, newTotal: cache.total, xpAdded: 0 };
  }

  const entryId = generateId();

  // Try server POST first — server is source of truth
  try {
    const token = getAccessToken();
    if (token) {
      const res = await fetch(`${apiBaseUrl()}/api/xp/add`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: entryId, source, amount, timestamp: Date.now() }),
        signal: AbortSignal.timeout(5_000),
      });

      if (res.ok) {
        const data = await res.json();
        // Server is source of truth — sync cache
        cache.total = data.totalXP ?? cache.total + amount;
        cache.todayEarned += amount;
        cache.level = getLevelInfo(cache.total).level;
        cache.pending = [];
        saveCache(cache);
        return { success: true, newTotal: cache.total, xpAdded: amount };
      }
    }

    // Server unreachable — optimistic local update + queue for retry
    cache.total += amount;
    cache.todayEarned += amount;
    cache.level = getLevelInfo(cache.total).level;
    cache.pending.push({ id: entryId, source, amount, timestamp: Date.now() });
    saveCache(cache);
    return { success: true, newTotal: cache.total, xpAdded: amount };
  } catch {
    cache.total += amount;
    cache.todayEarned += amount;
    cache.level = getLevelInfo(cache.total).level;
    cache.pending.push({ id: entryId, source, amount, timestamp: Date.now() });
    saveCache(cache);
    return { success: true, newTotal: cache.total, xpAdded: amount };
  }
}

let _xpFlushing = false;

/** Flush pending XP entries to server (call on page load / visibility change) */
export async function flushPendingXP(): Promise<void> {
  const cache = loadCache();
  if (cache.pending.length === 0) return;
  if (_xpFlushing) return;
  _xpFlushing = true;

  const token = getAccessToken();
  if (!token) { _xpFlushing = false; return; }

  try {
    // Each entry has a unique id for server-side deduplication
    const res = await fetch(`${apiBaseUrl()}/api/xp/sync`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        entries: cache.pending.map((e) => ({
          id: e.id,
          source: e.source,
          amount: e.amount,
          timestamp: e.timestamp,
        })),
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (res.ok) {
      const data = await res.json();
      cache.total = data.totalXP ?? cache.total;
      cache.level = getLevelInfo(cache.total).level;
      cache.pending = [];
      saveCache(cache);
    }
  } catch {
    // Will retry next time
  } finally {
    _xpFlushing = false;
  }
}
