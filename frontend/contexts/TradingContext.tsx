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
  const [exchangePositions, setExchangePositions] = useState<WalletPosition[]>([]);

  // Bot status polling (single source, 10s — balanced between freshness and rate limits)
  useEffect(() => {
    let cancelled = false;
    const fetchBot = async () => {
      if (cancelled) return;
      try {
        const data = await fetcher<BotStatus>("/api/bot?action=status");
        if (!cancelled) setBotStatus(data);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return; // not authenticated, skip
        /* silent */
      }
    };
    fetchBot();
    const iv = setInterval(fetchBot, 10_000);
    return () => { cancelled = true; clearInterval(iv); };
  }, []);

  // When bot is stopped, fetch positions directly from exchange (10s interval)
  useEffect(() => {
    const botRunning = botStatus?.is_running ?? false;
    if (botRunning) {
      // Bot is running — clear exchange positions, bot status wallet has fresh data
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
      } catch {
        /* silent — positions endpoint may not be available */
      }
    };

    fetchExchangePositions();
    const iv = setInterval(fetchExchangePositions, 30_000); // 30s — exchange data for stopped bot, not urgent
    return () => clearInterval(iv);
  }, [botStatus?.is_running]);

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
    const iv = setInterval(fetchSealed, 15_000); // 15s — sealed orders rarely change
    return () => clearInterval(iv);
  }, [selectedSymbol]);

  const activePositions = useMemo(() => {
    // Prefer bot wallet cache positions when bot is running
    const fromBotWallet = botStatus?.wallet?.positions?.filter(
      (p: WalletPosition) => Math.abs(p.position_amt ?? 0) > 0
    ) ?? [];
    // Fall back to exchange positions when bot is stopped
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
  }), [selectedSymbol, selectedTimeframe, botStatus, activePositions, sealedOrders,
       navigateToChart, scanTimeframe, setScanTimeframe, isTimeframeSynced, isDemo]);

  return <TradingContext.Provider value={value}>{children}</TradingContext.Provider>;
}

export function useTradingContext() {
  const ctx = useContext(TradingContext);
  if (!ctx) throw new Error("useTradingContext must be used within TradingProvider");
  return ctx;
}
