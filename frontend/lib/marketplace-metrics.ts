import type { RiskLevel } from "@/types/marketplace";

/**
 * Normalize drawdown to 0-100 percentage.
 * Backend returns decimal fraction (0.083 = 8.3%).
 * Values < 1 are treated as decimal and multiplied by 100.
 * Exactly 0 stays 0. Exactly 1 becomes 100.
 */
export function normalizeDrawdown(dd: number): number {
  if (dd === 0) return 0;
  return dd <= 1 ? dd * 100 : dd;
}

/**
 * Normalize winRate to 0-100 scale.
 * Values <= 1 treated as 0-1 decimal and multiplied by 100.
 */
export function normalizeWinRate(wr: number): number {
  if (wr === 0) return 0;
  return wr <= 1 ? wr * 100 : wr;
}

/**
 * Format success rate for display.
 * Returns "73.2%" or "N/A" for null/undefined.
 */
export function formatSuccessRate(winRate: number | null | undefined): string {
  if (winRate == null) return "N/A";
  return `${normalizeWinRate(winRate).toFixed(1)}%`;
}

/**
 * Calculate composite risk score (1-10) from performance data.
 * Returns null if all inputs are null (no data to score).
 *
 * Weights: Drawdown 50%, Sharpe inverse 30%, WinRate inverse 20%
 */
export function calculateRiskScore(perf: {
  worstDrawdown?: number | null;
  sharpeRatio?: number | null;
  winRate?: number | null;
}): number | null {
  if (perf.worstDrawdown == null && perf.sharpeRatio == null && perf.winRate == null) {
    return null;
  }

  const dd = normalizeDrawdown(perf.worstDrawdown ?? 0);
  const wr = normalizeWinRate(perf.winRate ?? 50);

  const drawdownScore = Math.min(10, dd / 5);                          // 50% DD = 10
  const sharpeInverse = Math.max(0, 10 - (perf.sharpeRatio ?? 0) * 3); // Sharpe 3+ = 0
  const winRateInverse = Math.max(0, 10 - wr / 10);                    // 100% WR = 0

  const score = drawdownScore * 0.5 + sharpeInverse * 0.3 + winRateInverse * 0.2;
  return Math.round(Math.min(10, Math.max(1, score)));
}

export function getRiskLevel(score: number): RiskLevel {
  if (score <= 3) return "low";
  if (score <= 6) return "medium";
  return "high";
}

const RISK_COLORS: Record<RiskLevel, string> = {
  low: "#00ff88",
  medium: "#ffaa00",
  high: "#ff3366",
};

export function getRiskColor(level: RiskLevel): string {
  return RISK_COLORS[level];
}
