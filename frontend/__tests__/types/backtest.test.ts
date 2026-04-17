/**
 * Tests for types/backtest.ts
 * Covers: formatCurrency, formatPercent, formatDate, formatShortDate,
 *         DEFAULT_FORM_STATE, formStateToRequest
 */

import {
  formatCurrency,
  formatPercent,
  formatDate,
  formatShortDate,
  DEFAULT_FORM_STATE,
  formStateToRequest,
  BacktestFormState,
} from "@/types/backtest";

// ---------- formatCurrency ----------

describe("formatCurrency", () => {
  it("formats positive value as USD", () => {
    const result = formatCurrency(1234.56);
    expect(result).toBe("$1,234.56");
  });

  it("formats negative value as USD", () => {
    const result = formatCurrency(-500.1);
    expect(result).toContain("500.10");
    // Negative sign may vary by locale impl (minus vs hyphen)
    expect(result).toMatch(/-?\$?500\.10/);
  });

  it("formats zero", () => {
    const result = formatCurrency(0);
    expect(result).toBe("$0.00");
  });

  it("respects custom decimals", () => {
    const result = formatCurrency(99.999, 0);
    expect(result).toBe("$100");
  });
});

// ---------- formatPercent ----------

describe("formatPercent", () => {
  it("formats positive value with + sign", () => {
    expect(formatPercent(12.345)).toBe("+12.35%");
  });

  it("formats negative value (no + sign)", () => {
    expect(formatPercent(-5.5)).toBe("-5.50%");
  });

  it("formats zero with + sign", () => {
    expect(formatPercent(0)).toBe("+0.00%");
  });

  it("respects custom decimals", () => {
    expect(formatPercent(3.1, 0)).toBe("+3%");
  });
});

// ---------- formatDate ----------

describe("formatDate", () => {
  it("formats a valid ISO date string", () => {
    const result = formatDate("2024-06-15T14:30:00Z");
    // Should contain month, day, year, time components
    expect(result).toContain("Jun");
    expect(result).toContain("15");
    expect(result).toContain("2024");
    expect(result).toContain("UTC");
  });
});

// ---------- formatShortDate ----------

describe("formatShortDate", () => {
  it("formats a date to short month + day", () => {
    const result = formatShortDate("2024-01-20T00:00:00Z");
    expect(result).toContain("Jan");
    expect(result).toContain("20");
  });
});

// ---------- DEFAULT_FORM_STATE ----------

describe("DEFAULT_FORM_STATE", () => {
  it("has expected shape and defaults", () => {
    expect(DEFAULT_FORM_STATE.symbol).toBe("BTCUSDT");
    expect(DEFAULT_FORM_STATE.timeframe).toBe("1h");
    expect(DEFAULT_FORM_STATE.initialWallet).toBe("1000");
    expect(DEFAULT_FORM_STATE.stopLossPercent).toBe("2");
    expect(DEFAULT_FORM_STATE.takeProfitPercent).toBe("4");
    expect(DEFAULT_FORM_STATE.indicatorType).toBe("support-resistance");
    expect(DEFAULT_FORM_STATE.signalType).toBe("bounce");
    expect(DEFAULT_FORM_STATE.backtestMode).toBe("single");
    expect(DEFAULT_FORM_STATE.confluenceMode).toBe("AND");
    expect(DEFAULT_FORM_STATE.minConfluence).toBe("2");
    expect(DEFAULT_FORM_STATE.multiStrategies).toEqual([]);
    expect(DEFAULT_FORM_STATE.parameters).toEqual({});
  });

  it("has valid date strings for startDate and endDate", () => {
    expect(DEFAULT_FORM_STATE.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(DEFAULT_FORM_STATE.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

// ---------- formStateToRequest ----------

describe("formStateToRequest", () => {
  it("converts form state to BacktestRequest with correct types", () => {
    const state: BacktestFormState = {
      ...DEFAULT_FORM_STATE,
      parameters: { period: "14", useEma: "true", label: "test" },
    };

    const req = formStateToRequest(state);

    expect(req.symbol).toBe("BTCUSDT");
    expect(req.timeframe).toBe("1h");
    expect(req.initialWallet).toBe(1000);
    expect(req.stopLossPercent).toBe(2);
    expect(req.takeProfitPercent).toBe(4);
    expect(req.makerFee).toBe(0.1);
    expect(req.takerFee).toBe(0.1);
    expect(req.positionSizePercent).toBe(100);
    expect(req.strategy.indicatorType).toBe("support-resistance");
    expect(req.strategy.signalType).toBe("bounce");
    // Parameters should be parsed: number, boolean, string
    expect(req.strategy.parameters.period).toBe(14);
    expect(req.strategy.parameters.useEma).toBe(true);
    expect(req.strategy.parameters.label).toBe("test");
    // Single mode — no multiStrategy
    expect(req.multiStrategy).toBeUndefined();
  });

  it("converts boolean 'false' string to false", () => {
    const state: BacktestFormState = {
      ...DEFAULT_FORM_STATE,
      parameters: { enabled: "false" },
    };

    const req = formStateToRequest(state);
    expect(req.strategy.parameters.enabled).toBe(false);
  });

  it("includes multiStrategy when in multi mode", () => {
    const state: BacktestFormState = {
      ...DEFAULT_FORM_STATE,
      backtestMode: "multi",
      multiStrategies: [
        { indicatorType: "rsi", signalType: "overbought" },
        { indicatorType: "macd", signalType: "crossover" },
      ],
      confluenceMode: "THRESHOLD",
      minConfluence: "2",
    };

    const req = formStateToRequest(state);

    expect(req.multiStrategy).toBeDefined();
    expect(req.multiStrategy!.confluenceMode).toBe("THRESHOLD");
    expect(req.multiStrategy!.minConfluence).toBe(2);
    expect(req.multiStrategy!.strategies).toHaveLength(2);
    expect(req.multiStrategy!.strategies[0].indicatorType).toBe("rsi");
    expect(req.multiStrategy!.strategies[1].indicatorType).toBe("macd");
  });

  it("does not include multiStrategy in single mode even with multiStrategies array", () => {
    const state: BacktestFormState = {
      ...DEFAULT_FORM_STATE,
      backtestMode: "single",
      multiStrategies: [{ indicatorType: "rsi", signalType: "overbought" }],
    };

    const req = formStateToRequest(state);
    expect(req.multiStrategy).toBeUndefined();
  });
});
