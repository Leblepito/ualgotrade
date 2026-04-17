"use client";

import { CANDLES, SUPPORT_LEVEL } from "./mock-data";

export function CandlestickChart() {
  const width = 560;
  const height = 220;
  const padding = { top: 10, right: 10, bottom: 40, left: 10 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const allValues = CANDLES.flatMap((c) => [c.high, c.low]);
  const minVal = Math.min(...allValues);
  const maxVal = Math.max(...allValues);
  const range = maxVal - minVal || 1;

  const yScale = (v: number) =>
    padding.top + chartH - ((v - minVal) / range) * chartH;

  const candleWidth = chartW / CANDLES.length;
  const bodyWidth = candleWidth * 0.55;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id="bullGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#00ff88" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#00ff88" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id="bearGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff3366" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ff3366" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id="volBullGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#00ff88" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#00ff88" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id="volBearGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff3366" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#ff3366" stopOpacity="0.05" />
        </linearGradient>
        <filter id="glowGreen" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Grid lines */}
      {[0.2, 0.4, 0.6, 0.8].map((ratio) => {
        const y = padding.top + chartH * ratio;
        return (
          <line
            key={ratio}
            x1={padding.left}
            y1={y}
            x2={width - padding.right}
            y2={y}
            stroke="white"
            strokeOpacity="0.03"
            strokeWidth="0.5"
          />
        );
      })}

      {/* Support/Resistance level */}
      <line
        x1={padding.left}
        y1={yScale(SUPPORT_LEVEL)}
        x2={width - padding.right}
        y2={yScale(SUPPORT_LEVEL)}
        stroke="#ffaa00"
        strokeOpacity="0.4"
        strokeWidth="0.8"
        strokeDasharray="6 4"
      />
      <rect
        x={width - padding.right - 72}
        y={yScale(SUPPORT_LEVEL) - 9}
        width="68"
        height="18"
        rx="4"
        fill="#ffaa00"
        fillOpacity="0.12"
        stroke="#ffaa00"
        strokeOpacity="0.3"
        strokeWidth="0.5"
      />
      <text
        x={width - padding.right - 38}
        y={yScale(SUPPORT_LEVEL) + 4}
        textAnchor="middle"
        fill="#ffaa00"
        fontSize="8"
        fontFamily="monospace"
        opacity="0.8"
      >
        S/R 65,200
      </text>

      {/* Candle bodies + wicks */}
      {CANDLES.map((candle, i) => {
        const isBullish = candle.close >= candle.open;
        const x = padding.left + i * candleWidth + candleWidth / 2;
        const bodyTop = yScale(Math.max(candle.open, candle.close));
        const bodyBottom = yScale(Math.min(candle.open, candle.close));
        const bodyH = Math.max(bodyBottom - bodyTop, 1);

        return (
          <g key={i}>
            <line
              x1={x}
              y1={yScale(candle.high)}
              x2={x}
              y2={yScale(candle.low)}
              stroke={isBullish ? "#00ff88" : "#ff3366"}
              strokeWidth="1"
              strokeOpacity="0.6"
            />
            <rect
              x={x - bodyWidth / 2}
              y={bodyTop}
              width={bodyWidth}
              height={bodyH}
              fill={isBullish ? "url(#bullGrad)" : "url(#bearGrad)"}
              rx="1"
            />
          </g>
        );
      })}

      {/* Volume bars */}
      {CANDLES.map((candle, i) => {
        const isBullish = candle.close >= candle.open;
        const x = padding.left + i * candleWidth + candleWidth / 2;
        const volH = candle.volume * 28;
        const volY = height - padding.bottom + 4;

        return (
          <rect
            key={`vol-${i}`}
            x={x - bodyWidth / 2}
            y={volY - volH}
            width={bodyWidth}
            height={volH}
            fill={isBullish ? "url(#volBullGrad)" : "url(#volBearGrad)"}
            rx="0.5"
          />
        );
      })}
    </svg>
  );
}
