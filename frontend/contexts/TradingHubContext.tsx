"use client";

/**
 * TradingHubContext — unified data layer for the Trading Hub page.
 *
 * Composes TradingContext (bot status, positions, polling) and
 * SwarmWebSocketContext (signals, kill switch, WS) into a single context
 * so Trading Hub tabs can access all trading data from one hook.
 *
 * Existing pages continue using their original hooks unchanged.
 */

import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from "react";

import { useTradingContext } from "@/contexts/TradingContext";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";

import type {
  BotStatus,
  WalletPosition,
  SealedOrderData,
  TradingSignal,
  SwarmStatus,
} from "@/lib/trading-types";
import type { SignalToast, AlertToast } from "@/contexts/SwarmWebSocketContext";

/* ------------------------------------------------------------------ */
/*  Context shape                                                       */
/* ------------------------------------------------------------------ */

export interface TradingHubContextValue {
  // From TradingContext — symbol & timeframe selection
  selectedSymbol: string;
  selectedTimeframe: string;
  setSelectedSymbol: (s: string) => void;
  setSelectedTimeframe: (tf: string) => void;
  scanTimeframe: string;
  setScanTimeframe: (tf: string) => void;
  isTimeframeSynced: boolean;
  navigateToChart: (symbol: string, timeframe?: string) => void;

  // From TradingContext — bot state
  botStatus: BotStatus | null;
  activePositions: WalletPosition[];
  sealedOrders: SealedOrderData[] | null;
  isDemo: boolean | undefined;

  // From SwarmWebSocketContext — signals & swarm
  swarmStatus: SwarmStatus | null;
  signals: TradingSignal[];
  rawSignals: TradingSignal[];
  killSwitch: boolean;
  wsStatus: "connecting" | "connected" | "reconnecting" | "disconnected" | "error";

  // From SwarmWebSocketContext — toasts
  signalToasts: SignalToast[];
  alertToasts: AlertToast[];
  dismissSignalToast: (id: string) => void;
  dismissAlertToast: (id: string) => void;

  // From SwarmWebSocketContext — plan info
  planCode: string | null;
  delayMs: number;
  isRealtime: boolean;

  // Computed convenience fields
  isBotRunning: boolean;
  totalPnl: number;
  openPositionCount: number;
  signalCount: number;
}

const TradingHubCtx = createContext<TradingHubContextValue | null>(null);

/* ------------------------------------------------------------------ */
/*  Provider                                                            */
/* ------------------------------------------------------------------ */

export function TradingHubProvider({ children }: { children: ReactNode }) {
  const trading = useTradingContext();
  const swarm = useSwarmContext();

  const value = useMemo<TradingHubContextValue>(() => ({
    // TradingContext pass-through
    selectedSymbol: trading.selectedSymbol,
    selectedTimeframe: trading.selectedTimeframe,
    setSelectedSymbol: trading.setSelectedSymbol,
    setSelectedTimeframe: trading.setSelectedTimeframe,
    scanTimeframe: trading.scanTimeframe,
    setScanTimeframe: trading.setScanTimeframe,
    isTimeframeSynced: trading.isTimeframeSynced,
    navigateToChart: trading.navigateToChart,
    botStatus: trading.botStatus,
    activePositions: trading.activePositions,
    sealedOrders: trading.sealedOrders,
    isDemo: trading.isDemo,

    // SwarmWebSocketContext pass-through
    swarmStatus: swarm.swarmStatus,
    signals: swarm.signals,
    rawSignals: swarm.rawSignals,
    killSwitch: swarm.killSwitch,
    wsStatus: swarm.wsStatus,
    signalToasts: swarm.signalToasts,
    alertToasts: swarm.alertToasts,
    dismissSignalToast: swarm.dismissSignalToast,
    dismissAlertToast: swarm.dismissAlertToast,
    planCode: swarm.planCode,
    delayMs: swarm.delayMs,
    isRealtime: swarm.isRealtime,

    // Computed convenience
    isBotRunning: trading.botStatus?.is_running ?? false,
    totalPnl: trading.botStatus?.total_pnl ?? 0,
    openPositionCount: trading.activePositions.length,
    signalCount: swarm.signals.length,
  }), [trading, swarm]);

  return (
    <TradingHubCtx.Provider value={value}>
      {children}
    </TradingHubCtx.Provider>
  );
}

/* ------------------------------------------------------------------ */
/*  Consumer hook                                                       */
/* ------------------------------------------------------------------ */

export function useTradingHub(): TradingHubContextValue {
  const ctx = useContext(TradingHubCtx);
  if (!ctx) {
    throw new Error("useTradingHub must be used inside <TradingHubProvider>");
  }
  return ctx;
}
