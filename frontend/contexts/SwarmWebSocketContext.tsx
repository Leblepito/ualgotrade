"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSwarmWebSocket } from "@/hooks/useSwarmWebSocket";
import { useUser } from "@/hooks/useUser";
import type { SwarmStatus, TradingSignal } from "@/types/swarm";
import { notifySignal } from "@/lib/notifications";

/* ------------------------------------------------------------------ */
/*  Constants                                                           */
/* ------------------------------------------------------------------ */

/** How many ms to delay signals per plan tier. */
const SIGNAL_DELAY_MS: Record<string, number> = {
  premium: 0,
  pro: 5 * 60 * 1000,      // 5 minutes
  starter: 15 * 60 * 1000,  // 15 minutes
  free: 60 * 60 * 1000,    // 1 hour
};

function getDelayMs(planCode: string | null | undefined): number {
  if (!planCode) return SIGNAL_DELAY_MS.free;
  return SIGNAL_DELAY_MS[planCode] ?? SIGNAL_DELAY_MS.free;
}

/** Filter signals that have "aged" enough for the user's plan tier. */
function applySignalDelay(
  signals: TradingSignal[],
  planCode: string | null | undefined
): TradingSignal[] {
  const delayMs = getDelayMs(planCode);
  if (delayMs === 0) return signals;
  const now = Date.now();
  return signals.filter(
    (s) => now - new Date(s.created_at).getTime() >= delayMs
  );
}

/* ------------------------------------------------------------------ */
/*  Toast type                                                          */
/* ------------------------------------------------------------------ */

export interface SignalToast {
  id: string;
  signal: TradingSignal;
  createdAt: number;
}

export interface AlertToast {
  id: string;
  message: string;
  level: string;
  createdAt: number;
}

/* ------------------------------------------------------------------ */
/*  Context shape                                                       */
/* ------------------------------------------------------------------ */

interface SwarmContextValue {
  /** Live swarm status (agents, kill switch, etc.) */
  swarmStatus: SwarmStatus | null;
  /** Signals filtered by subscription delay */
  signals: TradingSignal[];
  /** Raw signals (all, unfiltered — for admin/debug) */
  rawSignals: TradingSignal[];
  /** Kill switch active */
  killSwitch: boolean;
  /** WebSocket connection state */
  wsStatus: "connecting" | "connected" | "reconnecting" | "disconnected" | "error";
  /** New signal toast queue */
  signalToasts: SignalToast[];
  /** Risk/alert toast queue */
  alertToasts: AlertToast[];
  /** Dismiss a signal toast */
  dismissSignalToast: (id: string) => void;
  /** Dismiss an alert toast */
  dismissAlertToast: (id: string) => void;
  /** User's current plan code */
  planCode: string | null;
  /** Delay in ms for the current plan */
  delayMs: number;
  /** Whether user has real-time access */
  isRealtime: boolean;
  /** Real-time bot status/portfolio */
  botStatus: any | null;
  /** Last trade event */
  lastTrade: any | null;
}

const SwarmContext = createContext<SwarmContextValue | null>(null);

/* ------------------------------------------------------------------ */
/*  Provider                                                            */
/* ------------------------------------------------------------------ */

const TOAST_AUTO_DISMISS_MS = 8000;
const MAX_TOASTS = 5;

export function SwarmProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const [signalToasts, setSignalToasts] = useState<SignalToast[]>([]);
  const [alertToasts, setAlertToasts] = useState<AlertToast[]>([]);
  const lastSignalIdRef = useRef<number>(-1);

  const planCode = user?.planCode ?? null;
  const delayMs = getDelayMs(planCode);
  const isRealtime = delayMs === 0;

  // Listen to WebSocket
  const {
    swarmStatus,
    signals: rawSignals,
    riskAlert,
    killSwitch,
    wsStatus,
    botStatus,
    lastTrade,
  } = useSwarmWebSocket();

  // Show toasts for brand-new signals (only for premium / recent)
  useEffect(() => {
    if (!rawSignals.length) return;
    const newest = rawSignals[0];
    if (!newest) return;
    if (newest.id <= lastSignalIdRef.current) return;

    lastSignalIdRef.current = newest.id;

    // Only show toast immediately for premium (real-time) users
    if (isRealtime) {
      const toast: SignalToast = {
        id: `sig-${newest.id}-${Date.now()}`,
        signal: newest,
        createdAt: Date.now(),
      };
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSignalToasts((prev) =>
        [toast, ...prev].slice(0, MAX_TOASTS)
      );
      // Auto-dismiss
      setTimeout(() => {
        setSignalToasts((prev) => prev.filter((t) => t.id !== toast.id));
      }, TOAST_AUTO_DISMISS_MS);

      // Send browser push notification for the signal
      try {
        notifySignal({
          symbol: newest.symbol ?? "UNKNOWN",
          direction: newest.direction as "LONG" | "SHORT",
          confidence: newest.confidence ?? 0,
          entry: newest.entry_price ?? undefined,
        });
      } catch {
        // Notification failed silently
      }
    }
  }, [rawSignals, isRealtime]);

  // Show toast for risk alerts
  useEffect(() => {
    if (!riskAlert) return;
    const toast: AlertToast = {
      id: `alert-${Date.now()}`,
      message: riskAlert.message,
      level: riskAlert.level,
      createdAt: Date.now(),
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAlertToasts((prev) => [toast, ...prev].slice(0, MAX_TOASTS));
    setTimeout(() => {
      setAlertToasts((prev) => prev.filter((t) => t.id !== toast.id));
    }, 12000);
  }, [riskAlert]);

  const dismissSignalToast = useCallback((id: string) => {
    setSignalToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const dismissAlertToast = useCallback((id: string) => {
    setAlertToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Filtered signals based on plan delay
  const signals = applySignalDelay(rawSignals, planCode);

  return (
    <SwarmContext.Provider
      value={{
        swarmStatus,
        signals,
        rawSignals,
        killSwitch,
        wsStatus,
        signalToasts,
        alertToasts,
        dismissSignalToast,
        dismissAlertToast,
        planCode,
        delayMs,
        isRealtime,
        botStatus,
        lastTrade,
      }}
    >
      {children}
    </SwarmContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/*  Consumer hook                                                       */
/* ------------------------------------------------------------------ */

export function useSwarmContext(): SwarmContextValue {
  const ctx = useContext(SwarmContext);
  if (!ctx) {
    throw new Error("useSwarmContext must be used inside <SwarmProvider>");
  }
  return ctx;
}
