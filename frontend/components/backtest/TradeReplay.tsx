"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { 
  createChart, 
  ColorType, 
  CrosshairMode, 
  IChartApi, 
  ISeriesApi,
  SeriesMarker,
  CandlestickSeries
} from "lightweight-charts";
import { 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  Clock, 
  TrendingUp,
  Shield,
  Target,
  ArrowUp,
  ArrowDown,
  Info
} from "lucide-react";
import { fmtUsd } from "../../app/(platform)/bot/bot-types";

/* ================================================================== */
/*  Types                                                              */
/* ================================================================== */

interface Trade {
  date: string;
  side: string;
  entry: number;
  exit: number;
  pnl: number;
  pnl_pct?: number;
  duration?: string;
  exit_reason?: string;
  indicators?: string[];
  sl?: number;
  tp?: number;
}


interface TradeReplayProps {
  trades: Trade[];
  equityCurve: { i: number; equity: number }[];
  symbol: string;
  timeframe: string;
  initialCapital: number;
}

/* ================================================================== */
/*  TradeReplay Component                                              */
/* ================================================================== */

export function TradeReplay({
  trades,
  equityCurve,
  symbol,
  timeframe,
  initialCapital
}: TradeReplayProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTradeIndex, setCurrentTradeIndex] = useState(0);
  const [speed, setSpeed] = useState(1); // 1x, 2x, 4x, 8x
  const [currentEquity, setCurrentEquity] = useState(initialCapital);

  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candlestickSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const currentTrade = trades[currentTradeIndex];
  const progress = trades.length > 0 ? ((currentTradeIndex + 1) / trades.length) * 100 : 0;

  /* ── Chart Initialization ── */
  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 400,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#94a3b8",
        fontFamily: "JetBrains Mono, monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: "rgba(255,255,255,0.03)" },
        horzLines: { color: "rgba(255,255,255,0.03)" },
      },
      crosshair: { mode: CrosshairMode.Normal },
      timeScale: { 
        borderColor: "rgba(255,255,255,0.06)",
        timeVisible: true,
        secondsVisible: false,
      },
      rightPriceScale: { borderColor: "rgba(255,255,255,0.06)" },
    });

    const candlestickSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#00ff88",
      downColor: "#ff3366",
      borderUpColor: "#00ff88",
      borderDownColor: "#ff3366",
      wickUpColor: "#00ff88",
      wickDownColor: "#ff3366",
    });

    chartRef.current = chart;
    candlestickSeriesRef.current = candlestickSeries;

    const handleResize = () => {
      if (chartContainerRef.current) {
        chart.applyOptions({ width: chartContainerRef.current.clientWidth });
      }
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, []);

  /* ── Sync Chart with Current Trade ── */
  useEffect(() => {
    if (!candlestickSeriesRef.current || trades.length === 0) return;

    // Build synthetic candle data up to current index
    const data = trades.slice(0, currentTradeIndex + 1).map((t, i) => {
      const timestamp = (new Date(t.date).getTime() / 1000) as any;
      return {
        time: timestamp,
        open: t.entry,
        high: Math.max(t.entry, t.exit, t.tp || t.exit),
        low: Math.min(t.entry, t.exit, t.sl || t.entry),
        close: t.exit
      };
    });

    candlestickSeriesRef.current.setData(data);

    // Set markers
    const markers: SeriesMarker<any>[] = [];
    trades.slice(0, currentTradeIndex + 1).forEach((t, i) => {
      const timestamp = (new Date(t.date).getTime() / 1000) as any;
      const isLong = t.side === "BUY" || t.side === "LONG";
      
      markers.push({
        time: timestamp,
        position: isLong ? "belowBar" : "aboveBar",
        color: isLong ? "#00ff88" : "#ff3366",
        shape: isLong ? "arrowUp" : "arrowDown",
        text: `${t.side} @ $${fmtUsd(t.entry)}`
      });

      markers.push({
        time: timestamp,
        position: isLong ? "aboveBar" : "belowBar",
        color: t.pnl >= 0 ? "#00ff88" : "#ff3366",
        shape: t.pnl >= 0 ? "arrowDown" : "arrowUp",
        text: `${t.pnl >= 0 ? "+" : ""}${(t.pnl_pct ?? 0).toFixed(1)}%`
      });
    });

    // lightweight-charts v5: setMarkers exists at runtime but isn't in the type definition
    (candlestickSeriesRef.current as unknown as { setMarkers: (m: typeof markers) => void }).setMarkers(markers);

    if (equityCurve[currentTradeIndex]) {
      setCurrentEquity(equityCurve[currentTradeIndex].equity);
    }

    if (chartRef.current) {
      chartRef.current.timeScale().scrollToPosition(0, true);
    }
  }, [currentTradeIndex, trades, equityCurve]);

  /* ── Playback Logic ── */
  const togglePlay = () => setIsPlaying(!isPlaying);
  
  const stepForward = useCallback(() => {
    setCurrentTradeIndex(prev => Math.min(prev + 1, trades.length - 1));
  }, [trades.length]);

  const stepBackward = () => {
    setCurrentTradeIndex(prev => Math.max(prev - 1, 0));
  };

  useEffect(() => {
    if (!isPlaying) return;
    
    const interval = 1000 / speed;
    timerRef.current = setInterval(() => {
      setCurrentTradeIndex(prev => {
        if (prev >= trades.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, interval);
    
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, speed, trades.length]);

  /* ── Equity Curve SVG ── */
  const miniEquityPath = useMemo(() => {
    if (equityCurve.length === 0) return "";
    const width = 400;
    const height = 60;
    const maxE = Math.max(...equityCurve.map(e => e.equity), initialCapital * 1.1);
    const minE = Math.min(...equityCurve.map(e => e.equity), initialCapital * 0.9);
    const range = maxE - minE || 1;

    const points = equityCurve.slice(0, currentTradeIndex + 1).map((e, i) => {
      const x = (i / (trades.length - 1)) * width;
      const y = height - ((e.equity - minE) / range) * height;
      return `${x},${y}`;
    });

    return points.join(" ");
  }, [currentTradeIndex, equityCurve, trades.length, initialCapital]);

  return (
    <div className="space-y-4 animate-fade-in">
      {/* ── Controls Bar ── */}
      <div className="flex flex-col sm:flex-row items-center gap-4 p-4 bg-white/[0.03] border border-white/[0.06] backdrop-blur-md rounded-2xl">
        <div className="flex items-center gap-2">
          <button 
            onClick={stepBackward}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors text-slate-400 hover:text-white"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          
          <button 
            onClick={togglePlay}
            className={`p-3 rounded-xl transition-all ${
              isPlaying 
                ? "bg-[#ff3366]/20 text-[#ff3366] border border-[#ff3366]/30" 
                : "bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/30"
            }`}
          >
            {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
          </button>

          <button 
            onClick={stepForward}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors text-slate-400 hover:text-white"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        <div className="flex p-1 bg-white/5 rounded-xl border border-white/5">
          {[1, 2, 4, 8].map(s => (
            <button
              key={s}
              onClick={() => setSpeed(s)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                speed === s 
                  ? "bg-[#00f0ff]/20 text-[#00f0ff]" 
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {s}x
            </button>
          ))}
        </div>

        <div className="flex-1 w-full space-y-1.5 px-2">
          <div className="flex justify-between text-[10px] uppercase tracking-widest text-slate-500 font-bold">
            <span>Progress</span>
            <span className="font-mono-nums">Trade {currentTradeIndex + 1} / {trades.length}</span>
          </div>
          <div 
            className="relative h-2 bg-white/5 rounded-full overflow-hidden cursor-pointer"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = (e.clientX - rect.left) / rect.width;
              setCurrentTradeIndex(Math.min(trades.length - 1, Math.max(0, Math.floor(pct * trades.length))));
            }}
          >
            <div 
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#00f0ff] to-[#00ff88] transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* ── Main Layout ── */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-3 bg-[#0d1117]/80 backdrop-blur-md border border-white/[0.06] rounded-2xl overflow-hidden relative">
          <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
            <span className="px-3 py-1 rounded-lg bg-black/40 border border-white/10 text-xs font-bold text-white">
              {symbol}
            </span>
            <span className="px-2 py-1 rounded-lg bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[10px] font-bold text-[#00f0ff]">
              {timeframe}
            </span>
          </div>
          <div ref={chartContainerRef} className="w-full" />
        </div>

        <div className={`p-5 bg-[#0d1117]/80 backdrop-blur-md border border-white/[0.06] rounded-2xl flex flex-col gap-4 border-l-4 ${
          currentTrade?.pnl >= 0 ? "border-l-[#00ff88]" : "border-l-[#ff3366]"
        }`}>
          <div className="flex items-center justify-between border-b border-white/5 pb-3">
            <h3 className="text-sm font-black tracking-tight text-white uppercase">Trade Details</h3>
            <span className="text-[10px] font-mono text-slate-500">#{currentTradeIndex + 1}</span>
          </div>

          <div className="space-y-3 flex-1">
            <div className="flex justify-between items-center">
              <span className="text-[10px] text-slate-500 font-bold uppercase">Side</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                currentTrade?.side.includes("LONG") || currentTrade?.side === "BUY"
                  ? "bg-[#00ff88]/10 text-[#00ff88]" 
                  : "bg-[#ff3366]/10 text-[#ff3366]"
              }`}>
                {currentTrade?.side}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-[9px] text-slate-500 font-bold uppercase">Entry</span>
                <p className="text-sm font-black text-white font-mono-nums">${fmtUsd(currentTrade?.entry || 0)}</p>
              </div>
              <div className="text-right">
                <span className="text-[9px] text-slate-500 font-bold uppercase">Exit</span>
                <p className="text-sm font-black text-white font-mono-nums">${fmtUsd(currentTrade?.exit || 0)}</p>
              </div>
            </div>

            <div className="bg-white/5 p-3 rounded-xl">
              <span className="text-[9px] text-slate-500 font-bold uppercase">Net P&L</span>
              <div className="flex items-baseline justify-between">
                <p className={`text-xl font-black font-mono-nums ${currentTrade?.pnl >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                  {currentTrade?.pnl >= 0 ? "+" : ""}${fmtUsd(currentTrade?.pnl || 0)}
                </p>
                <p className={`text-xs font-bold font-mono-nums ${currentTrade?.pnl >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                  {(currentTrade?.pnl_pct ?? 0).toFixed(2)}%
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mt-auto">
            <div className="p-2 rounded-lg border border-[#ff3366]/20">
              <span className="text-[8px] text-[#ff3366]/60 font-bold uppercase">SL</span>
              <p className="text-[10px] font-mono-nums text-white font-bold">${fmtUsd(currentTrade?.sl || 0)}</p>
            </div>
            <div className="p-2 rounded-lg border border-[#00ff88]/20">
              <span className="text-[8px] text-[#00ff88]/60 font-bold uppercase">TP</span>
              <p className="text-[10px] font-mono-nums text-white font-bold">${fmtUsd(currentTrade?.tp || 0)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Equity */}
      <div className="p-4 bg-[#0d1117]/80 backdrop-blur-md border border-white/[0.06] rounded-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <div>
              <p className="text-[9px] text-slate-500 font-bold uppercase">Initial</p>
              <p className="text-sm font-black text-white font-mono-nums">${fmtUsd(initialCapital)}</p>
            </div>
            <div className="w-px h-8 bg-white/5" />
            <div>
              <p className="text-[9px] text-slate-500 font-bold uppercase">Equity</p>
              <p className={`text-sm font-black font-mono-nums ${currentEquity >= initialCapital ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                ${fmtUsd(currentEquity)}
              </p>
            </div>
          </div>
        </div>

        <div className="relative h-20 w-full">
          <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 400 60">
            <polyline
              fill="none"
              stroke={currentEquity >= initialCapital ? "#00ff88" : "#ff3366"}
              strokeWidth="2"
              points={miniEquityPath}
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
