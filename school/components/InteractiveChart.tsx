"use client";

import type { ReactNode } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CandleData {
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface MACDData {
  macd: number;
  signal: number;
  histogram: number;
}

export interface ChartHighlight {
  index: number;
  type:
    | "bullish-cross"
    | "bearish-cross"
    | "bullish-div"
    | "bearish-div"
    | "entry"
    | "exit"
    | "support"
    | "resistance";
  label?: string;
}

type ChartMode = "candlestick" | "macd" | "divergence" | "combo" | "multi-tf";

interface InteractiveChartProps {
  mode: ChartMode;
  candles: CandleData[];
  macdData?: MACDData[];
  highlights?: ChartHighlight[];
  height?: number;
  showLegend?: boolean;
  title?: string;
  timeframes?: { label: string; candles: CandleData[] }[];
}

// ─── Helper Functions ─────────────────────────────────────────────────────────

function calcEMA(data: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const result: number[] = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      result.push(NaN);
    } else if (i === period - 1) {
      const seed = data.slice(0, period).reduce((a, b) => a + b, 0) / period;
      result.push(seed);
    } else {
      result.push(data[i] * k + result[i - 1] * (1 - k));
    }
  }
  return result;
}

function calcMACD(candles: CandleData[]): MACDData[] {
  const closes = candles.map((c) => c.close);
  const ema12 = calcEMA(closes, 12);
  const ema26 = calcEMA(closes, 26);
  const macdLine = ema12.map((v, i) =>
    isNaN(v) || isNaN(ema26[i]) ? NaN : v - ema26[i]
  );
  const validMacd = macdLine.filter((v) => !isNaN(v));
  const signalRaw = calcEMA(validMacd, 9);
  // Align signal back to full length
  const signalLine: number[] = [];
  let sigIdx = 0;
  for (let i = 0; i < macdLine.length; i++) {
    if (isNaN(macdLine[i])) {
      signalLine.push(NaN);
    } else {
      signalLine.push(signalRaw[sigIdx] ?? NaN);
      sigIdx++;
    }
  }
  return macdLine.map((m, i) => ({
    macd: isNaN(m) ? 0 : m,
    signal: isNaN(signalLine[i]) ? 0 : signalLine[i],
    histogram: isNaN(m) || isNaN(signalLine[i]) ? 0 : m - signalLine[i],
  }));
}

function scaleY(
  value: number,
  min: number,
  max: number,
  top: number,
  bottom: number
): number {
  if (max === min) return (top + bottom) / 2;
  return bottom - ((value - min) / (max - min)) * (bottom - top);
}

function highlightColor(
  type: ChartHighlight["type"]
): { fill: string; stroke: string } {
  switch (type) {
    case "bullish-cross":
    case "entry":
    case "bullish-div":
      return { fill: "#00ff88", stroke: "#00ff88" };
    case "bearish-cross":
    case "exit":
    case "bearish-div":
      return { fill: "#ff3366", stroke: "#ff3366" };
    case "support":
      return { fill: "#00f0ff", stroke: "#00f0ff" };
    case "resistance":
      return { fill: "#ffaa00", stroke: "#ffaa00" };
  }
}

// ─── Sub-renderers ────────────────────────────────────────────────────────────

function renderCandlesticks(
  candles: CandleData[],
  left: number,
  right: number,
  top: number,
  bottom: number,
  highlights: ChartHighlight[] = []
): ReactNode {
  if (candles.length === 0) return null;
  const prices = candles.flatMap((c) => [c.high, c.low]);
  const rawMin = Math.min(...prices);
  const rawMax = Math.max(...prices);
  const pad = (rawMax - rawMin) * 0.05;
  const yMin = rawMin - pad;
  const yMax = rawMax + pad;

  const width = right - left;
  const step = width / candles.length;
  const candleW = Math.max(2, step * 0.6);

  const sy = (v: number) => scaleY(v, yMin, yMax, top, bottom);

  // Y-axis labels (5 levels)
  const yLabels: ReactNode[] = [];
  for (let i = 0; i <= 4; i++) {
    const val = yMin + (i / 4) * (yMax - yMin);
    const y = sy(val);
    yLabels.push(
      <text
        key={`yl-${i}`}
        x={left - 4}
        y={y + 3}
        textAnchor="end"
        fontSize={9}
        fill="#94a3b8"
      >
        {val >= 1000
          ? (val / 1000).toFixed(1) + "k"
          : val.toFixed(val < 1 ? 4 : 0)}
      </text>
    );
  }

  const elements: ReactNode[] = [...yLabels];

  candles.forEach((c, i) => {
    const cx = left + step * i + step / 2;
    const openY = sy(c.open);
    const closeY = sy(c.close);
    const highY = sy(c.high);
    const lowY = sy(c.low);
    const bullish = c.close >= c.open;
    const color = bullish ? "#00ff88" : "#ff3366";
    const bodyTop = Math.min(openY, closeY);
    const bodyH = Math.max(1, Math.abs(closeY - openY));

    elements.push(
      <line
        key={`wick-${i}`}
        x1={cx}
        y1={highY}
        x2={cx}
        y2={lowY}
        stroke={color}
        strokeWidth={1}
        opacity={0.7}
      />,
      <rect
        key={`body-${i}`}
        x={cx - candleW / 2}
        y={bodyTop}
        width={candleW}
        height={bodyH}
        fill={bullish ? "#00ff88" : "#ff3366"}
        rx={1}
        opacity={0.9}
      />
    );
  });

  // Highlights
  highlights.forEach((h) => {
    if (h.index < 0 || h.index >= candles.length) return;
    const cx = left + step * h.index + step / 2;
    const c = candles[h.index];
    const cy = sy(c.high) - 8;
    const { fill, stroke } = highlightColor(h.type);
    const isDashed =
      h.type === "bullish-div" || h.type === "bearish-div";

    elements.push(
      <circle
        key={`hl-${h.index}-${h.type}`}
        cx={cx}
        cy={cy}
        r={4}
        fill={isDashed ? "none" : fill}
        stroke={stroke}
        strokeWidth={1.5}
        strokeDasharray={isDashed ? "2,2" : undefined}
        opacity={0.9}
      />
    );
    if (h.label) {
      elements.push(
        <text
          key={`hl-lbl-${h.index}`}
          x={cx}
          y={cy - 7}
          textAnchor="middle"
          fontSize={9}
          fill={fill}
        >
          {h.label}
        </text>
      );
    }
  });

  return <g>{elements}</g>;
}

function renderMACDSubplot(
  macd: MACDData[],
  left: number,
  right: number,
  top: number,
  bottom: number,
  canvasWidth: number
): ReactNode {
  if (macd.length === 0) return null;
  const allVals = macd.flatMap((m) => [m.macd, m.signal, m.histogram]);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const absMax = Math.max(Math.abs(rawMin), Math.abs(rawMax)) * 1.1 || 1;
  const yMin = -absMax;
  const yMax = absMax;

  const width = right - left;
  const step = width / macd.length;
  const barW = Math.max(1.5, step * 0.6);
  const sy = (v: number) => scaleY(v, yMin, yMax, top, bottom);
  const zeroY = sy(0);

  const elements: ReactNode[] = [
    // Zero line
    <line
      key="zero"
      x1={left}
      y1={zeroY}
      x2={right}
      y2={zeroY}
      stroke="#ffffff20"
      strokeWidth={1}
      strokeDasharray="4,4"
    />,
    // MACD label
    <text key="macd-lbl" x={left + 4} y={top + 10} fontSize={9} fill="#94a3b8">
      MACD
    </text>,
  ];

  macd.forEach((m, i) => {
    const cx = left + step * i + step / 2;
    const histColor = m.histogram >= 0 ? "#00ff88" : "#ff3366";
    const histTop = m.histogram >= 0 ? sy(m.histogram) : zeroY;
    const histH = Math.max(1, Math.abs(zeroY - sy(m.histogram)));

    elements.push(
      <rect
        key={`hist-${i}`}
        x={cx - barW / 2}
        y={histTop}
        width={barW}
        height={histH}
        fill={histColor}
        rx={1}
        opacity={0.6}
      />
    );
  });

  // MACD line
  const macdPoints = macd
    .map((m, i) => `${left + step * i + step / 2},${sy(m.macd)}`)
    .join(" ");
  const signalPoints = macd
    .map((m, i) => `${left + step * i + step / 2},${sy(m.signal)}`)
    .join(" ");

  elements.push(
    <polyline
      key="macd-line"
      points={macdPoints}
      fill="none"
      stroke="#00f0ff"
      strokeWidth={1.5}
      opacity={0.9}
    />,
    <polyline
      key="signal-line"
      points={signalPoints}
      fill="none"
      stroke="#ffaa00"
      strokeWidth={1.5}
      opacity={0.9}
    />
  );

  return <g>{elements}</g>;
}

function renderDivergenceLines(
  candles: CandleData[],
  macd: MACDData[],
  left: number,
  right: number,
  candleTop: number,
  candleBottom: number,
  macdTop: number,
  macdBottom: number,
  type: "bullish" | "bearish"
): ReactNode {
  if (candles.length < 10 || macd.length < 10) return null;

  const step = (right - left) / candles.length;

  // Find two pivot points for the divergence
  // Bullish: price makes lower low, MACD makes higher low (troughs)
  // Bearish: price makes higher high, MACD makes lower high (peaks)
  const prices = candles.map((c) =>
    type === "bullish" ? c.low : c.high
  );
  const macdVals = macd.map((m) => m.macd);

  // Find local extremes (simplified: scan for obvious pivots)
  const pivots: number[] = [];
  for (let i = 2; i < candles.length - 2; i++) {
    const isExtreme =
      type === "bullish"
        ? prices[i] < prices[i - 1] &&
          prices[i] < prices[i - 2] &&
          prices[i] < prices[i + 1] &&
          prices[i] < prices[i + 2]
        : prices[i] > prices[i - 1] &&
          prices[i] > prices[i - 2] &&
          prices[i] > prices[i + 1] &&
          prices[i] > prices[i + 2];
    if (isExtreme) pivots.push(i);
  }

  if (pivots.length < 2) return null;

  const p1 = pivots[pivots.length - 2];
  const p2 = pivots[pivots.length - 1];

  // Price coords
  const allPrices = candles.flatMap((c) => [c.high, c.low]);
  const rawPriceMin = Math.min(...allPrices);
  const rawPriceMax = Math.max(...allPrices);
  const pricePad = (rawPriceMax - rawPriceMin) * 0.05;
  const syPrice = (v: number) =>
    scaleY(v, rawPriceMin - pricePad, rawPriceMax + pricePad, candleTop, candleBottom);

  // MACD coords
  const allMacd = macd.flatMap((m) => [m.macd, m.signal, m.histogram]);
  const rawMacdMin = Math.min(...allMacd);
  const rawMacdMax = Math.max(...allMacd);
  const absMax = Math.max(Math.abs(rawMacdMin), Math.abs(rawMacdMax)) * 1.1 || 1;
  const syMacd = (v: number) =>
    scaleY(v, -absMax, absMax, macdTop, macdBottom);

  const color = type === "bullish" ? "#00ff88" : "#ff3366";
  const cx1 = left + step * p1 + step / 2;
  const cx2 = left + step * p2 + step / 2;

  return (
    <g>
      {/* Price divergence line */}
      <line
        x1={cx1}
        y1={syPrice(prices[p1])}
        x2={cx2}
        y2={syPrice(prices[p2])}
        stroke={color}
        strokeWidth={1.5}
        strokeDasharray="4,3"
        opacity={0.8}
      />
      {/* MACD divergence line */}
      <line
        x1={cx1}
        y1={syMacd(macdVals[p1])}
        x2={cx2}
        y2={syMacd(macdVals[p2])}
        stroke={color}
        strokeWidth={1.5}
        strokeDasharray="4,3"
        opacity={0.8}
      />
      {/* Pivot dots on price */}
      <circle cx={cx1} cy={syPrice(prices[p1])} r={3} fill={color} />
      <circle cx={cx2} cy={syPrice(prices[p2])} r={3} fill={color} />
      {/* Pivot dots on MACD */}
      <circle cx={cx1} cy={syMacd(macdVals[p1])} r={3} fill={color} />
      <circle cx={cx2} cy={syMacd(macdVals[p2])} r={3} fill={color} />
    </g>
  );
}

// ─── Mini chart for multi-tf mode ─────────────────────────────────────────────

function MiniChart({
  label,
  candles,
  svgWidth,
  svgHeight,
}: {
  label: string;
  candles: CandleData[];
  svgWidth: number;
  svgHeight: number;
}) {
  const pad = { left: 36, right: 8, top: 18, bottom: 8 };
  const left = pad.left;
  const right = svgWidth - pad.right;
  const top = pad.top;
  const bottom = svgHeight - pad.bottom;

  return (
    <svg
      width="100%"
      viewBox={`0 0 ${svgWidth} ${svgHeight}`}
      style={{ display: "block" }}
    >
      <text
        x={left}
        y={12}
        fontSize={10}
        fill="#ffffff"
        fontWeight="600"
      >
        {label}
      </text>
      {renderCandlesticks(candles, left, right, top, bottom)}
    </svg>
  );
}

// ─── Legend ───────────────────────────────────────────────────────────────────

interface LegendItem {
  color: string;
  label: string;
  dashed?: boolean;
}

function Legend({ items }: { items: LegendItem[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 px-1">
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <svg width="16" height="10">
            {item.dashed ? (
              <line
                x1={0}
                y1={5}
                x2={16}
                y2={5}
                stroke={item.color}
                strokeWidth={1.5}
                strokeDasharray="3,2"
              />
            ) : (
              <rect x={0} y={2} width={16} height={6} fill={item.color} rx={1} />
            )}
          </svg>
          <span style={{ fontSize: 11, color: "#94a3b8" }}>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function InteractiveChart({
  mode,
  candles,
  macdData,
  highlights = [],
  height = 300,
  showLegend = false,
  title,
  timeframes,
}: InteractiveChartProps) {
  const svgWidth = 600; // viewBox width — scales with container
  const svgHeight = height;

  // Padding
  const padLeft = 44;
  const padRight = 10;
  const padTop = title ? 22 : 8;
  const padBottom = 16;

  // Derived MACD if not supplied
  const macd: MACDData[] =
    macdData ??
    (candles.length >= 35 ? calcMACD(candles) : []);

  // ── Multi-TF ──────────────────────────────────────────────────────────────
  if (mode === "multi-tf") {
    const tfs = timeframes ?? [];
    return (
      <div>
        {title && (
          <p style={{ fontSize: 12, color: "#94a3b8", marginBottom: 6 }}>
            {title}
          </p>
        )}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(auto-fit, minmax(160px, 1fr))`,
            gap: 8,
          }}
        >
          {tfs.map((tf, i) => (
            <div
              key={i}
              style={{
                background: "rgba(255,255,255,0.02)",
                borderRadius: 8,
                border: "1px solid rgba(255,255,255,0.06)",
                overflow: "hidden",
              }}
            >
              <MiniChart
                label={tf.label}
                candles={tf.candles}
                svgWidth={svgWidth / Math.min(tfs.length, 3)}
                svgHeight={svgHeight}
              />
            </div>
          ))}
        </div>
        {showLegend && (
          <Legend
            items={[
              { color: "#00ff88", label: "Bullish candle" },
              { color: "#ff3366", label: "Bearish candle" },
            ]}
          />
        )}
      </div>
    );
  }

  // ── Layout regions ────────────────────────────────────────────────────────
  const hasMacdPane =
    mode === "macd" || mode === "divergence" || mode === "combo";

  const candleBottom = hasMacdPane
    ? padTop + (svgHeight - padTop - padBottom) * 0.6
    : svgHeight - padBottom;
  const candleTop = padTop;
  const macdTop = hasMacdPane
    ? padTop + (svgHeight - padTop - padBottom) * 0.65
    : 0;
  const macdBottom = svgHeight - padBottom;

  const left = padLeft;
  const right = svgWidth - padRight;

  // ── Legend items by mode ──────────────────────────────────────────────────
  const legendItems: LegendItem[] = [];
  if (mode === "candlestick" || hasMacdPane) {
    legendItems.push(
      { color: "#00ff88", label: "Bullish" },
      { color: "#ff3366", label: "Bearish" }
    );
  }
  if (hasMacdPane) {
    legendItems.push(
      { color: "#00f0ff", label: "MACD", dashed: true },
      { color: "#ffaa00", label: "Signal", dashed: true },
      { color: "#00ff88", label: "Histogram +" },
      { color: "#ff3366", label: "Histogram −" }
    );
  }
  if (mode === "divergence") {
    legendItems.push(
      { color: "#00ff88", label: "Bullish div", dashed: true },
      { color: "#ff3366", label: "Bearish div", dashed: true }
    );
  }

  return (
    <div>
      <svg
        width="100%"
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        style={{ display: "block" }}
        role="img"
        aria-label={title ?? "Interactive trading chart"}
      >
        {/* Title */}
        {title && (
          <text x={left} y={14} fontSize={11} fill="#ffffff" fontWeight={600}>
            {title}
          </text>
        )}

        {/* Candlestick area */}
        {renderCandlesticks(
          candles,
          left,
          right,
          candleTop,
          candleBottom,
          highlights
        )}

        {/* MACD subplot */}
        {hasMacdPane &&
          renderMACDSubplot(macd, left, right, macdTop, macdBottom, svgWidth)}

        {/* Divergence lines */}
        {mode === "divergence" && macd.length > 0 && (
          <>
            {renderDivergenceLines(
              candles,
              macd,
              left,
              right,
              candleTop,
              candleBottom,
              macdTop,
              macdBottom,
              "bullish"
            )}
            {renderDivergenceLines(
              candles,
              macd,
              left,
              right,
              candleTop,
              candleBottom,
              macdTop,
              macdBottom,
              "bearish"
            )}
          </>
        )}

        {/* Combo crossover highlights */}
        {mode === "combo" &&
          macd.length > 1 &&
          macd.map((m, i) => {
            if (i === 0) return null;
            const prev = macd[i - 1];
            const bullCross = prev.macd < prev.signal && m.macd >= m.signal;
            const bearCross = prev.macd > prev.signal && m.macd <= m.signal;
            if (!bullCross && !bearCross) return null;
            const step = (right - left) / candles.length;
            const cx = left + step * i + step / 2;
            const c = candles[i];
            if (!c) return null;
            const prices = candles.flatMap((cd) => [cd.high, cd.low]);
            const rawMin = Math.min(...prices);
            const rawMax = Math.max(...prices);
            const pad = (rawMax - rawMin) * 0.05;
            const cy =
              scaleY(c.high, rawMin - pad, rawMax + pad, candleTop, candleBottom) - 10;
            const color = bullCross ? "#00ff88" : "#ff3366";
            const lbl = bullCross ? "Bull X" : "Bear X";
            return (
              <g key={`cross-${i}`}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={5}
                  fill="none"
                  stroke={color}
                  strokeWidth={1.5}
                />
                <text
                  x={cx}
                  y={cy - 8}
                  textAnchor="middle"
                  fontSize={8}
                  fill={color}
                >
                  {lbl}
                </text>
              </g>
            );
          })}
      </svg>

      {showLegend && legendItems.length > 0 && (
        <Legend items={legendItems} />
      )}
    </div>
  );
}

// ─── Sample Data ──────────────────────────────────────────────────────────────

export const SAMPLE_CANDLES_UPTREND: CandleData[] = (() => {
  const candles: CandleData[] = [];
  let price = 60500;
  for (let i = 0; i < 45; i++) {
    const drift = 80 + Math.random() * 120; // positive bias
    const range = 200 + Math.random() * 300;
    const open = price;
    const close = open + drift + (Math.random() - 0.3) * range;
    const high = Math.max(open, close) + Math.random() * 180;
    const low = Math.min(open, close) - Math.random() * 180;
    candles.push({
      open: Math.round(open),
      high: Math.round(high),
      low: Math.round(low),
      close: Math.round(close),
      volume: Math.round(800 + Math.random() * 1200),
    });
    price = close;
  }
  return candles;
})();

export const SAMPLE_CANDLES_DOWNTREND: CandleData[] = (() => {
  const candles: CandleData[] = [];
  let price = 65000;
  for (let i = 0; i < 45; i++) {
    const drift = -(80 + Math.random() * 120); // negative bias
    const range = 200 + Math.random() * 300;
    const open = price;
    const close = open + drift + (Math.random() - 0.7) * range;
    const high = Math.max(open, close) + Math.random() * 180;
    const low = Math.min(open, close) - Math.random() * 180;
    candles.push({
      open: Math.round(open),
      high: Math.round(high),
      low: Math.round(low),
      close: Math.round(close),
      volume: Math.round(800 + Math.random() * 1200),
    });
    price = close;
  }
  return candles;
})();

// 40 candles with clear bullish MACD cross then bearish MACD cross
export const SAMPLE_CANDLES_MACD_CROSS: CandleData[] = (() => {
  const candles: CandleData[] = [];
  let price = 61000;
  // Phase 1: 15 candles falling (builds negative MACD)
  for (let i = 0; i < 15; i++) {
    const open = price;
    const close = open - (100 + Math.random() * 200);
    const high = Math.max(open, close) + Math.random() * 150;
    const low = Math.min(open, close) - Math.random() * 150;
    candles.push({
      open: Math.round(open),
      high: Math.round(high),
      low: Math.round(low),
      close: Math.round(close),
    });
    price = close;
  }
  // Phase 2: 12 candles rallying hard (bullish cross around here)
  for (let i = 0; i < 12; i++) {
    const open = price;
    const close = open + (150 + Math.random() * 250);
    const high = Math.max(open, close) + Math.random() * 150;
    const low = Math.min(open, close) - Math.random() * 100;
    candles.push({
      open: Math.round(open),
      high: Math.round(high),
      low: Math.round(low),
      close: Math.round(close),
    });
    price = close;
  }
  // Phase 3: 13 candles dropping sharply (bearish cross)
  for (let i = 0; i < 13; i++) {
    const open = price;
    const close = open - (120 + Math.random() * 220);
    const high = Math.max(open, close) + Math.random() * 150;
    const low = Math.min(open, close) - Math.random() * 150;
    candles.push({
      open: Math.round(open),
      high: Math.round(high),
      low: Math.round(low),
      close: Math.round(close),
    });
    price = close;
  }
  return candles;
})();

// 40 candles with clear regular bullish divergence:
// price makes lower low, but MACD makes higher low
export const SAMPLE_CANDLES_DIVERGENCE: CandleData[] = (() => {
  const candles: CandleData[] = [];

  // Segment 1: drop to first low (around index 8)
  let price = 63000;
  for (let i = 0; i < 8; i++) {
    const open = price;
    const close = open - (80 + Math.random() * 150);
    const high = Math.max(open, close) + Math.random() * 120;
    const low = Math.min(open, close) - Math.random() * 120;
    candles.push({
      open: Math.round(open),
      high: Math.round(high),
      low: Math.round(low),
      close: Math.round(close),
    });
    price = close;
  }
  // First bottom: sharp low ~60500
  price = Math.min(price, 60600);
  candles.push({
    open: Math.round(price + 80),
    high: Math.round(price + 200),
    low: Math.round(price - 100),
    close: Math.round(price),
  });

  // Segment 2: bounce and then lower low (around index 20)
  for (let i = 0; i < 8; i++) {
    const open = price;
    const close = open + (50 + Math.random() * 120);
    const high = Math.max(open, close) + Math.random() * 100;
    const low = Math.min(open, close) - Math.random() * 100;
    candles.push({
      open: Math.round(open),
      high: Math.round(high),
      low: Math.round(low),
      close: Math.round(close),
    });
    price = close;
  }
  for (let i = 0; i < 6; i++) {
    const open = price;
    const close = open - (60 + Math.random() * 120);
    const high = Math.max(open, close) + Math.random() * 120;
    const low = Math.min(open, close) - Math.random() * 120;
    candles.push({
      open: Math.round(open),
      high: Math.round(high),
      low: Math.round(low),
      close: Math.round(close),
    });
    price = close;
  }
  // Second bottom: LOWER low in price ~60000 (divergence!)
  price = Math.min(price, 60100);
  candles.push({
    open: Math.round(price + 60),
    high: Math.round(price + 180),
    low: Math.round(price - 80),
    close: Math.round(price),
  });

  // Segment 3: reversal up
  for (let i = 0; i < 9; i++) {
    const open = price;
    const close = open + (100 + Math.random() * 200);
    const high = Math.max(open, close) + Math.random() * 120;
    const low = Math.min(open, close) - Math.random() * 80;
    candles.push({
      open: Math.round(open),
      high: Math.round(high),
      low: Math.round(low),
      close: Math.round(close),
    });
    price = close;
  }

  return candles.slice(0, 40);
})();

export const SAMPLE_CANDLES_MULTI_TF: { label: string; candles: CandleData[] }[] =
  (() => {
    // Daily: clear uptrend, 20 candles
    const daily: CandleData[] = [];
    let p = 60000;
    for (let i = 0; i < 20; i++) {
      const open = p;
      const close = open + (150 + Math.random() * 250);
      daily.push({
        open: Math.round(open),
        high: Math.round(Math.max(open, close) + Math.random() * 200),
        low: Math.round(Math.min(open, close) - Math.random() * 200),
        close: Math.round(close),
      });
      p = close;
    }

    // 4H: same uptrend but choppier, 20 candles
    const fourH: CandleData[] = [];
    p = 60000;
    for (let i = 0; i < 20; i++) {
      const open = p;
      const close = open + (60 + Math.random() * 150) * (Math.random() > 0.3 ? 1 : -0.5);
      fourH.push({
        open: Math.round(open),
        high: Math.round(Math.max(open, close) + Math.random() * 180),
        low: Math.round(Math.min(open, close) - Math.random() * 180),
        close: Math.round(close),
      });
      p = close;
    }

    // 1H: pullback within the uptrend (last 5 are red)
    const oneH: CandleData[] = [];
    p = 62000;
    for (let i = 0; i < 14; i++) {
      const open = p;
      const close = open + (40 + Math.random() * 100);
      oneH.push({
        open: Math.round(open),
        high: Math.round(Math.max(open, close) + Math.random() * 120),
        low: Math.round(Math.min(open, close) - Math.random() * 120),
        close: Math.round(close),
      });
      p = close;
    }
    for (let i = 0; i < 6; i++) {
      const open = p;
      const close = open - (60 + Math.random() * 120);
      oneH.push({
        open: Math.round(open),
        high: Math.round(Math.max(open, close) + Math.random() * 100),
        low: Math.round(Math.min(open, close) - Math.random() * 120),
        close: Math.round(close),
      });
      p = close;
    }

    return [
      { label: "Daily", candles: daily },
      { label: "4H", candles: fourH },
      { label: "1H", candles: oneH },
    ];
  })();
