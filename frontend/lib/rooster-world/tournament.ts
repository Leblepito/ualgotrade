// ============================================================
// ROOSTER WORLD — TOURNAMENT SYSTEM
// Bracket generation, advancement, prize distribution, mock data
// ============================================================

// ============================================================
// TYPES
// ============================================================

export type BracketSize = 8 | 16 | 32;

export interface TournamentParticipant {
  userId: string;
  name: string;
  breed: string;
  level: number;
  elo: number;
  /** Seeding rank (1 = top seed). Assigned during bracket generation. */
  seed: number;
}

export interface BracketMatch {
  id: string;
  round: number;
  /** Position of this match within the round (0-indexed). */
  matchIndex: number;
  /** userId of player 1, or null if the slot is a bye/TBD. */
  player1: string | null;
  /** userId of player 2, or null if the slot is a bye/TBD. */
  player2: string | null;
  winner: string | null;
  status: "pending" | "active" | "completed";
}

export interface Tournament {
  id: string;
  name: string;
  bracketSize: BracketSize;
  /** Entry fee in u2coin (virtual currency). */
  entryFee: number;
  /** Total prize pool accumulated from entry fees. */
  prizePool: number;
  status: "lobby" | "active" | "completed";
  participants: TournamentParticipant[];
  bracket: BracketMatch[];
  currentRound: number;
  maxRound: number;
  /** ISO 8601 timestamp for when the tournament starts (or started). */
  startTime: string;
}

export interface PrizeDistribution {
  first: number;
  second: number;
  /** Each of the two third-place finishers receives this amount. */
  thirdFourth: number;
  /** Remaining pool after prizes (platform fee or reserve). */
  platformCut: number;
}

// ============================================================
// HELPERS
// ============================================================

/** Generate a simple pseudo-unique ID. Not crypto-secure — for client use only. */
function genId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Returns the number of rounds required for a given bracket size.
 * log2(8) = 3, log2(16) = 4, log2(32) = 5
 */
function roundsForSize(bracketSize: BracketSize): number {
  return Math.log2(bracketSize);
}

// ============================================================
// BRACKET GENERATION
// ============================================================

/**
 * Seed participants by ELO descending, then pair them using
 * standard tournament seeding (seed 1 vs seed N, seed 2 vs seed N-1, etc.)
 * to ensure top seeds don't meet until the finals.
 *
 * If the participant count is less than bracketSize, the remaining
 * slots are filled with "bye" (null) entries. A bye automatically
 * advances the paired participant to the next round.
 *
 * @param participants - List of participants (will be sorted by ELO)
 * @returns Seeded and paired BracketMatch[] for round 1 only
 */
export function generateBracket(
  participants: TournamentParticipant[]
): BracketMatch[] {
  const size = participants.length as BracketSize;
  const maxSize = nextValidSize(size);

  // Sort by ELO descending and assign seeds
  const seeded = [...participants]
    .sort((a, b) => b.elo - a.elo)
    .map((p, i) => ({ ...p, seed: i + 1 }));

  // Pad to bracket size with null (byes)
  const slots: (TournamentParticipant | null)[] = [...seeded];
  while (slots.length < maxSize) slots.push(null);

  // Standard bracket pairing: 1 vs N, 2 vs N-1, ...
  const matches: BracketMatch[] = [];
  const half = maxSize / 2;

  for (let i = 0; i < half; i++) {
    const p1 = slots[i];
    const p2 = slots[maxSize - 1 - i];
    matches.push({
      id: genId("match"),
      round: 1,
      matchIndex: i,
      player1: p1?.userId ?? null,
      player2: p2?.userId ?? null,
      winner: null,
      // Auto-complete bye matches
      status: p1 === null || p2 === null ? "completed" : "pending",
    });
  }

  // Auto-advance byes
  for (const match of matches) {
    if (match.status === "completed" && match.winner === null) {
      match.winner = match.player1 ?? match.player2;
    }
  }

  return matches;
}

/**
 * Returns the smallest valid BracketSize (8 | 16 | 32) that is >= count.
 */
function nextValidSize(count: number): BracketSize {
  if (count <= 8) return 8;
  if (count <= 16) return 16;
  return 32;
}

// ============================================================
// TOURNAMENT FACTORY
// ============================================================

/**
 * Create a new tournament in "lobby" status.
 * The bracket is empty until enough participants join and the tournament starts.
 *
 * @param name        - Display name of the tournament
 * @param bracketSize - 8, 16, or 32
 * @param entryFee    - u2coin cost to enter (virtual)
 * @returns New Tournament object
 */
export function createTournament(
  name: string,
  bracketSize: BracketSize,
  entryFee: number
): Tournament {
  const maxRound = roundsForSize(bracketSize);

  return {
    id: genId("tournament"),
    name,
    bracketSize,
    entryFee,
    prizePool: 0,
    status: "lobby",
    participants: [],
    bracket: [],
    currentRound: 0,
    maxRound,
    startTime: new Date(Date.now() + 15 * 60 * 1000).toISOString(), // starts in 15 min
  };
}

/**
 * Add a participant to a lobby-status tournament.
 * Collects the entry fee and adds it to the prize pool.
 *
 * @throws Error if tournament is not in lobby status or is full.
 */
export function joinTournament(
  tournament: Tournament,
  participant: Omit<TournamentParticipant, "seed">
): Tournament {
  if (tournament.status !== "lobby") {
    throw new Error("Cannot join a tournament that is not in lobby status.");
  }
  if (tournament.participants.length >= tournament.bracketSize) {
    throw new Error("Tournament is full.");
  }
  if (tournament.participants.some((p) => p.userId === participant.userId)) {
    throw new Error("Already registered in this tournament.");
  }

  const newParticipant: TournamentParticipant = { ...participant, seed: 0 };

  return {
    ...tournament,
    participants: [...tournament.participants, newParticipant],
    prizePool: tournament.prizePool + tournament.entryFee,
  };
}

/**
 * Start a tournament: move from lobby → active and generate the full bracket.
 *
 * @throws Error if the tournament is not in lobby status.
 */
export function startTournament(tournament: Tournament): Tournament {
  if (tournament.status !== "lobby") {
    throw new Error("Tournament is not in lobby status.");
  }
  if (tournament.participants.length < 2) {
    throw new Error("Need at least 2 participants to start.");
  }

  const bracket = generateBracket(tournament.participants);

  // Sync seeding back to participants list
  const seededParticipants = tournament.participants.map((p) => {
    const _match = bracket.find((m) => m.player1 === p.userId || m.player2 === p.userId);
    const seededP = tournament.participants
      .sort((a, b) => b.elo - a.elo)
      .findIndex((x) => x.userId === p.userId);
    return { ...p, seed: seededP + 1 };
  });

  return {
    ...tournament,
    status: "active",
    participants: seededParticipants,
    bracket,
    currentRound: 1,
    startTime: new Date().toISOString(),
  };
}

// ============================================================
// ADVANCE WINNER
// ============================================================

/**
 * Record a match result and advance the winner to the next round.
 *
 * Steps:
 * 1. Mark the completed match with the winner.
 * 2. Check if all matches in currentRound are completed.
 * 3. If so, generate next-round matches from winners.
 * 4. Increment currentRound. If maxRound reached, set status to "completed".
 *
 * @param tournament - Current tournament state
 * @param matchId    - The match that just concluded
 * @param winnerId   - userId of the winner
 * @returns Updated Tournament with new bracket state
 */
export function advanceWinner(
  tournament: Tournament,
  matchId: string,
  winnerId: string
): Tournament {
  if (tournament.status !== "active") {
    throw new Error("Tournament is not active.");
  }

  // Mark the match complete
  const updatedBracket = tournament.bracket.map((m) =>
    m.id === matchId ? { ...m, winner: winnerId, status: "completed" as const } : m
  );

  const currentRoundMatches = updatedBracket.filter(
    (m) => m.round === tournament.currentRound
  );
  const allDone = currentRoundMatches.every((m) => m.status === "completed");

  if (!allDone) {
    return { ...tournament, bracket: updatedBracket };
  }

  // All matches in this round done — check if final
  const nextRound = tournament.currentRound + 1;
  if (nextRound > tournament.maxRound) {
    return {
      ...tournament,
      bracket: updatedBracket,
      status: "completed",
    };
  }

  // Generate next round matches from current round winners
  const winners = currentRoundMatches.map((m) => m.winner!);
  const nextMatches: BracketMatch[] = [];

  for (let i = 0; i < winners.length; i += 2) {
    const p1 = winners[i] ?? null;
    const p2 = winners[i + 1] ?? null;
    nextMatches.push({
      id: genId("match"),
      round: nextRound,
      matchIndex: i / 2,
      player1: p1,
      player2: p2,
      winner: p1 && !p2 ? p1 : null, // auto-advance if bye
      status: !p1 || !p2 ? "completed" : "pending",
    });
  }

  return {
    ...tournament,
    bracket: [...updatedBracket, ...nextMatches],
    currentRound: nextRound,
  };
}

// ============================================================
// PRIZE DISTRIBUTION
// ============================================================

/**
 * Split the prize pool according to standard tournament payout:
 *   1st place:  50%
 *   2nd place:  25%
 *   3rd/4th:    12.5% each
 *   Platform:   0% (all to players; platform takes entry cut separately)
 *
 * For small tournaments (< 4 players), the third/fourth prize is 0.
 */
export function calculatePrizes(prizePool: number): PrizeDistribution {
  const first = Math.floor(prizePool * 0.5);
  const second = Math.floor(prizePool * 0.25);
  const thirdFourth = Math.floor(prizePool * 0.125);
  const platformCut = prizePool - first - second - thirdFourth * 2;

  return {
    first,
    second,
    thirdFourth,
    platformCut: Math.max(0, platformCut),
  };
}

// ============================================================
// CURRENT ROUND MATCHES
// ============================================================

/**
 * Returns all matches in the tournament's current active round.
 * Only returns matches that are "pending" or "active" (not yet completed).
 */
export function getTournamentRound(tournament: Tournament): BracketMatch[] {
  return tournament.bracket.filter(
    (m) => m.round === tournament.currentRound && m.status !== "completed"
  );
}

/**
 * Returns all completed matches in order.
 */
export function getCompletedMatches(tournament: Tournament): BracketMatch[] {
  return tournament.bracket.filter((m) => m.status === "completed");
}

/**
 * Returns the current bracket champion (winner of the final match).
 * Returns null if tournament is not completed.
 */
export function getTournamentChampion(tournament: Tournament): string | null {
  if (tournament.status !== "completed") return null;
  const finalMatch = tournament.bracket
    .filter((m) => m.round === tournament.maxRound)
    .sort((a, b) => a.matchIndex - b.matchIndex)[0];
  return finalMatch?.winner ?? null;
}

// ============================================================
// MOCK TOURNAMENTS
// ============================================================

/**
 * Three pre-seeded mock tournaments for display in the Arena UI.
 * These do not reflect real server data — used for skeleton/loading states
 * and tutorial display.
 */
export const MOCK_TOURNAMENTS: Tournament[] = [
  // --- Daily Brawl (8-player, low entry fee, frequent) ---
  {
    id: "mock_daily_brawl",
    name: "Daily Brawl",
    bracketSize: 8,
    entryFee: 50,
    prizePool: 400,
    status: "lobby",
    participants: [
      { userId: "u1", name: "FireCrest Shamo", breed: "shamo", level: 12, elo: 1050, seed: 1 },
      { userId: "u2", name: "Ghost Silkie", breed: "silkie", level: 9, elo: 980, seed: 2 },
      { userId: "u3", name: "Dark Ogye", breed: "ogye", level: 15, elo: 1120, seed: 3 },
      { userId: "u4", name: "River Betong", breed: "betong", level: 11, elo: 1010, seed: 4 },
      { userId: "u5", name: "Wind Onagadori", breed: "onagadori", level: 8, elo: 940, seed: 5 },
    ],
    bracket: [],
    currentRound: 0,
    maxRound: 3,
    startTime: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  },

  // --- Weekly Championship (16-player, mid-tier entry) ---
  {
    id: "mock_weekly_championship",
    name: "Weekly Championship",
    bracketSize: 16,
    entryFee: 200,
    prizePool: 3200,
    status: "active",
    participants: Array.from({ length: 16 }, (_, i) => ({
      userId: `wc_u${i + 1}`,
      name: `Champion #${i + 1}`,
      breed: ["shamo", "malay", "ogye", "sumatra"][i % 4] as string,
      level: 20 + i * 2,
      elo: 1200 + i * 25,
      seed: i + 1,
    })),
    bracket: (() => {
      // Pre-generate 8 round-1 matches in active status
      const matches: BracketMatch[] = [];
      for (let i = 0; i < 8; i++) {
        const p1 = `wc_u${i + 1}`;
        const p2 = `wc_u${16 - i}`;
        const isCompleted = i < 4; // first 4 matches already done
        matches.push({
          id: `wc_match_r1_${i}`,
          round: 1,
          matchIndex: i,
          player1: p1,
          player2: p2,
          winner: isCompleted ? p1 : null, // top seeds won
          status: isCompleted ? "completed" : "active",
        });
      }
      // Round 2 matches for the 4 completed round 1 matches
      for (let i = 0; i < 4; i++) {
        matches.push({
          id: `wc_match_r2_${i}`,
          round: 2,
          matchIndex: i,
          player1: `wc_u${i * 2 + 1}`,
          player2: `wc_u${i * 2 + 2}`,
          winner: null,
          status: "pending",
        });
      }
      return matches;
    })(),
    currentRound: 1,
    maxRound: 4,
    startTime: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
  },

  // --- Grand Phoenix Tournament (32-player, high stakes) ---
  {
    id: "mock_grand_phoenix",
    name: "Grand Phoenix Tournament",
    bracketSize: 32,
    entryFee: 1000,
    prizePool: 32000,
    status: "lobby",
    participants: Array.from({ length: 20 }, (_, i) => ({
      userId: `gp_u${i + 1}`,
      name: ["Iron Shamo", "Ghost Ogye", "Phoenix Silkie", "Shadow Sumatra", "Storm Malay"][i % 5] + ` #${i + 1}`,
      breed: ["shamo", "ogye", "silkie", "sumatra", "malay"][i % 5] as string,
      level: 40 + i * 3,
      elo: 1500 + i * 20,
      seed: i + 1,
    })),
    bracket: [],
    currentRound: 0,
    maxRound: 5,
    startTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), // 2 hours from now
  },
];

/**
 * Find a mock tournament by ID.
 */
export function getMockTournament(id: string): Tournament | undefined {
  return MOCK_TOURNAMENTS.find((t) => t.id === id);
}

/**
 * Get all mock tournaments matching a status filter.
 */
export function getMockTournamentsByStatus(
  status: Tournament["status"]
): Tournament[] {
  return MOCK_TOURNAMENTS.filter((t) => t.status === status);
}
