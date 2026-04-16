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
  quantity?: number;
  positionSizeUsdt?: number;
}

export function addPositionOverlay(
  series: ISeriesApi<"Candlestick">,
  data: SealOverlayData
): IPriceLine[] {
  const lines: IPriceLine[] = [];
  const sideLabel = data.side === "SHORT" ? "SHORT" : "LONG";

  // Entry line — 2px dashed blue
  lines.push(
    series.createPriceLine({
      price: data.entry,
      color: "#3b82f6",
      lineWidth: 2,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: `${sideLabel} $${data.entry.toLocaleString()}`,
    })
  );

  // TP1 line
  if (!data.tp1Filled) {
    lines.push(
      series.createPriceLine({
        price: data.tp1,
        color: "#22c55e",
        lineWidth: 1,
        lineStyle: LineStyle.Solid,
        axisLabelVisible: true,
        title: "TP1",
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
    lines.push(
      series.createPriceLine({
        price: data.tp2,
        color: "rgba(34,197,94,0.5)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: "TP2",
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

  // SL line — 1px solid red
  lines.push(
    series.createPriceLine({
      price: data.sl,
      color: "#ef4444",
      lineWidth: 1,
      lineStyle: LineStyle.Solid,
      axisLabelVisible: true,
      title: "SL",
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
