"use client";

import { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { fetcher, ApiError } from "@/lib/fetcher";
import { useWebSocket } from "@/hooks/useWebSocket";
import type { BotStatus, WalletPosition, SealedOrderData } from "@/app/(platform)/bot/bot-types";

interface TradingContextValue {
  selectedSymbol: string;
  selectedTimeframe: string;
  setSelectedSymbol: (s: string) => void;
  setSelectedTimeframe: (tf: string) => void;
  botStatus: BotStatus | null;
  activePositions: WalletPosition[];
  sealedOrders: SealedOrderData[] | null;
  navigateToChart: (symbol: string, timeframe?: string) => void;
  scanTimeframe: string;
  setScanTimeframe: (tf: string) => void;
  isTimeframeSynced: boolean;
  isDemo: boolean | undefined;
  /** WebSocket connection status for real-time indicators */
  wsConnected: boolean;
  /** Connected exchange names (multi-exchange support) */
  connectedExchanges: string[];
}

const TradingContext = createContext<TradingContextValue | null>(null);

/**
 * Throttle helper — prevents state updates from flooding React renders.
 * Returns the latest value, but only triggers re-render every `ms` milliseconds.
 */
function useThrottledState<T>(initialValue: T, ms: number = 200): [T, (v: T) => void] {
  const [state, setState] = useState<T>(initialValue);
  const pendingRef = useRef<T>(initialValue);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setThrottled = useCallback((v: T) => {
    pendingRef.current = v;
    if (!timerRef.current) {
      timerRef.current = setTimeout(() => {
        setState(pendingRef.current);
        timerRef.current = null;
      }, ms);
    }
  }, [ms]);

  useEffect(() => {
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  return [state, setThrottled];
}

export function TradingProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [selectedSymbol, setSelectedSymbol] = useState("BTCUSDT");
  const [selectedTimeframe, setSelectedTimeframe] = useState("1h");
  const [scanTimeframe, setScanTimeframe] = useState("1h");
  const [sealedOrders, setSealedOrders] = useState<SealedOrderData[] | null>(null);
  const [connectedExchanges, setConnectedExchanges] = useState<string[]>(["binance"]);

  // Throttled state for high-frequency WS updates (200ms debounce)
  const [botStatus, setBotStatus] = useThrottledState<BotStatus | null>(null, 200);
  const [exchangePositions, setExchangePositions] = useThrottledState<WalletPosition[]>([], 200);

  // ─── WebSocket: Real-time bot status + positions ───
  const { status: wsStatus, lastMessage } = useWebSocket({
    autoConnect: true,
    reconnectDelay: 2000,
    maxReconnectDelay: 30000,
    maxReconnects: 15,
  });

  const wsConnected = wsStatus === "connected";

  // Process WebSocket messages
  useEffect(() => {
    if (!lastMessage) return;
    const { type, data } = lastMessage as { type?: string; data?: Record<string, unknown> };

    switch (type) {
      case "bot:status":
        if (data) setBotStatus(data as unknown as BotStatus);
        break;
      case "bot:positions":
        if (data && Array.isArray((data as { positions?: unknown[] }).positions)) {
          setExchangePositions(
            ((data as { positions: WalletPosition[] }).positions).filter(
              (p) => Math.abs(p.position_amt ?? 0) > 0
            )
          );
        }
        break;
      case "exchange:connected":
        if (data && typeof (data as { exchange?: string }).exchange === "string") {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setConnectedExchanges((prev) => {
            const ex = (data as { exchange: string }).exchange;
            return prev.includes(ex) ? prev : [...prev, ex];
          });
        }
        break;
    }
  }, [lastMessage, setBotStatus, setExchangePositions]);

  // ─── Fallback: REST polling when WebSocket is disconnected ───
  // Fetch bot status via REST when WS is unavailable (graceful degradation)
  useEffect(() => {
    if (wsConnected) return; // WS active, no polling needed

    let cancelled = false;
    const fetchBot = async () => {
      if (cancelled) return;
      try {
        const data = await fetcher<BotStatus>("/api/bot?action=status");
        if (!cancelled) setBotStatus(data);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return;
      }
    };
    fetchBot();
    const iv = setInterval(fetchBot, 10_000);
    return () => { cancelled = true; clearInterval(iv); };
  }, [wsConnected, setBotStatus]);

  // Fetch exchange positions via REST when WS is unavailable and bot is stopped
  useEffect(() => {
    if (wsConnected) return; // WS active, no polling needed
    const botRunning = botStatus?.is_running ?? false;
    if (botRunning) {
      setExchangePositions([]);
      return;
    }

    const fetchExchangePositions = async () => {
      try {
        const data = await fetcher<{ positions?: WalletPosition[]; count?: number }>("/api/bot?action=positions");
        if (data.positions && Array.isArray(data.positions)) {
          setExchangePositions(data.positions.filter(
            (p: WalletPosition) => Math.abs(p.position_amt ?? (p as unknown as Record<string, number>).quantity ?? 0) > 0
          ));
        }
      } catch { /* silent */ }
    };

    fetchExchangePositions();
    const iv = setInterval(fetchExchangePositions, 30_000);
    return () => clearInterval(iv);
  }, [wsConnected, botStatus?.is_running, setExchangePositions]);

  // Sealed orders (per symbol) — low frequency, REST is fine
  useEffect(() => {
    if (!selectedSymbol) return;
    const fetchSealed = async () => {
      try {
        const data = await fetcher<{ seals?: SealedOrderData[] }>(`/api/bot?action=sealed-orders&symbol=${selectedSymbol}`);
        setSealedOrders(data.seals?.length ? data.seals : null);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return;
        setSealedOrders(null);
      }
    };
    fetchSealed();
    const iv = setInterval(fetchSealed, 15_000);
    return () => clearInterval(iv);
  }, [selectedSymbol]);

  const activePositions = useMemo(() => {
    const fromBotWallet = botStatus?.wallet?.positions?.filter(
      (p: WalletPosition) => Math.abs(p.position_amt ?? 0) > 0
    ) ?? [];
    return fromBotWallet.length > 0 ? fromBotWallet : exchangePositions;
  }, [botStatus, exchangePositions]);

  const isTimeframeSynced = scanTimeframe === selectedTimeframe;
  const isDemo = botStatus?.config?.binance_testnet;

  const navigateToChart = useCallback((symbol: string, timeframe?: string) => {
    setSelectedSymbol(symbol);
    if (timeframe) setSelectedTimeframe(timeframe);
    router.push(`/analysis?tab=chart&symbol=${symbol}&tf=${timeframe || selectedTimeframe}`);
  }, [router, selectedTimeframe]);

  const value = useMemo(() => ({
    selectedSymbol, selectedTimeframe, setSelectedSymbol, setSelectedTimeframe,
    botStatus, activePositions, sealedOrders, navigateToChart,
    scanTimeframe, setScanTimeframe, isTimeframeSynced, isDemo,
    wsConnected, connectedExchanges,
  }), [selectedSymbol, selectedTimeframe, botStatus, activePositions, sealedOrders,
       navigateToChart, scanTimeframe, setScanTimeframe, isTimeframeSynced, isDemo,
       wsConnected, connectedExchanges]);

  return <TradingContext.Provider value={value}>{children}</TradingContext.Provider>;
}

export function useTradingContext() {
  const ctx = useContext(TradingContext);
  if (!ctx) throw new Error("useTradingContext must be used within TradingProvider");
  return ctx;
}
