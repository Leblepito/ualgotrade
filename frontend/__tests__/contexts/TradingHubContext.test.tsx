/**
 * Tests for TradingHubContext — unified data layer for Trading Hub.
 */

import React from "react";
import { renderHook } from "@testing-library/react";

/* ── Mock upstream contexts ──────────────────────────────────────────── */

const mockTradingCtx = {
  selectedSymbol: "BTCUSDT",
  selectedTimeframe: "4h",
  setSelectedSymbol: jest.fn(),
  setSelectedTimeframe: jest.fn(),
  scanTimeframe: "1h",
  setScanTimeframe: jest.fn(),
  isTimeframeSynced: true,
  navigateToChart: jest.fn(),
  botStatus: { is_running: true, total_pnl: 123.45 } as any,
  activePositions: [
    { symbol: "BTCUSDT", unrealized_pnl: 50 },
    { symbol: "ETHUSDT", unrealized_pnl: -10 },
  ] as any[],
  sealedOrders: [],
  isDemo: false,
};

const mockSwarmCtx = {
  swarmStatus: { agents: [] } as any,
  signals: [
    { id: "s1", direction: "LONG" },
    { id: "s2", direction: "SHORT" },
    { id: "s3", direction: "LONG" },
  ] as any[],
  rawSignals: [] as any[],
  killSwitch: false,
  wsStatus: "connected" as const,
  signalToasts: [],
  alertToasts: [],
  dismissSignalToast: jest.fn(),
  dismissAlertToast: jest.fn(),
  planCode: "pro",
  delayMs: 0,
  isRealtime: true,
};

jest.mock("@/contexts/TradingContext", () => ({
  useTradingContext: () => mockTradingCtx,
}));

jest.mock("@/contexts/SwarmWebSocketContext", () => ({
  useSwarmContext: () => mockSwarmCtx,
}));

import { TradingHubProvider, useTradingHub } from "@/contexts/TradingHubContext";

/* ── Wrapper ─────────────────────────────────────────────────────────── */

function wrapper({ children }: { children: React.ReactNode }) {
  return <TradingHubProvider>{children}</TradingHubProvider>;
}

/* ── Tests ────────────────────────────────────────────────────────────── */

describe("TradingHubContext", () => {
  it("renders TradingHubProvider without crashing", () => {
    const { result } = renderHook(() => useTradingHub(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it("throws when useTradingHub is called outside provider", () => {
    // Suppress console.error from React error boundary
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    expect(() => {
      renderHook(() => useTradingHub());
    }).toThrow("useTradingHub must be used inside <TradingHubProvider>");
    spy.mockRestore();
  });

  it("passes through botStatus from TradingContext", () => {
    const { result } = renderHook(() => useTradingHub(), { wrapper });
    expect(result.current.botStatus).toEqual(mockTradingCtx.botStatus);
  });

  it("passes through signals from SwarmWebSocketContext", () => {
    const { result } = renderHook(() => useTradingHub(), { wrapper });
    expect(result.current.signals).toEqual(mockSwarmCtx.signals);
  });

  it("passes through activePositions from TradingContext", () => {
    const { result } = renderHook(() => useTradingHub(), { wrapper });
    expect(result.current.activePositions).toEqual(mockTradingCtx.activePositions);
  });

  it("computes isBotRunning correctly when bot is running", () => {
    const { result } = renderHook(() => useTradingHub(), { wrapper });
    expect(result.current.isBotRunning).toBe(true);
  });

  it("computes isBotRunning as false when botStatus is null", () => {
    const original = mockTradingCtx.botStatus;
    mockTradingCtx.botStatus = null;
    const { result } = renderHook(() => useTradingHub(), { wrapper });
    expect(result.current.isBotRunning).toBe(false);
    mockTradingCtx.botStatus = original;
  });

  it("computes signalCount from signals array length", () => {
    const { result } = renderHook(() => useTradingHub(), { wrapper });
    expect(result.current.signalCount).toBe(3);
  });

  it("computes openPositionCount from activePositions", () => {
    const { result } = renderHook(() => useTradingHub(), { wrapper });
    expect(result.current.openPositionCount).toBe(2);
  });

  it("computes totalPnl from botStatus", () => {
    const { result } = renderHook(() => useTradingHub(), { wrapper });
    expect(result.current.totalPnl).toBe(123.45);
  });

  it("passes through killSwitch and wsStatus", () => {
    const { result } = renderHook(() => useTradingHub(), { wrapper });
    expect(result.current.killSwitch).toBe(false);
    expect(result.current.wsStatus).toBe("connected");
  });
});
