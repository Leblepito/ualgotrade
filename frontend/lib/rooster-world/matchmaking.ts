// ============================================================
// ROOSTER WORLD — ELO + MATCHMAKING SYSTEM
// Rank tiers, ELO calculation, and dynamic match range expansion
// ============================================================

// ============================================================
// TYPES
// ============================================================

export interface RankTier {
  name: string;
  minElo: number;
  maxElo: number;
  /** Emoji or short string icon for the tier. */
  icon: string;
  /** Hex color for the tier badge. */
  color: string;
  /** Minimum cumulative wins required to be promoted to this tier (display guard). */
  minWins: number;
}

export interface MatchResult {
  /** New ELO for the winner after the match. */
  winnerElo: number;
  /** New ELO for the loser after the match. */
  loserElo: number;
  /** Points gained by winner. */
  winnerDelta: number;
  /** Points lost by loser (negative value). */
  loserDelta: number;
}

export interface MatchRange {
  min: number;
  max: number;
}

// ============================================================
// RANK TIERS
// ============================================================
//
// Tier         | ELO Range   | Icon | Color     | Min Wins
// -------------|-------------|------|-----------|----------
// Bronze       | 0 – 1099    | 🥉   | #cd7f32   | 0
// Silver       | 1100 – 1299 | 🥈   | #C0C0C0   | 10
// Gold         | 1300 – 1499 | 🥇   | #FFD700   | 25
// Platinum     | 1500 – 1699 | 💎   | #00f0ff   | 50
// Diamond      | 1700 – 1899 | 💠   | #a855f7   | 100
// Champion     | 1900+       | 🏆   | #ff3366   | 200
// ============================================================

export const RANK_TIERS: RankTier[] = [
  {
    name: "Bronze",
    minElo: 0,
    maxElo: 1099,
    icon: "🥉",
    color: "#cd7f32",
    minWins: 0,
  },
  {
    name: "Silver",
    minElo: 1100,
    maxElo: 1299,
    icon: "🥈",
    color: "#C0C0C0",
    minWins: 10,
  },
  {
    name: "Gold",
    minElo: 1300,
    maxElo: 1499,
    icon: "🥇",
    color: "#FFD700",
    minWins: 25,
  },
  {
    name: "Platinum",
    minElo: 1500,
    maxElo: 1699,
    icon: "💎",
    color: "#00f0ff",
    minWins: 50,
  },
  {
    name: "Diamond",
    minElo: 1700,
    maxElo: 1899,
    icon: "💠",
    color: "#a855f7",
    minWins: 100,
  },
  {
    name: "Champion",
    minElo: 1900,
    maxElo: Infinity,
    icon: "🏆",
    color: "#ff3366",
    minWins: 200,
  },
];

// Starting ELO for new players
export const STARTING_ELO = 1000;

// ============================================================
// ELO CALCULATION
// ============================================================

/**
 * Compute new ELO ratings after a match using the standard ELO formula.
 *
 * E_winner = 1 / (1 + 10^((loserElo - winnerElo) / 400))
 * winner_delta = round(k * (1 - E_winner))
 * loser_delta  = round(k * (0 - E_loser))
 *
 * k-factor defaults to 32. Champions (≥1900) use k=20 for stability.
 * Provisional players (ELO < 1100 and <30 games) use k=40.
 *
 * @param winnerElo - Current ELO of the winning player
 * @param loserElo  - Current ELO of the losing player
 * @param k         - K-factor (default 32)
 * @returns MatchResult with new ELOs and deltas
 */
export function calculateElo(
  winnerElo: number,
  loserElo: number,
  k = 32
): MatchResult {
  const expectedWinner = 1 / (1 + Math.pow(10, (loserElo - winnerElo) / 400));
  const expectedLoser = 1 - expectedWinner;

  const winnerDelta = Math.round(k * (1 - expectedWinner));
  const loserDelta = Math.round(k * (0 - expectedLoser));

  return {
    winnerElo: winnerElo + winnerDelta,
    loserElo: Math.max(0, loserElo + loserDelta), // ELO cannot go below 0
    winnerDelta,
    loserDelta,
  };
}

/**
 * Convenience wrapper that auto-selects k-factor by tier.
 * Champion players (≥1900): k=20
 * Bronze provisional (<1100): k=40
 * Default: k=32
 */
export function calculateEloAuto(winnerElo: number, loserElo: number): MatchResult {
  let k = 32;
  const avgElo = (winnerElo + loserElo) / 2;
  if (avgElo >= 1900) k = 20;
  else if (avgElo < 1100) k = 40;
  return calculateElo(winnerElo, loserElo, k);
}

// ============================================================
// RANK TIER LOOKUP
// ============================================================

/**
 * Returns the RankTier for a given ELO rating.
 * Falls back to Bronze if no tier matches (should not happen with Infinity cap).
 */
export function getRankTier(elo: number): RankTier {
  // Iterate in reverse (highest tier first) for correct boundary detection
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    const tier = RANK_TIERS[i];
    if (elo >= tier.minElo) return tier;
  }
  return RANK_TIERS[0]; // Bronze fallback
}

/**
 * Returns how many ELO points away from the next tier a player is.
 * Returns null if the player is at max tier (Champion).
 */
export function eloToNextTier(elo: number): number | null {
  const currentTierIndex = RANK_TIERS.findIndex(
    (t) => elo >= t.minElo && elo <= t.maxElo
  );
  if (currentTierIndex === -1 || currentTierIndex === RANK_TIERS.length - 1) {
    return null;
  }
  const nextTier = RANK_TIERS[currentTierIndex + 1];
  return nextTier.minElo - elo;
}

/**
 * Returns progress percentage (0–100) within the current tier.
 */
export function tierProgress(elo: number): number {
  const tier = getRankTier(elo);
  if (tier.maxElo === Infinity) return 100; // Champion — max
  const span = tier.maxElo - tier.minElo + 1;
  const progress = ((elo - tier.minElo) / span) * 100;
  return Math.min(100, Math.max(0, Math.round(progress)));
}

// ============================================================
// MATCHMAKING RANGE
// ============================================================

/**
 * Calculate the ELO search range for matchmaking based on wait time.
 *
 * Expansion schedule:
 *   0s:  ±100  (tight — prefer equal opponents)
 *   10s: ±200  (moderate expansion)
 *   20s: ±500  (wide — avoid long queues)
 *   30s+: ±1000 (accept any reasonable opponent)
 *
 * @param elo             - Player's current ELO
 * @param waitTimeSeconds - How long the player has been in queue
 * @returns { min, max } ELO range to search
 */
export function getMatchRange(elo: number, waitTimeSeconds: number): MatchRange {
  let spread: number;

  if (waitTimeSeconds < 10) {
    spread = 100;
  } else if (waitTimeSeconds < 20) {
    // Linear interpolation between 100 and 200
    const t = (waitTimeSeconds - 10) / 10;
    spread = Math.round(100 + t * 100);
  } else if (waitTimeSeconds < 30) {
    // Linear interpolation between 200 and 500
    const t = (waitTimeSeconds - 20) / 10;
    spread = Math.round(200 + t * 300);
  } else {
    spread = 1000;
  }

  return {
    min: Math.max(0, elo - spread),
    max: elo + spread,
  };
}

/**
 * Check if a candidate opponent ELO falls within the player's match range.
 */
export function isInMatchRange(
  playerElo: number,
  candidateElo: number,
  waitTimeSeconds: number
): boolean {
  const range = getMatchRange(playerElo, waitTimeSeconds);
  return candidateElo >= range.min && candidateElo <= range.max;
}

// ============================================================
// DISPLAY HELPERS
// ============================================================

/**
 * Format an ELO delta for display (e.g. +25 or -15).
 */
export function formatEloDelta(delta: number): string {
  return delta >= 0 ? `+${delta}` : `${delta}`;
}

/**
 * Returns a short label for display in the arena panel.
 * e.g. "Gold III", "Platinum II" — subdivides each tier into 3 sub-ranks.
 *
 * Sub-ranks:
 *   III → lower third of tier ELO span
 *   II  → middle third
 *   I   → upper third (close to promotion)
 *   Champion tier: no sub-ranks (just "Champion")
 */
export function getSubRankLabel(elo: number): string {
  const tier = getRankTier(elo);
  if (tier.maxElo === Infinity) return "Champion";

  const span = tier.maxElo - tier.minElo + 1;
  const positionInTier = elo - tier.minElo;
  const subRankIndex = Math.floor((positionInTier / span) * 3); // 0, 1, 2
  const subRankLabel = ["III", "II", "I"][Math.min(2, subRankIndex)];

  return `${tier.name} ${subRankLabel}`;
}
