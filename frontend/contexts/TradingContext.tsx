"use client";

import { createContext, useContext, useState, useEffect, useMemo, useCallback, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { fetcher, ApiError } from "@/lib/fetcher";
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
}

const TradingContext = createContext<TradingContextValue | null>(null);

export function TradingProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [selectedSymbol, setSelectedSymbol] = useState("BTCUSDT");
  const [selectedTimeframe, setSelectedTimeframe] = useState("1h");
  const [scanTimeframe, setScanTimeframe] = useState("1h");
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null);
  const [sealedOrders, setSealedOrders] = useState<SealedOrderData[] | null>(null);

  // Bot status polling (single source, 3s for near-real-time)
  useEffect(() => {
    const fetchBot = async () => {
      try {
        const data = await fetcher<BotStatus>("/api/bot?action=status");
        setBotStatus(data);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return; // not authenticated, skip
        /* silent */
      }
    };
    fetchBot();
    const iv = setInterval(fetchBot, 3_000);
    return () => clearInterval(iv);
  }, []);

  // Sealed orders (per symbol, 5s)
  useEffect(() => {
    if (!selectedSymbol) return;
    const fetchSealed = async () => {
      try {
        const data = await fetcher<{ seals?: SealedOrderData[] }>(`/api/bot?action=sealed-orders&symbol=${selectedSymbol}`);
        setSealedOrders(data.seals?.length ? data.seals : null);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return; // not authenticated, skip
        setSealedOrders(null);
      }
    };
    fetchSealed();
    const iv = setInterval(fetchSealed, 5_000);
    return () => clearInterval(iv);
  }, [selectedSymbol]);

  const activePositions = useMemo(() => {
    return botStatus?.wallet?.positions?.filter(
      (p: WalletPosition) => Math.abs(p.position_amt) > 0
    ) ?? [];
  }, [botStatus]);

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
  }), [selectedSymbol, selectedTimeframe, botStatus, activePositions, sealedOrders,
       navigateToChart, scanTimeframe, setScanTimeframe, isTimeframeSynced, isDemo]);

  return <TradingContext.Provider value={value}>{children}</TradingContext.Provider>;
}

export function useTradingContext() {
  const ctx = useContext(TradingContext);
  if (!ctx) throw new Error("useTradingContext must be used within TradingProvider");
  return ctx;
}
