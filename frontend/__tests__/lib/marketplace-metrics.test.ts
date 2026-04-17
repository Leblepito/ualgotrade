import {
  normalizeDrawdown,
  normalizeWinRate,
  calculateRiskScore,
  getRiskLevel,
  getRiskColor,
  formatSuccessRate,
} from "@/lib/marketplace-metrics";

describe("normalizeDrawdown", () => {
  it("converts decimal fraction to percentage", () => {
    expect(normalizeDrawdown(0.083)).toBeCloseTo(8.3);
  });
  it("keeps percentage as-is", () => {
    expect(normalizeDrawdown(8.3)).toBe(8.3);
  });
  it("handles zero", () => {
    expect(normalizeDrawdown(0)).toBe(0);
  });
  it("handles exactly 1 (100%)", () => {
    expect(normalizeDrawdown(1)).toBe(100);
  });
});

describe("normalizeWinRate", () => {
  it("converts decimal to percentage", () => {
    expect(normalizeWinRate(0.732)).toBeCloseTo(73.2);
  });
  it("keeps 0-100 as-is", () => {
    expect(normalizeWinRate(73.2)).toBe(73.2);
  });
  it("handles zero", () => {
    expect(normalizeWinRate(0)).toBe(0);
  });
  it("handles exactly 1 (edge: treat as 100%)", () => {
    expect(normalizeWinRate(1)).toBe(100);
  });
});

describe("calculateRiskScore", () => {
  it("returns null when all inputs are null", () => {
    expect(calculateRiskScore({ worstDrawdown: null, sharpeRatio: null, winRate: null })).toBeNull();
  });
  it("returns low risk for conservative strategy", () => {
    const score = calculateRiskScore({ worstDrawdown: 0.03, sharpeRatio: 2.5, winRate: 75 });
    expect(score).toBeGreaterThanOrEqual(1);
    expect(score).toBeLessThanOrEqual(3);
  });
  it("returns high risk for aggressive strategy", () => {
    const score = calculateRiskScore({ worstDrawdown: 0.4, sharpeRatio: 0.5, winRate: 35 });
    expect(score).toBeGreaterThanOrEqual(7);
    expect(score).toBeLessThanOrEqual(10);
  });
  it("clamps to minimum 1", () => {
    const score = calculateRiskScore({ worstDrawdown: 0, sharpeRatio: 5, winRate: 100 });
    expect(score).toBe(1);
  });
  it("clamps to maximum 10", () => {
    const score = calculateRiskScore({ worstDrawdown: 0.9, sharpeRatio: -1, winRate: 10 });
    expect(score).toBe(10);
  });
  it("handles partial nulls gracefully", () => {
    const score = calculateRiskScore({ worstDrawdown: 0.1, sharpeRatio: null, winRate: null });
    expect(score).toBeGreaterThanOrEqual(1);
    expect(score).toBeLessThanOrEqual(10);
  });
});

describe("getRiskLevel", () => {
  it("returns low for score 1-3", () => {
    expect(getRiskLevel(1)).toBe("low");
    expect(getRiskLevel(3)).toBe("low");
  });
  it("returns medium for score 4-6", () => {
    expect(getRiskLevel(4)).toBe("medium");
    expect(getRiskLevel(6)).toBe("medium");
  });
  it("returns high for score 7-10", () => {
    expect(getRiskLevel(7)).toBe("high");
    expect(getRiskLevel(10)).toBe("high");
  });
});

describe("formatSuccessRate", () => {
  it("returns formatted percentage for valid winRate", () => {
    expect(formatSuccessRate(73.2)).toBe("73.2%");
  });
  it("normalizes decimal winRate", () => {
    expect(formatSuccessRate(0.732)).toBe("73.2%");
  });
  it("returns N/A for null", () => {
    expect(formatSuccessRate(null)).toBe("N/A");
  });
  it("returns N/A for undefined", () => {
    expect(formatSuccessRate(undefined)).toBe("N/A");
  });
});

describe("getRiskColor", () => {
  it("returns green hex for low", () => {
    expect(getRiskColor("low")).toBe("#00ff88");
  });
  it("returns yellow hex for medium", () => {
    expect(getRiskColor("medium")).toBe("#ffaa00");
  });
  it("returns red hex for high", () => {
    expect(getRiskColor("high")).toBe("#ff3366");
  });
});
