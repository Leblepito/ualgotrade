import { lazy, type ComponentType } from "react";

export interface WidgetConfig {
  type: string;
  title: string;
  defaultW: number;
  defaultH: number;
  minW?: number;
  minH?: number;
}

export const WIDGET_REGISTRY: Record<string, WidgetConfig> = {
  "pnl-summary": { type: "pnl-summary", title: "PnL Özeti", defaultW: 4, defaultH: 2, minW: 3, minH: 2 },
  "active-bots": { type: "active-bots", title: "Aktif Botlar", defaultW: 4, defaultH: 3, minW: 3, minH: 2 },
  "live-trades": { type: "live-trades", title: "Açık Pozisyonlar", defaultW: 6, defaultH: 3, minW: 4, minH: 2 },
  "ai-signals": { type: "ai-signals", title: "AI Sinyalleri", defaultW: 4, defaultH: 3, minW: 3, minH: 2 },
  "price-chart": { type: "price-chart", title: "Fiyat Grafiği", defaultW: 6, defaultH: 4, minW: 4, minH: 3 },
  "risk-monitor": { type: "risk-monitor", title: "Risk Monitör", defaultW: 4, defaultH: 2, minW: 3, minH: 2 },
};

export const WIDGET_COMPONENTS: Record<string, ComponentType> = {
  "pnl-summary": lazy(() => import("./widgets/PnlSummary")),
  "active-bots": lazy(() => import("./widgets/ActiveBots")),
  "live-trades": lazy(() => import("./widgets/LiveTrades")),
  "ai-signals": lazy(() => import("./widgets/AiSignals")),
  "price-chart": lazy(() => import("./widgets/PriceChart")),
  "risk-monitor": lazy(() => import("./widgets/RiskMonitor")),
};

export const DEFAULT_LAYOUT = [
  { i: "pnl-summary", x: 0, y: 0, w: 4, h: 2 },
  { i: "active-bots", x: 4, y: 0, w: 4, h: 3 },
  { i: "risk-monitor", x: 8, y: 0, w: 4, h: 2 },
  { i: "live-trades", x: 0, y: 3, w: 6, h: 3 },
  { i: "ai-signals", x: 6, y: 3, w: 6, h: 3 },
  { i: "price-chart", x: 0, y: 6, w: 12, h: 4 },
];
