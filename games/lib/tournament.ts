/**
 * Tournament System — daily & weekly competitions.
 * localStorage for client state, server sync for leaderboards.
 * u2Coin = sanal para (virtual currency) — NOT real money.
 */

import { getAccessToken } from "@/lib/auth";
import { apiBaseUrl } from "@/lib/publicEnv";
import type { GameId } from "@/lib/progression";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type TournamentType = "daily" | "weekly";
export type TournamentStatus = "upcoming" | "active" | "ended";

export interface Tournament {
  id: string;
  type: TournamentType;
  gameId: GameId | "any";
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  entryFee: number;
  prizePool: number;
  prizes: Array<{ rank: number; amount: number; badge?: string }>;
  maxParticipants: number;
  rules: string[];
}

export interface TournamentEntry {
  tournamentId: string;
  playerId: string;
  displayName: string;
  score: number;
  submittedAt: string;
  gameId: GameId;
}

export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  score: number;
  isMe: boolean;
  gameId?: GameId;
}

export interface TournamentState {
  joined: string[]; // tournament IDs
  scores: Record<string, number>; // tournamentId → best score
}

// ---------------------------------------------------------------------------
// Tournament Catalog (client-side for V1)
// ---------------------------------------------------------------------------

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

function weekStartUTC(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d.toISOString().slice(0, 10);
}

/** Generate current active tournaments */
export function getActiveTournaments(): Tournament[] {
  const today = todayUTC();
  const weekStart = weekStartUTC();
  const tomorrow = new Date();
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const weekEnd = new Date();
  const daysUntilSunday = weekEnd.getUTCDay() === 0 ? 0 : 7 - weekEnd.getUTCDay();
  weekEnd.setUTCDate(weekEnd.getUTCDate() + daysUntilSunday);

  return [
    {
      id: `daily-${today}`,
      type: "daily",
      gameId: "any",
      title: "Daily Challenge",
      description: "Submit your best score from any game. Highest score wins!",
      startsAt: `${today}T00:00:00Z`,
      endsAt: `${tomorrow.toISOString().slice(0, 10)}T00:00:00Z`,
      entryFee: 0,
      prizePool: 5000,
      prizes: [
        { rank: 1, amount: 3000, badge: "daily_champion" },
        { rank: 2, amount: 1500 },
        { rank: 3, amount: 500 },
      ],
      maxParticipants: 100,
      rules: [
        "Play any game — your best score counts",
        "Free entry — no u2Coin required",
        "Resets daily at 00:00 UTC",
        "Top 3 win u2Coin prizes (sanal para)",
      ],
    },
    {
      id: `weekly-${weekStart}`,
      type: "weekly",
      gameId: "any",
      title: "Weekly Marathon",
      description: "Play all week — cumulative score across all games!",
      startsAt: `${weekStart}T00:00:00Z`,
      endsAt: `${weekEnd.toISOString().slice(0, 10)}T00:00:00Z`,
      entryFee: 100,
      prizePool: 25000,
      prizes: [
        { rank: 1, amount: 15000, badge: "weekly_champion" },
        { rank: 2, amount: 6000 },
        { rank: 3, amount: 3000 },
        { rank: 4, amount: 1000 },
      ],
      maxParticipants: 50,
      rules: [
        "Play as many games as you want — all scores sum up",
        "Entry fee: 100 u2Coin (sanal para)",
        "Runs Monday to Sunday UTC",
        "Top 4 win u2Coin prizes (sanal para)",
      ],
    },
  ];
}

/** Get tournament status */
export function getTournamentStatus(t: Tournament): TournamentStatus {
  const now = new Date().toISOString();
  if (now < t.startsAt) return "upcoming";
  if (now > t.endsAt) return "ended";
  return "active";
}

/** Time remaining in human-readable format */
export function getTimeRemaining(endsAt: string): string {
  const diff = new Date(endsAt).getTime() - Date.now();
  if (diff <= 0) return "Ended";
  const hours = Math.floor(diff / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
  return `${hours}h ${mins}m`;
}

// ---------------------------------------------------------------------------
// Player State (localStorage)
// ---------------------------------------------------------------------------

const TOURNAMENT_KEY = "u2algo_tournament_state";

function loadState(): TournamentState {
  if (typeof window === "undefined") return { joined: [], scores: {} };
  try {
    const raw = localStorage.getItem(TOURNAMENT_KEY);
    return raw ? JSON.parse(raw) : { joined: [], scores: {} };
  } catch {
    return { joined: [], scores: {} };
  }
}

function saveState(state: TournamentState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOURNAMENT_KEY, JSON.stringify(state));
}

/** Check if player has joined a tournament */
export function hasJoined(tournamentId: string): boolean {
  return loadState().joined.includes(tournamentId);
}

/** Join a tournament — deducts entry fee atomically before recording join */
export async function joinTournament(
  tournamentId: string,
  entryFee: number,
  deductCoins?: (amount: number) => Promise<boolean>,
): Promise<{ success: boolean; message: string }> {
  const state = loadState();
  if (state.joined.includes(tournamentId)) {
    return { success: false, message: "Already joined." };
  }

  // Deduct entry fee if required
  if (entryFee > 0) {
    if (!deductCoins) return { success: false, message: "Payment method required." };
    const ok = await deductCoins(entryFee);
    if (!ok) return { success: false, message: "Failed to deduct entry fee." };
  }

  // Record join only after successful deduction
  state.joined.push(tournamentId);
  saveState(state);
  return { success: true, message: "Joined tournament!" };
}

/** Submit a score to a tournament */
export function submitTournamentScore(
  tournamentId: string,
  score: number,
  type: TournamentType,
): { success: boolean; newBest: boolean } {
  const state = loadState();
  if (!state.joined.includes(tournamentId)) {
    return { success: false, newBest: false };
  }

  const prev = state.scores[tournamentId] ?? 0;

  if (type === "daily") {
    // Daily: best score wins
    if (score > prev) {
      state.scores[tournamentId] = score;
      saveState(state);
      return { success: true, newBest: true };
    }
    return { success: true, newBest: false };
  } else {
    // Weekly: cumulative
    state.scores[tournamentId] = prev + score;
    saveState(state);
    return { success: true, newBest: true };
  }
}

/** Get player's score for a tournament */
export function getMyScore(tournamentId: string): number {
  return loadState().scores[tournamentId] ?? 0;
}

// ---------------------------------------------------------------------------
// Leaderboard (mock for V1 — server integration later)
// ---------------------------------------------------------------------------

/** Simple string hash for deterministic mock scores */
function hashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/** Generate mock leaderboard entries (deterministic per tournamentId) */
export function getMockLeaderboard(tournamentId: string, myScore: number): LeaderboardEntry[] {
  const names = [
    "CryptoWolf", "TradeHunter", "BullishBear", "MoonShot",
    "DiamondHands", "SwingKing", "FibMaster", "RSIGuru",
    "WaveRider", "OrderBlocker", "SmartMoney", "TrendSurfer",
  ];

  const seed = hashCode(tournamentId);
  const entries: LeaderboardEntry[] = names.map((name, i) => ({
    rank: 0,
    displayName: name,
    score: 200 + ((seed * (i + 7) * 13) % 1500),
    isMe: false,
  }));

  if (myScore > 0) {
    entries.push({ rank: 0, displayName: "You", score: myScore, isMe: true });
  }

  entries.sort((a, b) => b.score - a.score);
  entries.forEach((e, i) => { e.rank = i + 1; });
  return entries.slice(0, 10);
}
