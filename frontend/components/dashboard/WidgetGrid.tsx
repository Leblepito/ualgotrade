"use client";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { useState, useCallback, useMemo, useEffect } from "react";
// react-grid-layout v2: proper named exports
import { ResponsiveGridLayout, verticalCompactor, useContainerWidth, type LayoutItem, type Layout } from "react-grid-layout";
import { Button } from "@/components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, RotateCcw } from "lucide-react";
import WidgetWrapper from "./WidgetWrapper";
import { WIDGET_REGISTRY, WIDGET_COMPONENTS, DEFAULT_LAYOUT } from "./WidgetRegistry";
import useSWR from "swr";
import { getJson } from "@/lib/auth";

const STORAGE_KEY = "u2algo-dashboard-layout";
const WIDGETS_KEY = "u2algo-dashboard-widgets";

interface PortfolioSummary {
  totalPnl: number;
  winRate: number;
  balance: number;
  dailyPnl: number;
}

interface RiskStatus {
  drawdownPct: number;
  dailyTradeCount: number;
  killSwitchActive: boolean;
}

function AccountSummaryBar() {
  const { data: portfolio } = useSWR<PortfolioSummary>(
    "/api/portfolio/summary",
    getJson,
    { refreshInterval: 30000 }
  );
  const { data: risk } = useSWR<RiskStatus>(
    "/api/risk/status",
    getJson,
    { refreshInterval: 5000 }
  );

  const balance = portfolio?.balance ?? 0;
  const dailyPnl = portfolio?.dailyPnl ?? 0;
  const dailyPositive = dailyPnl >= 0;
  const drawdown = risk?.drawdownPct ?? 0;
  const killActive = risk?.killSwitchActive ?? false;

  // Risk meter color
  const riskColor = drawdown >= 15 ? "text-[#ff3366]" : drawdown >= 10 ? "text-[#ffaa00]" : "text-[#00ff88]";
  const riskBg = drawdown >= 15 ? "bg-[#ff3366]" : drawdown >= 10 ? "bg-[#ffaa00]" : "bg-[#00ff88]";

  return (
    <div
      className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/[0.06]"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center gap-4 sm:gap-8">
        {/* Account Value */}
        <div>
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-medium">Account Value</p>
          <p className="font-mono-nums text-xl sm:text-2xl text-white font-semibold leading-tight">
            ${balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        {/* Daily PnL */}
        <div>
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-medium">Daily PnL</p>
          <p className={`font-mono-nums text-base sm:text-lg font-semibold leading-tight ${dailyPositive ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
            {dailyPositive ? "+" : ""}{dailyPnl.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            <span className="text-xs ml-1.5 opacity-70">USDT</span>
          </p>
        </div>
        {/* Win Rate */}
        <div className="hidden md:block">
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-medium">Win Rate</p>
          <p className="font-mono-nums text-base text-white font-semibold leading-tight">
            {portfolio?.winRate != null ? `${portfolio.winRate.toFixed(1)}%` : "--"}
          </p>
        </div>
      </div>

      {/* Risk Meter */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-medium">Drawdown</p>
            <p className={`font-mono-nums text-sm font-bold ${riskColor}`}>
              {(drawdown ?? 0).toFixed(1)}%
            </p>
          </div>
          {/* Mini bar */}
          <div className="w-16 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${riskBg}`}
              style={{ width: `${Math.min(drawdown / 20 * 100, 100)}%` }}
            />
          </div>
        </div>
        {/* Kill Switch */}
        {killActive && (
          <div className="px-2.5 py-1 rounded-lg bg-[#ff3366]/10 border border-[#ff3366]/30 text-[#ff3366] text-[10px] font-bold uppercase tracking-wider animate-pulse" aria-live="assertive">
            Kill Switch Active
          </div>
        )}
      </div>
    </div>
  );
}

export default function WidgetGrid() {
  const { width, containerRef } = useContainerWidth();
  const [layouts, setLayouts] = useState<LayoutItem[]>([...DEFAULT_LAYOUT]);
  const [activeWidgets, setActiveWidgets] = useState<string[]>(DEFAULT_LAYOUT.map((l) => l.i));

  useEffect(() => {
    try {
      const savedLayout = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- initialising from localStorage on mount
      if (savedLayout) setLayouts(JSON.parse(savedLayout));
      const savedWidgets = localStorage.getItem(WIDGETS_KEY);
      if (savedWidgets) setActiveWidgets(JSON.parse(savedWidgets));
    } catch { /* use defaults */ }
  }, []);
  const [minimized, setMinimized] = useState<Set<string>>(new Set());

  const onLayoutChange = useCallback((layout: Layout) => {
    const mutable = [...layout] as LayoutItem[];
    setLayouts(mutable);
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(mutable));
    }
  }, []);

  const addWidget = useCallback((type: string) => {
    const config = WIDGET_REGISTRY[type];
    if (!config || activeWidgets.includes(type)) return;
    const newItem: LayoutItem = {
      i: type, x: 0, y: Infinity, w: config.defaultW, h: config.defaultH,
      minW: config.minW, minH: config.minH,
    };
    const updated = [...activeWidgets, type];
    setActiveWidgets(updated);
    setLayouts((prev) => [...prev, newItem]);
    localStorage.setItem(WIDGETS_KEY, JSON.stringify(updated));
  }, [activeWidgets]);

  const removeWidget = useCallback((type: string) => {
    const updated = activeWidgets.filter((w) => w !== type);
    setActiveWidgets(updated);
    setLayouts((prev) => prev.filter((l) => l.i !== type));
    localStorage.setItem(WIDGETS_KEY, JSON.stringify(updated));
  }, [activeWidgets]);

  const resetLayout = useCallback(() => {
    const defaultWidgets = DEFAULT_LAYOUT.map((l) => l.i);
    setLayouts([...DEFAULT_LAYOUT]);
    setActiveWidgets(defaultWidgets);
    setMinimized(new Set());
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_LAYOUT));
    localStorage.setItem(WIDGETS_KEY, JSON.stringify(defaultWidgets));
  }, []);

  const toggleMinimize = useCallback((type: string) => {
    setMinimized((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type); else next.add(type);
      return next;
    });
  }, []);

  const availableWidgets = useMemo(
    () => Object.entries(WIDGET_REGISTRY).filter(([key]) => !activeWidgets.includes(key)),
    [activeWidgets]
  );

  return (
    <div className="w-full" ref={containerRef}>
      {/* Account Summary Top Bar */}
      <AccountSummaryBar />

      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 sm:px-6 py-3">
        <h1 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Dashboard</h1>
        <div className="flex gap-2">
          {availableWidgets.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex items-center gap-1 h-7 rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 text-[10px] font-semibold text-slate-400 hover:bg-white/[0.05] hover:text-white transition-colors">
                <Plus className="h-3.5 w-3.5" /> Widget Ekle
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {availableWidgets.map(([key, config]) => (
                  <DropdownMenuItem key={key} onClick={() => addWidget(key)}>
                    {config.title}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={resetLayout}
            className="h-7 text-[10px] text-slate-500 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5 mr-1" /> Sifirla
          </Button>
        </div>
      </div>

      <div className="px-2 sm:px-4">
        <ResponsiveGridLayout
          width={width ?? 1200}
          layouts={{ lg: layouts }}
          breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480 }}
          cols={{ lg: 12, md: 8, sm: 4, xs: 2 }}
          rowHeight={80}
          onLayoutChange={onLayoutChange}
          dragConfig={{ handle: ".drag-handle" }}
          compactor={verticalCompactor}
          margin={[10, 10]}
        >
          {activeWidgets.map((type) => {
            const config = WIDGET_REGISTRY[type];
            const WidgetComponent = WIDGET_COMPONENTS[type];
            if (!config || !WidgetComponent) return null;
            return (
              <div key={type}>
                <WidgetWrapper
                  title={config.title}
                  onRemove={() => removeWidget(type)}
                  onMinimize={() => toggleMinimize(type)}
                  minimized={minimized.has(type)}
                >
                  <WidgetComponent />
                </WidgetWrapper>
              </div>
            );
          })}
        </ResponsiveGridLayout>
      </div>
    </div>
  );
}
