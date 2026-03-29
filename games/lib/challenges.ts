/**
 * Weekly Challenge System — resets every Monday at 00:00 UTC+7 (Phuket).
 * Tracks progress toward 4 challenge goals.
 * u2Coin = sanal para (virtual currency) — NOT real money.
 */

import {
  getProgression,
  getUniqueGamesPlayed,
  type PlayerProgression,
} from "@/lib/progression";
import { getXPState } from "@/lib/xp";
import { hasJoined, getActiveTournaments } from "@/lib/tournament";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Challenge {
  id: string;
  title: string;
  description: string;
  icon: string;
  reward: number; // u2Coin
  target: number;
  getProgress: () => number;
}

export interface ChallengeState {
  weekStart: string; // ISO date of Monday
  claimed: string[]; // challenge IDs already claimed this week
}

// ---------------------------------------------------------------------------
// Week calculation (UTC+7 Phuket time)
// ---------------------------------------------------------------------------

function getPhuketDate(): Date {
  const now = new Date();
  // UTC+7
  return new Date(now.getTime() + 7 * 3600_000);
}

function getWeekStartPhuket(): string {
  const d = getPhuketDate();
  const day = d.getUTCDay();
  const diff = day === 0 ? 6 : day - 1; // Monday = 0
  d.setUTCDate(d.getUTCDate() - diff);
  return d.toISOString().slice(0, 10);
}

export function getWeekEndPhuket(): Date {
  const phuketOffsetMs = 7 * 3600_000;
  const phuketNow = new Date(Date.now() + phuketOffsetMs);
  const day = phuketNow.getUTCDay();
  const daysToSunday = day === 0 ? 0 : 7 - day;
  const phuketEnd = new Date(phuketNow);
  phuketEnd.setUTCDate(phuketNow.getUTCDate() + daysToSunday);
  phuketEnd.setUTCHours(23, 59, 59, 999);
  // Convert Phuket-shifted UTC back to real UTC (subtract offset once)
  return new Date(phuketEnd.getTime() - phuketOffsetMs);
}

// ---------------------------------------------------------------------------
// Challenge Definitions
// ---------------------------------------------------------------------------

export function getWeeklyChallenges(): Challenge[] {
  return [
    {
      id: "play_5_games",
      title: "Game Explorer",
      description: "Play 5 different games this week",
      icon: "🎮",
      reward: 100,
      target: 5,
      getProgress: () => getUniqueGamesPlayed(),
    },
    {
      id: "earn_500xp_today",
      title: "XP Grinder",
      description: "Earn 500 XP today",
      icon: "⭐",
      reward: 200,
      target: 500,
      getProgress: () => getXPState().todayEarned,
    },
    {
      id: "join_3_tournaments",
      title: "Tournament Warrior",
      description: "Join both tournaments this week",
      icon: "🏆",
      reward: 150,
      target: 2,
      getProgress: () => {
        const tournaments = getActiveTournaments();
        return tournaments.filter((t) => hasJoined(t.id)).length;
      },
    },
    {
      id: "fib_tower_7",
      title: "Fibonacci Master",
      description: "Reach floor 7+ in Fibonacci Tower",
      icon: "🗼",
      reward: 100,
      target: 7,
      getProgress: () => {
        const prog = getProgression();
        // highScore in fibonacci_tower represents tower height * 100 + bonuses
        // A score of 700+ means at least 7 correct answers
        return Math.min(Math.floor((prog.gamesStats.fibonacci_tower?.highScore ?? 0) / 100), 10);
      },
    },
  ];
}

// ---------------------------------------------------------------------------
// State (localStorage)
// ---------------------------------------------------------------------------

const CHALLENGE_KEY = "u2algo_weekly_challenges";

function loadState(): ChallengeState {
  if (typeof window === "undefined") return { weekStart: getWeekStartPhuket(), claimed: [] };
  try {
    const raw = localStorage.getItem(CHALLENGE_KEY);
    if (!raw) return { weekStart: getWeekStartPhuket(), claimed: [] };
    const state = JSON.parse(raw) as ChallengeState;
    // Reset if new week
    const currentWeek = getWeekStartPhuket();
    if (state.weekStart !== currentWeek) {
      return { weekStart: currentWeek, claimed: [] };
    }
    return state;
  } catch {
    return { weekStart: getWeekStartPhuket(), claimed: [] };
  }
}

function saveState(state: ChallengeState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(CHALLENGE_KEY, JSON.stringify(state));
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export interface ChallengeWithProgress extends Challenge {
  progress: number;
  completed: boolean;
  claimed: boolean;
}

/** Get all challenges with current progress */
export function getChallengesWithProgress(): ChallengeWithProgress[] {
  const state = loadState();
  const challenges = getWeeklyChallenges();

  return challenges.map((c) => {
    const progress = c.getProgress();
    return {
      ...c,
      progress: Math.min(progress, c.target),
      completed: progress >= c.target,
      claimed: state.claimed.includes(c.id),
    };
  });
}

/** Claim a completed challenge reward */
export function claimChallenge(challengeId: string): { success: boolean; reward: number } {
  const state = loadState();
  if (state.claimed.includes(challengeId)) {
    return { success: false, reward: 0 };
  }

  const challenges = getWeeklyChallenges();
  const challenge = challenges.find((c) => c.id === challengeId);
  if (!challenge) return { success: false, reward: 0 };

  const progress = challenge.getProgress();
  if (progress < challenge.target) return { success: false, reward: 0 };

  state.claimed.push(challengeId);
  saveState(state);
  return { success: true, reward: challenge.reward };
}

/** Get time remaining until week reset */
export function getWeekTimeRemaining(): string {
  const end = getWeekEndPhuket();
  const diff = end.getTime() - Date.now();
  if (diff <= 0) return "Resetting...";
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  if (days > 0) return `${days}d ${hours}h`;
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  return `${hours}h ${mins}m`;
}
