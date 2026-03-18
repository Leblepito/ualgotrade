import type { ISeriesApi, IPriceLine } from "lightweight-charts";
import { LineStyle } from "lightweight-charts";

export interface SealOverlayData {
  entry: number;
  tp1: number;
  tp2: number;
  sl: number;
  side: "LONG" | "SHORT" | "BOTH";
  tp1Filled: boolean;
  tp2Filled: boolean;
}

export function addPositionOverlay(
  series: ISeriesApi<"Candlestick">,
  data: SealOverlayData
): IPriceLine[] {
  const lines: IPriceLine[] = [];
  const isLong = data.side !== "SHORT";

  // Entry line
  lines.push(
    series.createPriceLine({
      price: data.entry,
      color: "#ffffff",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: `ENTRY $${data.entry.toLocaleString()}`,
    })
  );

  // TP1 line
  if (!data.tp1Filled) {
    const tp1Pct = isLong
      ? ((data.tp1 - data.entry) / data.entry) * 100
      : ((data.entry - data.tp1) / data.entry) * 100;
    lines.push(
      series.createPriceLine({
        price: data.tp1,
        color: "#00ff88",
        lineWidth: 2,
        lineStyle: LineStyle.Solid,
        axisLabelVisible: true,
        title: `TP1 $${data.tp1.toLocaleString()} (+${tp1Pct.toFixed(2)}%)`,
      })
    );
  } else {
    lines.push(
      series.createPriceLine({
        price: data.tp1,
        color: "#666666",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: "TP1 (FILLED)",
      })
    );
  }

  // TP2 line
  if (!data.tp2Filled) {
    const tp2Pct = isLong
      ? ((data.tp2 - data.entry) / data.entry) * 100
      : ((data.entry - data.tp2) / data.entry) * 100;
    lines.push(
      series.createPriceLine({
        price: data.tp2,
        color: "#00cc66",
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: true,
        title: `TP2 $${data.tp2.toLocaleString()} (+${tp2Pct.toFixed(2)}%)`,
      })
    );
  } else {
    lines.push(
      series.createPriceLine({
        price: data.tp2,
        color: "#666666",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: "TP2 (FILLED)",
      })
    );
  }

  // SL line
  const slPct = isLong
    ? ((data.entry - data.sl) / data.entry) * 100
    : ((data.sl - data.entry) / data.entry) * 100;
  lines.push(
    series.createPriceLine({
      price: data.sl,
      color: "#ff3366",
      lineWidth: 2,
      lineStyle: LineStyle.Solid,
      axisLabelVisible: true,
      title: `SL $${data.sl.toLocaleString()} (-${slPct.toFixed(2)}%)`,
    })
  );

  return lines;
}

export function removePositionOverlay(
  series: ISeriesApi<"Candlestick">,
  lines: IPriceLine[]
): void {
  for (const line of lines) {
    try {
      series.removePriceLine(line);
    } catch {
      // Line may already be removed if series was recreated
    }
  }
}
