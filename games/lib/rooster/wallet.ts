/**
 * @file games/lib/rooster/wallet.ts
 * Bet placement and claim helpers for Rooster Arena battles.
 *
 * All API calls are fire-and-queue: if the server is unreachable the action
 * is saved in localStorage and flushed on the next successful connection.
 * Call initBetFlush() from a useEffect to start the background flush loop.
 */

import { getAccessToken } from "@/lib/auth";
import { apiBaseUrl } from "@/lib/publicEnv";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface PendingBetAction {
  type: "place" | "claim";
  amount: number;
  timestamp: number;
}

// ---------------------------------------------------------------------------
// localStorage helpers
// ---------------------------------------------------------------------------

const PENDING_KEY = "u2algo_pending_bets";

function loadPending(): PendingBetAction[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingBetAction[]) : [];
  } catch {
    return [];
  }
}

function savePending(actions: PendingBetAction[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(actions));
  } catch {
    // Storage full or unavailable — discard silently
  }
}

// ---------------------------------------------------------------------------
// Core API helper
// ---------------------------------------------------------------------------

async function betApiCall(
  path: string,
  body: Record<string, unknown>
): Promise<boolean> {
  const token = getAccessToken();
  if (!token) return false;
  try {
    const res = await fetch(`${apiBaseUrl()}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Deducts `amount` coins from the user's wallet as a battle bet.
 * If the server is unreachable the action is queued for later flush.
 *
 * @param amount The number of u2Coins to wager.
 * @returns `true` if the server accepted the bet, `false` if it was queued.
 */
export async function placeBattleBet(amount: number): Promise<boolean> {
  if (amount <= 0) return true;
  const ok = await betApiCall("/api/wallet/bet/place", { amount, game: "rooster-arena" });
  if (!ok) {
    const pending = loadPending();
    pending.push({ type: "place", amount, timestamp: Date.now() });
    savePending(pending);
  }
  return ok;
}

/**
 * Credits `amount` coins (win payout) to the user's wallet.
 * If the server is unreachable the action is queued for later flush.
 *
 * @param amount The number of u2Coins to credit.
 * @returns `true` if the server accepted the claim, `false` if it was queued.
 */
export async function claimBattleWin(amount: number): Promise<boolean> {
  if (amount <= 0) return true;
  const ok = await betApiCall("/api/wallet/bet/claim", { amount, game: "rooster-arena" });
  if (!ok) {
    const pending = loadPending();
    pending.push({ type: "claim", amount, timestamp: Date.now() });
    savePending(pending);
  }
  return ok;
}

let _flushing = false;

/**
 * Attempts to flush all queued bet actions to the server.
 * Successful entries are removed; failed entries remain for the next flush.
 * Guarded by a lock to prevent concurrent flushes from losing pending entries.
 */
export async function flushPendingBets(): Promise<void> {
  if (typeof window === "undefined") return;
  if (_flushing) return;
  _flushing = true;

  try {
    const pending = loadPending();
    if (pending.length === 0) return;

    const token = getAccessToken();
    if (!token) return;

    const remaining: PendingBetAction[] = [];

    for (const action of pending) {
      const path =
        action.type === "place"
          ? "/api/wallet/bet/place"
          : "/api/wallet/bet/claim";
      const ok = await betApiCall(path, {
        amount: action.amount,
        game: "rooster-arena",
        originalTimestamp: action.timestamp,
      });
      if (!ok) remaining.push(action);
    }

    savePending(remaining);
  } finally {
    _flushing = false;
  }
}

// ---------------------------------------------------------------------------
// Lazy flush initializer
// ---------------------------------------------------------------------------

let _flushInitialized = false;

/**
 * Registers a flush on page visibility restore and a periodic 60s interval.
 * Call once from a useEffect. Safe to call multiple times — idempotent.
 */
export function initBetFlush(): void {
  if (typeof window === "undefined" || _flushInitialized) return;
  _flushInitialized = true;

  // Flush immediately on init
  void flushPendingBets();

  // Flush when tab becomes visible again
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void flushPendingBets();
  });

  // Periodic flush every 60 s
  setInterval(() => void flushPendingBets(), 60_000);
}
