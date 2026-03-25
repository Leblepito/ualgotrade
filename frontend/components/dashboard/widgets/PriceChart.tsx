"use client";

import { useEffect, useRef, useState } from "react";

type Timeframe = "1m" | "5m" | "15m" | "1h" | "4h" | "1d";

const TIMEFRAMES: Timeframe[] = ["1m", "5m", "15m", "1h", "4h", "1d"];

const DARK_CHART_OPTIONS = {
  layout: {
    background: { color: "transparent" },
    textColor: "rgba(148, 163, 184, 0.6)",
  },
  grid: {
    vertLines: { color: "rgba(255,255,255,0.02)" },
    horzLines: { color: "rgba(255,255,255,0.02)" },
  },
  crosshair: {
    vertLine: { color: "rgba(0,240,255,0.15)" },
    horzLine: { color: "rgba(0,240,255,0.15)" },
  },
  timeScale: {
    borderColor: "rgba(255,255,255,0.04)",
    timeVisible: true,
    secondsVisible: false,
  },
  rightPriceScale: {
    borderColor: "rgba(255,255,255,0.04)",
  },
};

const CANDLE_COLORS = {
  upColor: "#00ff88",
  downColor: "#ff3366",
  borderUpColor: "#00ff88",
  borderDownColor: "#ff3366",
  wickUpColor: "#00ff88",
  wickDownColor: "#ff3366",
};

interface OhlcBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export default function PriceChart() {
  const containerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chartRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const seriesRef = useRef<any>(null);
  const roRef = useRef<ResizeObserver | null>(null);
  const [timeframe, setTimeframe] = useState<Timeframe>("1h");
  const [symbol] = useState("BTCUSDT");
  const [error, setError] = useState<string | null>(null);

  // Initialize chart once on mount
  useEffect(() => {
    let destroyed = false;

    import("lightweight-charts").then(({ createChart, CandlestickSeries }) => {
      if (destroyed || !containerRef.current) return;

      const chart = createChart(containerRef.current, {
        ...DARK_CHART_OPTIONS,
        width: containerRef.current.clientWidth,
        height: containerRef.current.clientHeight,
        handleScroll: true,
        handleScale: true,
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const series = (chart as any).addSeries(CandlestickSeries, CANDLE_COLORS);
      chartRef.current = chart;
      seriesRef.current = series;

      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry && chartRef.current) {
          const { width, height } = entry.contentRect;
          chartRef.current.applyOptions({ width, height });
        }
      });
      ro.observe(containerRef.current);
      roRef.current = ro;
    });

    return () => {
      destroyed = true;
      roRef.current?.disconnect();
      roRef.current = null;
      chartRef.current?.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  // Fetch candle data when symbol/timeframe changes
  useEffect(() => {
    let cancelled = false;
    setError(null);

    const load = async () => {
      // Wait briefly for chart to init on first render
      if (!seriesRef.current) {
        await new Promise((r) => setTimeout(r, 300));
      }
      if (cancelled || !seriesRef.current) return;

      const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${timeframe}&limit=200`;
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const raw: any[][] = await r.json();
        if (cancelled) return;
        const bars: OhlcBar[] = raw.map((k) => ({
          time: Math.floor(Number(k[0]) / 1000),
          open: parseFloat(String(k[1])),
          high: parseFloat(String(k[2])),
          low: parseFloat(String(k[3])),
          close: parseFloat(String(k[4])),
        }));
        seriesRef.current?.setData(bars);
        chartRef.current?.timeScale().fitContent();
      } catch (e) {
        if (!cancelled) setError(String(e));
      }
    };

    load();
    return () => { cancelled = true; };
  }, [symbol, timeframe]);

  return (
    <div className="flex flex-col gap-1.5 h-full">
      {/* Timeframe selector */}
      <div className="flex items-center justify-between px-0.5">
        <span className="text-[10px] font-mono-nums font-semibold text-[#00f0ff]">{symbol}</span>
        <div className="flex gap-0.5">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={`px-1.5 py-0.5 rounded text-[9px] font-mono-nums font-bold transition-colors duration-150 ${
                tf === timeframe
                  ? "bg-[#00f0ff]/15 text-[#00f0ff]"
                  : "text-slate-600 hover:text-slate-400"
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {/* Chart container */}
      <div className="relative flex-1 min-h-0 rounded-lg overflow-hidden">
        <div ref={containerRef} className="absolute inset-0" />
        {error && (
          <div className="absolute inset-0 flex items-center justify-center text-[10px] text-[#ff3366] bg-black/60 rounded-lg">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
