"use client";

import { useEffect, useRef, useState } from "react";
import { engine, type PriceEntry } from "@/lib/api";

export default function BattlefieldChart() {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<unknown>(null);
  const seriesRef = useRef<unknown>(null);
  const [prices, setPrices] = useState<PriceEntry[]>([]);
  const [selectedSymbol, setSelectedSymbol] = useState("BTCUSDT");

  useEffect(() => {
    let chart: ReturnType<typeof import("lightweight-charts").createChart>;

    async function initChart() {
      if (!containerRef.current) return;
      const { createChart, ColorType, CandlestickSeries } = await import("lightweight-charts");

      chart = createChart(containerRef.current, {
        layout: {
          background: { type: ColorType.Solid, color: "#0a0a0f" },
          textColor: "#888",
          fontFamily: "JetBrains Mono",
        },
        grid: {
          vertLines: { color: "#1a1a2e" },
          horzLines: { color: "#1a1a2e" },
        },
        crosshair: {
          mode: 0,
        },
        rightPriceScale: {
          borderColor: "#2a2a3e",
        },
        timeScale: {
          borderColor: "#2a2a3e",
          timeVisible: true,
        },
        width: containerRef.current.clientWidth,
        height: containerRef.current.clientHeight,
      });

      const series = chart.addSeries(CandlestickSeries, {
        upColor: "#00ff88",
        downColor: "#ff3366",
        borderDownColor: "#ff3366",
        borderUpColor: "#00ff88",
        wickDownColor: "#ff3366",
        wickUpColor: "#00ff88",
      });

      chartRef.current = chart;
      seriesRef.current = series;

      const ro = new ResizeObserver(() => {
        if (containerRef.current && chart) {
          chart.applyOptions({
            width: containerRef.current.clientWidth,
            height: containerRef.current.clientHeight,
          });
        }
      });
      ro.observe(containerRef.current);

      return () => {
        ro.disconnect();
        chart?.remove();
      };
    }

    initChart();
  }, []);

  useEffect(() => {
    const poll = async () => {
      const data = await engine.getPrices();
      if (data) {
        setPrices(data);
      }
    };

    poll();
    const interval = setInterval(poll, 5000);
    return () => clearInterval(interval);
  }, []);

  const currentPrice = prices.find((p) => p.symbol === selectedSymbol)?.price;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-3">
          <h2
            className="text-sm font-semibold tracking-wider uppercase"
            style={{ color: "var(--neon-green)", fontFamily: "Space Grotesk" }}
          >
            Battlefield
          </h2>
          <select
            value={selectedSymbol}
            onChange={(e) => setSelectedSymbol(e.target.value)}
            className="text-xs px-2 py-1 rounded"
            style={{
              background: "var(--bg-tertiary)",
              color: "var(--text-primary)",
              border: "1px solid var(--border-color)",
              fontFamily: "JetBrains Mono",
            }}
          >
            {(prices.length > 0 ? prices : [{ symbol: "BTCUSDT", price: 0 }]).map(
              (p) => (
                <option key={p.symbol} value={p.symbol}>
                  {p.symbol}
                </option>
              )
            )}
          </select>
        </div>

        {currentPrice !== undefined && (
          <div className="flex items-center gap-2">
            <span
              className="text-lg font-bold"
              style={{ color: "var(--neon-green)", fontFamily: "JetBrains Mono" }}
            >
              ${currentPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <div className="flex gap-1">
              <span
                className="text-[10px] px-1.5 py-0.5 rounded"
                style={{ background: "rgba(0,255,136,0.15)", color: "var(--neon-green)" }}
              >
                SMC: ON
              </span>
              <span
                className="text-[10px] px-1.5 py-0.5 rounded"
                style={{ background: "rgba(0,212,255,0.15)", color: "var(--neon-blue)" }}
              >
                ELLIOTT: ON
              </span>
            </div>
          </div>
        )}
      </div>

      <div
        ref={containerRef}
        className="flex-1 rounded-lg overflow-hidden"
        style={{
          background: "var(--bg-primary)",
          border: "1px solid var(--border-color)",
          minHeight: "300px",
        }}
      />

      <div className="flex gap-4 mt-2 overflow-x-auto pb-1">
        {prices.map((p) => (
          <button
            key={p.symbol}
            onClick={() => setSelectedSymbol(p.symbol)}
            className="flex items-center gap-2 px-3 py-1.5 rounded text-xs whitespace-nowrap transition-all"
            style={{
              background: p.symbol === selectedSymbol ? "var(--bg-tertiary)" : "transparent",
              border: `1px solid ${p.symbol === selectedSymbol ? "var(--neon-blue)" : "var(--border-color)"}`,
              color: "var(--text-primary)",
              fontFamily: "JetBrains Mono",
            }}
          >
            <span className="font-medium">{p.symbol.replace("USDT", "")}</span>
            <span style={{ color: "var(--neon-green)" }}>
              ${p.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
