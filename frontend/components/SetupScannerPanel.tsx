"use client";

import { useState, useEffect, useCallback } from "react";
import { useTradingContext } from "@/contexts/TradingContext";
import { fetcher } from "@/lib/fetcher";

interface Setup {
  setup_type: string;
  direction: string;
  entry_price: number;
  stop_loss: number;
  take_profit_1: number;
  risk_reward: number;
  confidence: number;
  score: number;
  reasoning: string[];
}

interface SetupScannerPanelProps {
  symbol?: string;
  timeframe?: string;
}

export function SetupScannerPanel({ symbol: symbolProp, timeframe: timeframeProp }: SetupScannerPanelProps) {
  const { selectedSymbol, selectedTimeframe, navigateToChart } = useTradingContext();
  const symbol = symbolProp ?? selectedSymbol;
  const timeframe = timeframeProp ?? selectedTimeframe;

  const [setups, setSetups] = useState<Setup[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastScan, setLastScan] = useState<string | null>(null);

  const scan = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetcher<{ setups?: Setup[] }>(
        `/api/bot?action=scan&symbol=${symbol}&timeframe=${timeframe}`
      );
      setSetups(data.setups || []);
      setLastScan(new Date().toLocaleTimeString());
    } catch { /* silent */ }
    setLoading(false);
  }, [symbol, timeframe]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    scan();
  }, [scan]);

  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-white font-display">Active Setups</h3>
        <div className="flex items-center gap-2">
          {lastScan && <span className="text-xs text-slate-500">Last: {lastScan}</span>}
          <button
            type="button"
            onClick={scan}
            disabled={loading}
            className="px-2 py-1 text-xs bg-cyan-500/10 text-cyan-400 rounded hover:bg-cyan-500/20 disabled:opacity-50 transition-colors"
          >
            {loading ? "Scanning..." : "Scan"}
          </button>
        </div>
      </div>

      {setups.length === 0 && !loading && (
        <div className="text-xs text-slate-500 text-center py-4">
          No setups detected for {symbol} / {timeframe}
        </div>
      )}

      {loading && setups.length === 0 && (
        <div className="text-xs text-slate-500 text-center py-4 animate-pulse">
          Scanning {symbol} {timeframe}...
        </div>
      )}

      <div className="space-y-2">
        {setups.map((s, i) => (
          <div key={i} className="flex items-center gap-3 px-2 py-2 rounded hover:bg-white/[0.03] text-xs border border-transparent hover:border-white/[0.04] transition-colors">
            <span className={`px-1.5 py-0.5 rounded font-bold flex-shrink-0 ${
              s.direction === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"
            }`}>
              {s.direction}
            </span>
            <span className="text-white font-medium">{s.setup_type}</span>
            <span className="text-slate-400">{((s.confidence ?? 0) * 100).toFixed(0)}%</span>
            <span className="text-slate-400">R:R {(s.risk_reward ?? 0).toFixed(1)}</span>
            <span className="text-slate-500 hidden sm:inline">Entry: ${s.entry_price.toLocaleString()}</span>
            <button
              type="button"
              onClick={() => navigateToChart(symbol, timeframe)}
              className="ml-auto text-cyan-400 hover:text-cyan-300 flex-shrink-0 transition-colors"
            >
              Chart →
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
