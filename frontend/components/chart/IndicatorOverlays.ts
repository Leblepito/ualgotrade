import type { IChartApi, ISeriesApi, Time } from "lightweight-charts";
import type { DrawingState } from "@/lib/drawings";
import { renderDrawings } from "@/lib/drawings";
import type { TradeSetupData } from "@/components/funding/FundingMsbSetupPanel";
import type { ScanZone } from "@/app/(platform)/analysis/page";

// ── API response types ──

export type SrLevel = {
  y: number;
  area: number;
  date: string;
  isSupport: boolean;
};

export type SupportResistanceResponse = {
  symbol: string;
  timeframe: string;
  levels: SrLevel[];
};

export type SwingPointDto = {
  price: number;
  date: string;
  index: number;
  type: string;
};

export type MarketStructureResponse = {
  orderBlocks: Array<{
    orderBlockType: string;
    high: number;
    low: number;
    candleDate: string;
    isMitigated: boolean;
  }>;
  breakerBlocks: Array<{
    breakerBlockType: string;
    high: number;
    low: number;
    candleDate: string;
    isMitigated: boolean;
  }>;
  marketStructureBreaks: Array<{
    type: string;
    date: string;
    breakCandleDate: string;
    brokenSwingPoint: SwingPointDto;
    precedingSwingPoint: SwingPointDto;
    h0_at_break: SwingPointDto;
    l0_at_break: SwingPointDto;
    h1_at_break: SwingPointDto;
    l1_at_break: SwingPointDto;
  }>;
};

export type ElliottWaveResponse = {
  zigZagPoints: Array<{
    price: number;
    date: string;
  }>;
  wavePatterns: Array<{
    type: string;
    direction: string;
    points: Array<{
      label: string;
      price: number;
      date: string;
    }>;
  }>;
};

// ── Type helper: convert unix seconds to lightweight-charts Time ──

/** Cast a unix-seconds number to the Time branded type used by lightweight-charts. */
export function unixSecondsAsTime(seconds: number): Time {
  // lightweight-charts v4 accepts plain numbers (unix seconds) as Time for
  // time-scale data; this wrapper avoids scattering `as unknown as Time`.
  return seconds as unknown as Time;
}

/** Extract the underlying unix-seconds number from a Time value. */
export function timeAsUnixSeconds(t: Time): number {
  return t as unknown as number;
}

// ── Pure helper functions ──

export function parseApiDateToUnixSeconds(dateString: string): number | null {
  const trimmed = dateString.trim();
  const hasTimezone = /Z$|[+-]\d\d:\d\d$/.test(trimmed);
  const iso = hasTimezone ? trimmed : `${trimmed}Z`;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return Math.floor(ms / 1000);
}

export function snapToSeriesTime(unixSeconds: number, sortedTimes: number[]): number | null {
  if (!sortedTimes.length) return null;
  if (unixSeconds <= sortedTimes[0]) return sortedTimes[0];
  const last = sortedTimes[sortedTimes.length - 1];
  if (unixSeconds >= last) return last;

  let lo = 0;
  let hi = sortedTimes.length - 1;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const v = sortedTimes[mid];
    if (v === unixSeconds) return v;
    if (v < unixSeconds) lo = mid + 1;
    else hi = mid - 1;
  }

  const left = sortedTimes[Math.max(0, hi)];
  const right = sortedTimes[Math.min(sortedTimes.length - 1, lo)];
  return Math.abs(unixSeconds - left) <= Math.abs(right - unixSeconds) ? left : right;
}

export function formatPrice(value: number): string {
  if (!Number.isFinite(value)) return "";
  if (value >= 1000) return value.toFixed(2);
  if (value >= 1) return value.toFixed(4);
  return value.toFixed(6);
}

// ── Canvas drawing helpers (require a ctx reference) ──

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawBox(
  ctx: CanvasRenderingContext2D,
  candleSeries: ISeriesApi<"Candlestick">,
  x1: number,
  x2: number,
  topPrice: number,
  bottomPrice: number,
  fill: string,
  stroke: string,
): void {
  const yTop = candleSeries.priceToCoordinate(topPrice);
  const yBottom = candleSeries.priceToCoordinate(bottomPrice);
  if (yTop === null || yBottom === null) return;

  const left = Math.min(x1, x2);
  const right = Math.max(x1, x2);
  const top = Math.min(yTop, yBottom);
  const bottom = Math.max(yTop, yBottom);
  const w = right - left;
  const h = bottom - top;
  if (w <= 1 || h <= 1) return;

  const px = (n: number) => Math.round(n) + 0.5;
  ctx.fillStyle = fill;
  ctx.fillRect(left, top, w, h);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.strokeRect(px(left), px(top), Math.max(0, w - 1), Math.max(0, h - 1));
}

function drawHLine(ctx: CanvasRenderingContext2D, y: number, x1: number, x2: number, stroke: string, widthPx = 1): void {
  const px = (n: number) => Math.round(n) + 0.5;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = widthPx;
  ctx.beginPath();
  ctx.moveTo(px(x1), px(y));
  ctx.lineTo(px(x2), px(y));
  ctx.stroke();
}

function drawText(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  color: string,
  font = "12px ui-sans-serif, system-ui, -apple-system",
): void {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// ── Coordinate helpers ──

function xForDate(
  dateString: string,
  candleTimes: number[],
  timeScale: ReturnType<IChartApi["timeScale"]>,
): number | null {
  const t = parseApiDateToUnixSeconds(dateString);
  if (t === null) return null;
  const snapped = snapToSeriesTime(t, candleTimes);
  if (snapped === null) return null;
  return timeScale.timeToCoordinate(unixSecondsAsTime(snapped));
}

function xForUnixSeconds(
  t: number,
  candleTimes: number[],
  timeScale: ReturnType<IChartApi["timeScale"]>,
): number | null {
  const snapped = snapToSeriesTime(t, candleTimes);
  if (snapped === null) return null;
  return timeScale.timeToCoordinate(unixSecondsAsTime(snapped));
}

// ── Overlay drawing parameters ──

export interface OverlayRefs {
  chart: IChartApi;
  candleSeries: ISeriesApi<"Candlestick">;
  candleTimes: number[];
}

export interface OverlayIndicatorData {
  enabledIndicators: Record<string, boolean>;
  sr: SupportResistanceResponse | null;
  ms: MarketStructureResponse | null;
  ew: ElliottWaveResponse | null;
  activeSetup: TradeSetupData | null | undefined;
  drawingState: DrawingState;
  tempDrawing: import("@/lib/drawings").Drawing | null;
  scanZones?: ScanZone[];
}

export interface OverlayCanvasInfo {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
}

// ── Main overlay draw function ──

export function drawIndicatorOverlays(
  refs: OverlayRefs,
  data: OverlayIndicatorData,
  canvasInfo: OverlayCanvasInfo,
): void {
  const { chart, candleSeries, candleTimes } = refs;
  const { ctx, width, height } = canvasInfo;

  if (!candleTimes.length) return;

  const timeScale = chart.timeScale();
  const paneWidth = timeScale.width() || width;
  const paneHeight = height;

  const xEnd = paneWidth - 1;
  const isCompact = paneWidth < 420;
  const px = (n: number) => Math.round(n) + 0.5;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, paneWidth, paneHeight);
  ctx.clip();

  const xForDateLocal = (dateString: string) => xForDate(dateString, candleTimes, timeScale);
  const xForUnixSecondsLocal = (t: number) => xForUnixSeconds(t, candleTimes, timeScale);

  const xRightForBlocks = (() => {
    const lastUnix = candleTimes[candleTimes.length - 1];
    const prevUnix = candleTimes.length > 1 ? candleTimes[candleTimes.length - 2] : null;
    const xLast = timeScale.timeToCoordinate(unixSecondsAsTime(lastUnix));
    const xPrev = prevUnix !== null ? timeScale.timeToCoordinate(unixSecondsAsTime(prevUnix)) : null;
    const barStep = xLast !== null && xPrev !== null ? Math.max(1, Math.abs(xLast - xPrev)) : 8;
    const xFuture = xLast !== null ? xLast + barStep * 10 : xEnd;
    return Math.min(xEnd, xFuture);
  })();

  // ── Support / Resistance zones ──
  if (data.enabledIndicators["support-resistance"] && data.sr?.levels?.length) {
    for (const level of data.sr.levels) {
      const xStart = xForDateLocal(level.date);
      if (xStart === null) continue;

      const top = Math.max(level.y, level.area);
      const bottom = Math.min(level.y, level.area);
      const isSupport = level.isSupport;

      const fill = isSupport ? "rgba(34, 197, 94, 0.06)" : "rgba(239, 68, 68, 0.06)";
      const stroke = isSupport ? "rgba(34, 197, 94, 0.45)" : "rgba(239, 68, 68, 0.45)";
      const strokeBright = isSupport ? "rgba(34, 197, 94, 0.75)" : "rgba(239, 68, 68, 0.75)";

      drawBox(ctx, candleSeries, xStart, xEnd, top, bottom, fill, stroke);

      const yTop = candleSeries.priceToCoordinate(top);
      const yBottom = candleSeries.priceToCoordinate(bottom);

      if (yTop !== null && yBottom !== null) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        drawHLine(ctx, yTop, xStart, xEnd, stroke, 1);
        drawHLine(ctx, yBottom, xStart, xEnd, stroke, 1);
        ctx.restore();

        const labelX = Math.max(8, xStart + 6);
        const labelY = (yTop + yBottom) / 2;
        const label = isSupport ? "SUP" : "RES";

        ctx.font = "bold 9px ui-sans-serif, system-ui, -apple-system";
        const metrics = ctx.measureText(label);
        const pillW = metrics.width + 8;
        const pillH = 14;
        const pillX = labelX - 4;
        const pillY = labelY - 7;

        ctx.fillStyle = isSupport ? "rgba(34, 197, 94, 0.15)" : "rgba(239, 68, 68, 0.15)";
        roundRect(ctx, pillX, pillY, pillW, pillH, 3);
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        roundRect(ctx, pillX, pillY, pillW, pillH, 3);
        ctx.stroke();

        ctx.fillStyle = strokeBright;
        ctx.fillText(label, labelX, labelY + 3);

        if (!isCompact) {
          const priceFont = "9px ui-sans-serif, system-ui, -apple-system";
          ctx.font = priceFont;

          const topPriceText = formatPrice(top);
          const topMetrics = ctx.measureText(topPriceText);
          const priceX = paneWidth - topMetrics.width - 8;

          ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
          roundRect(ctx, priceX - 4, yTop - 8, topMetrics.width + 8, 13, 3);
          ctx.fill();
          ctx.fillStyle = stroke;
          ctx.fillText(topPriceText, priceX, yTop + 2);

          const bottomPriceText = formatPrice(bottom);
          const bottomMetrics = ctx.measureText(bottomPriceText);
          const bottomPriceX = paneWidth - bottomMetrics.width - 8;

          ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
          roundRect(ctx, bottomPriceX - 4, yBottom - 8, bottomMetrics.width + 8, 13, 3);
          ctx.fill();
          ctx.fillStyle = stroke;
          ctx.fillText(bottomPriceText, bottomPriceX, yBottom + 2);
        }
      }
    }
  }

  // ── Order Blocks & Breaker Blocks ──
  if (data.enabledIndicators["market-structure"] && data.ms) {
    for (const ob of (data.ms.orderBlocks ?? []).filter((x) => !x.isMitigated)) {
      const xStart = xForDateLocal(ob.candleDate);
      if (xStart === null) continue;

      const isBullish = ob.orderBlockType.startsWith("Bu");
      const fill = isBullish ? "rgba(34, 197, 94, 0.18)" : "rgba(239, 68, 68, 0.18)";
      const stroke = isBullish ? "rgba(34, 197, 94, 0.9)" : "rgba(239, 68, 68, 0.9)";
      drawBox(ctx, candleSeries, xStart, xRightForBlocks, ob.high, ob.low, fill, stroke);

      if (!isCompact && xStart > 0 && xStart < paneWidth) {
        const yTop = candleSeries.priceToCoordinate(ob.high);
        if (yTop !== null) {
          ctx.font = "bold 9px ui-sans-serif, system-ui, -apple-system";
          const metrics = ctx.measureText(ob.orderBlockType);
          const xText = Math.max(6, Math.min(xRightForBlocks - metrics.width - 6, paneWidth - metrics.width - 6));
          drawText(ctx, Math.max(xStart + 6, xText), Math.max(14, yTop + 14), ob.orderBlockType, stroke, ctx.font);
        }
      }
    }

    for (const bb of (data.ms.breakerBlocks ?? []).filter((x) => !x.isMitigated)) {
      const xStart = xForDateLocal(bb.candleDate);
      if (xStart === null) continue;

      const isBullish = bb.breakerBlockType.startsWith("Bu");
      const fill = isBullish ? "rgba(34, 197, 94, 0.18)" : "rgba(239, 68, 68, 0.18)";
      const stroke = isBullish ? "rgba(34, 197, 94, 0.9)" : "rgba(239, 68, 68, 0.9)";
      drawBox(ctx, candleSeries, xStart, xRightForBlocks, bb.high, bb.low, fill, stroke);

      if (!isCompact && xStart > 0 && xStart < paneWidth) {
        const yTop = candleSeries.priceToCoordinate(bb.high);
        if (yTop !== null) {
          ctx.font = "bold 9px ui-sans-serif, system-ui, -apple-system";
          const metrics = ctx.measureText(bb.breakerBlockType);
          const xText = Math.max(6, Math.min(xRightForBlocks - metrics.width - 6, paneWidth - metrics.width - 6));
          drawText(ctx, Math.max(xStart + 6, xText), Math.max(14, yTop + 14), bb.breakerBlockType, stroke, ctx.font);
        }
      }
    }

    // ── Market Structure Breaks (MSB) ──
    for (const msb of data.ms.marketStructureBreaks ?? []) {
      const isBullish = msb.type === "Bullish";
      const stroke = isBullish ? "rgba(34, 197, 94, 0.9)" : "rgba(239, 68, 68, 0.9)";

      const h0 = msb.h0_at_break;
      const h1 = msb.h1_at_break;
      const l0 = msb.l0_at_break;
      const l1 = msb.l1_at_break;

      const x1 = xForDateLocal(isBullish ? h1.date : l1.date);
      const x2 = xForDateLocal(isBullish ? h0.date : l0.date);
      const yLevel = candleSeries.priceToCoordinate(isBullish ? h1.price : l1.price);
      if (x1 === null || x2 === null || yLevel === null) continue;

      ctx.save();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(px(Math.min(x1, x2)), px(yLevel));
      ctx.lineTo(px(Math.max(x1, x2)), px(yLevel));
      ctx.stroke();

      if (!isCompact) {
        const xLabelA = xForDateLocal(isBullish ? h1.date : l1.date);
        const xLabelB = xForDateLocal(isBullish ? l0.date : h0.date);
        if (xLabelA !== null && xLabelB !== null) {
          const label = "MSB";
          const xLabel = (xLabelA + xLabelB) / 2;
          const labelY = isBullish ? yLevel - 10 : yLevel + 16;

          ctx.font = "bold 10px ui-sans-serif, system-ui, -apple-system";
          const w = ctx.measureText(label).width;
          const xText = xLabel - w / 2;

          ctx.lineWidth = 3;
          ctx.strokeStyle = "rgba(0, 0, 0, 0.85)";
          ctx.strokeText(label, xText, labelY);
          ctx.fillStyle = stroke;
          ctx.fillText(label, xText, labelY);
        }
      }

      ctx.restore();
    }
  }

  // ── FVG zones from scan data ──
  const scanZones = data.scanZones || [];
  const fvgZones = scanZones.filter(z => z.type === "fvg");
  for (const fvg of fvgZones) {
    const xDate = xForDateLocal(fvg.candle_date);
    if (xDate == null) continue;
    const yHigh = candleSeries.priceToCoordinate(fvg.high);
    const yLow = candleSeries.priceToCoordinate(fvg.low);
    if (yHigh == null || yLow == null) continue;

    const xRight = xRightForBlocks;

    // Fill
    ctx.fillStyle = fvg.subtype === "bullish"
      ? "rgba(0, 255, 136, 0.08)"
      : "rgba(255, 51, 102, 0.08)";
    ctx.fillRect(xDate, Math.min(yHigh, yLow), xRight - xDate, Math.abs(yLow - yHigh));

    // Dashed border
    ctx.strokeStyle = fvg.subtype === "bullish" ? "rgba(0,255,136,0.25)" : "rgba(255,51,102,0.25)";
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(xDate, Math.min(yHigh, yLow), xRight - xDate, Math.abs(yLow - yHigh));
    ctx.setLineDash([]);

    // Label
    ctx.font = "10px monospace";
    ctx.fillStyle = fvg.subtype === "bullish" ? "#00ff88" : "#ff3366";
    ctx.fillText("FVG", xDate + 4, Math.min(yHigh, yLow) + 12);
  }

  // ── Elliott Wave patterns ──
  if (data.enabledIndicators["elliott-wave"] && data.ew) {
    const chartFirstTime = candleTimes[0] ?? 0;
    const chartLastTime = candleTimes[candleTimes.length - 1] ?? Infinity;

    for (const pattern of data.ew.wavePatterns ?? []) {
      const pts = [...(pattern.points ?? [])]
        .map((p) => ({ t: parseApiDateToUnixSeconds(p.date), price: p.price, label: p.label }))
        .filter((p): p is { t: number; price: number; label: string } => p.t !== null)
        .sort((a, b) => a.t - b.t);

      if (pts.length < 2) continue;

      const patternEnd = pts[pts.length - 1].t;
      const patternStart = pts[0].t;
      if (patternEnd < chartFirstTime || patternStart > chartLastTime) continue;

      const color = pattern.direction === "Bullish" ? "rgba(34, 211, 238, 0.65)" : "rgba(251, 113, 133, 0.65)";

      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const x = xForUnixSecondsLocal(pts[i].t);
        const y = candleSeries.priceToCoordinate(pts[i].price);
        if (x === null || y === null) continue;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (!isCompact) {
        const first = pts[0];
        const x0 = xForUnixSecondsLocal(first.t);
        const y0 = candleSeries.priceToCoordinate(first.price);
        if (x0 !== null && y0 !== null) {
          drawText(
            ctx,
            x0 + 6,
            y0 - 10,
            `${pattern.type} (${pattern.direction})`,
            "rgba(226, 232, 240, 0.85)",
            "11px ui-sans-serif, system-ui, -apple-system",
          );
        }
      }

      for (const p of pts) {
        const x = xForUnixSecondsLocal(p.t);
        const y = candleSeries.priceToCoordinate(p.price);
        if (x === null || y === null) continue;
        if (!isCompact) drawText(ctx, x + 4, y - 6, p.label, color);
      }
    }
  }

  // ── User drawings ──
  const priceToYFn = (price: number) => candleSeries.priceToCoordinate(price) as number | null;
  const timeToXFn = (time: number) => {
    const coord = timeScale.timeToCoordinate(time as Time);
    return coord as number | null;
  };
  const stateForRender: DrawingState = data.tempDrawing
    ? { ...data.drawingState, activeDrawing: data.tempDrawing, isDrawing: true }
    : data.drawingState;
  renderDrawings(ctx, stateForRender, priceToYFn, timeToXFn, paneWidth, paneHeight);

  // ── Trade Setup Lines (Entry / SL / TP) ──
  const setup = data.activeSetup;
  if (setup) {
    const yEntry = candleSeries.priceToCoordinate(setup.entryPrice);
    const ySl = candleSeries.priceToCoordinate(setup.stopLoss);
    const yTp = candleSeries.priceToCoordinate(setup.takeProfit);

    if (yEntry !== null && ySl !== null && yTp !== null) {
      // Risk zone fill
      const riskTop = Math.min(yEntry, ySl);
      const riskBottom = Math.max(yEntry, ySl);
      ctx.fillStyle = "rgba(239, 68, 68, 0.04)";
      ctx.fillRect(0, riskTop, paneWidth, riskBottom - riskTop);

      // Reward zone fill
      const rewardTop = Math.min(yEntry, yTp);
      const rewardBottom = Math.max(yEntry, yTp);
      ctx.fillStyle = "rgba(34, 197, 94, 0.04)";
      ctx.fillRect(0, rewardTop, paneWidth, rewardBottom - rewardTop);

      // Entry line (blue dashed)
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = "rgba(59, 130, 246, 0.8)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, px(yEntry));
      ctx.lineTo(paneWidth, px(yEntry));
      ctx.stroke();
      ctx.restore();

      // SL line (red dashed)
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "rgba(239, 68, 68, 0.8)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, px(ySl));
      ctx.lineTo(paneWidth, px(ySl));
      ctx.stroke();
      ctx.restore();

      // TP line (green dashed)
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "rgba(34, 197, 94, 0.8)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, px(yTp));
      ctx.lineTo(paneWidth, px(yTp));
      ctx.stroke();
      ctx.restore();

      // Labels
      const labelFont = "bold 9px ui-sans-serif, system-ui, -apple-system";

      // Entry label
      ctx.font = labelFont;
      const entryLabel = `ENTRY ${formatPrice(setup.entryPrice)}`;
      const entryMetrics = ctx.measureText(entryLabel);
      ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      roundRect(ctx, paneWidth - entryMetrics.width - 12, yEntry - 8, entryMetrics.width + 8, 14, 3);
      ctx.fill();
      ctx.fillStyle = "rgba(59, 130, 246, 0.9)";
      ctx.fillText(entryLabel, paneWidth - entryMetrics.width - 8, yEntry + 3);

      // SL label
      const slLabel = `SL ${formatPrice(setup.stopLoss)}`;
      const slMetrics = ctx.measureText(slLabel);
      ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      roundRect(ctx, paneWidth - slMetrics.width - 12, ySl - 8, slMetrics.width + 8, 14, 3);
      ctx.fill();
      ctx.fillStyle = "rgba(239, 68, 68, 0.9)";
      ctx.fillText(slLabel, paneWidth - slMetrics.width - 8, ySl + 3);

      // TP label
      const tpLabel = `TP ${formatPrice(setup.takeProfit)}`;
      const tpMetrics = ctx.measureText(tpLabel);
      ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      roundRect(ctx, paneWidth - tpMetrics.width - 12, yTp - 8, tpMetrics.width + 8, 14, 3);
      ctx.fill();
      ctx.fillStyle = "rgba(34, 197, 94, 0.9)";
      ctx.fillText(tpLabel, paneWidth - tpMetrics.width - 8, yTp + 3);

      // R:R badge
      const risk = Math.abs(setup.entryPrice - setup.stopLoss);
      const reward = Math.abs(setup.takeProfit - setup.entryPrice);
      const rrVal = risk > 0 ? (reward / risk).toFixed(1) : "—";
      const rrLabel = `1:${rrVal} R:R`;
      ctx.font = "bold 10px ui-sans-serif, system-ui, -apple-system";
      const rrMetrics = ctx.measureText(rrLabel);
      const rrX = 8;
      const rrY = (yEntry + yTp) / 2;
      ctx.fillStyle = "rgba(34, 197, 94, 0.15)";
      roundRect(ctx, rrX, rrY - 8, rrMetrics.width + 10, 16, 4);
      ctx.fill();
      ctx.strokeStyle = "rgba(34, 197, 94, 0.4)";
      ctx.lineWidth = 1;
      roundRect(ctx, rrX, rrY - 8, rrMetrics.width + 10, 16, 4);
      ctx.stroke();
      ctx.fillStyle = "rgba(34, 197, 94, 0.9)";
      ctx.fillText(rrLabel, rrX + 5, rrY + 4);
    }
  }

  ctx.restore();
}
