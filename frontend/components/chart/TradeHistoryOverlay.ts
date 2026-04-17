import type { ISeriesApi, SeriesMarker, Time } from "lightweight-charts";
import { createSeriesMarkers } from "lightweight-charts";

export interface ClosedTrade {
  symbol: string;
  side: string;
  entryPrice: number;
  exitPrice: number;
  realizedPnl: number;
  realizedPnlPct: number;
  entryTime: number; // unix seconds
  exitTime: number; // unix seconds
  durationSeconds: number;
}

/**
 * Build lightweight-charts SeriesMarker[] for closed trades.
 *
 * - Entry: arrowUp (LONG) / arrowDown (SHORT) at entryTime/entryPrice
 * - Exit: circle at exitTime/exitPrice
 * - Color: green (#22c55e) if profitable, red (#ef4444) if loss
 * - Text: entry shows "L $price" or "S $price", exit shows "+X.X%" or "-X.X%"
 * - Markers are sorted by time (required by lightweight-charts)
 */
export function buildTradeMarkers(
  trades: ClosedTrade[],
): SeriesMarker<Time>[] {
  const markers: SeriesMarker<Time>[] = [];

  for (const t of trades) {
    const isProfit = t.realizedPnl >= 0;
    const color = isProfit ? "#22c55e" : "#ef4444";
    const isLong = t.side.toUpperCase() === "LONG" || t.side.toUpperCase() === "BUY";

    // Entry marker
    markers.push({
      time: t.entryTime as Time,
      position: isLong ? "belowBar" : "aboveBar",
      color,
      shape: isLong ? "arrowUp" : "arrowDown",
      text: `${isLong ? "L" : "S"} $${t.entryPrice.toLocaleString()}`,
    });

    // Exit marker
    const pctStr = (t.realizedPnlPct ?? 0) >= 0
      ? `+${(t.realizedPnlPct ?? 0).toFixed(1)}%`
      : `${(t.realizedPnlPct ?? 0).toFixed(1)}%`;

    markers.push({
      time: t.exitTime as Time,
      position: isLong ? "aboveBar" : "belowBar",
      color,
      shape: "circle",
      text: pctStr,
    });
  }

  // lightweight-charts requires markers sorted ascending by time
  markers.sort((a, b) => (a.time as number) - (b.time as number));
  return markers;
}

/**
 * Apply closed-trade markers to a candlestick series.
 * Returns a remove function that clears the markers.
 */
export function applyTradeHistoryOverlay(
  series: ISeriesApi<"Candlestick">,
  trades: ClosedTrade[],
): () => void {
  const markers = buildTradeMarkers(trades);
  const plugin = createSeriesMarkers(series, markers);

  return () => {
    plugin.detach();
  };
}
