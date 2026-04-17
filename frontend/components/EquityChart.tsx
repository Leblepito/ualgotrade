"use client";

import { useEffect, useRef } from "react";
import type { IChartApi, ISeriesApi, Time } from "lightweight-charts";
import type { EquityPoint } from "@/types/backtest";
import { formatCurrency } from "@/types/backtest";

interface EquityChartProps {
  equityCurve: EquityPoint[];
}

export function EquityChart({ equityCurve }: EquityChartProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const equitySeriesRef = useRef<ISeriesApi<"Area"> | null>(null);
  const drawdownSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    if (!chartContainerRef.current || equityCurve.length === 0) return;
    let disposed = false;

    (async () => {
      const { createChart, ColorType, AreaSeries } = await import("lightweight-charts");
      if (disposed || !chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#94a3b8",
      },
      width: chartContainerRef.current.clientWidth,
      height: 350,
      grid: {
        vertLines: { color: "rgba(255, 255, 255, 0.03)" },
        horzLines: { color: "rgba(255, 255, 255, 0.03)" },
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        borderColor: "rgba(255, 255, 255, 0.06)",
      },
      rightPriceScale: {
        borderColor: "rgba(255, 255, 255, 0.06)",
      },
      crosshair: {
        vertLine: {
          color: "rgba(0, 240, 255, 0.3)",
          labelBackgroundColor: "#00f0ff",
        },
        horzLine: {
          color: "rgba(0, 240, 255, 0.3)",
          labelBackgroundColor: "#00f0ff",
        },
      },
    });

    chartRef.current = chart;

    const equitySeries = chart.addSeries(AreaSeries, {
      lineColor: "#00f0ff",
      topColor: "rgba(0, 240, 255, 0.3)",
      bottomColor: "rgba(0, 240, 255, 0.02)",
      lineWidth: 2,
      priceFormat: {
        type: "custom",
        formatter: (price: number) => formatCurrency(price, 0),
      },
    });

    equitySeriesRef.current = equitySeries;

    const equityData = equityCurve.map((point) => ({
      time: Math.floor(point.timestamp / 1000) as Time,
      value: point.balance,
    }));

    equitySeries.setData(equityData);

    chart.timeScale().fitContent();

    const handleResize = () => {
      if (chartContainerRef.current) {
        chart.applyOptions({ width: chartContainerRef.current.clientWidth });
      }
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(chartContainerRef.current);
    resizeObserverRef.current = resizeObserver;

    })();

    return () => {
      disposed = true;
      resizeObserverRef.current?.disconnect();
      resizeObserverRef.current = null;
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
      equitySeriesRef.current = null;
      drawdownSeriesRef.current = null;
    };
  }, [equityCurve]);

  const startBalance = equityCurve[0]?.balance || 0;
  const endBalance = equityCurve[equityCurve.length - 1]?.balance || 0;
  const peakBalance = Math.max(...equityCurve.map((p) => p.balance));
  const maxDrawdown = Math.max(...equityCurve.map((p) => p.drawdown));
  const maxDrawdownPercent = Math.max(...equityCurve.map((p) => p.drawdownPercent));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] p-3">
          <div className="text-xs text-slate-400 font-display">Start Balance</div>
          <div className="text-sm font-semibold text-white mt-0.5 font-mono-nums">{formatCurrency(startBalance)}</div>
        </div>
        <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] p-3">
          <div className="text-xs text-slate-400 font-display">End Balance</div>
          <div className={`text-sm font-semibold mt-0.5 font-mono-nums ${endBalance >= startBalance ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
            {formatCurrency(endBalance)}
          </div>
        </div>
        <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] p-3">
          <div className="text-xs text-slate-400 font-display">Peak Balance</div>
          <div className="text-sm font-semibold text-[#00f0ff] mt-0.5 font-mono-nums">{formatCurrency(peakBalance)}</div>
        </div>
        <div className="rounded-lg bg-white/[0.02] border border-white/[0.06] p-3">
          <div className="text-xs text-slate-400 font-display">Max Drawdown</div>
          <div className="text-sm font-semibold text-[#ff3366] mt-0.5 font-mono-nums">
            {formatCurrency(maxDrawdown)} ({maxDrawdownPercent.toFixed(2)}%)
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-white/[0.06] bg-black/20 overflow-hidden">
        <div ref={chartContainerRef} className="w-full" style={{ height: 350 }} />
      </div>

      <div className="flex items-center gap-4 text-xs text-slate-400">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-0.5 bg-[#00f0ff] rounded" />
          <span>Equity Curve</span>
        </div>
      </div>
    </div>
  );
}
