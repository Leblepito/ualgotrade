"use client";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { useState, useCallback, useMemo } from "react";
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

const STORAGE_KEY = "u2algo-dashboard-layout";
const WIDGETS_KEY = "u2algo-dashboard-widgets";

function loadLayout(): LayoutItem[] {
  if (typeof window === "undefined") return [...DEFAULT_LAYOUT];
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [...DEFAULT_LAYOUT];
  } catch { return [...DEFAULT_LAYOUT]; }
}

function loadWidgets(): string[] {
  if (typeof window === "undefined") return DEFAULT_LAYOUT.map((l) => l.i);
  try {
    const saved = localStorage.getItem(WIDGETS_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_LAYOUT.map((l) => l.i);
  } catch { return DEFAULT_LAYOUT.map((l) => l.i); }
}

export default function WidgetGrid() {
  const { width, containerRef } = useContainerWidth();
  const [layouts, setLayouts] = useState<LayoutItem[]>(loadLayout);
  const [activeWidgets, setActiveWidgets] = useState<string[]>(loadWidgets);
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
      next.has(type) ? next.delete(type) : next.add(type);
      return next;
    });
  }, []);

  const availableWidgets = useMemo(
    () => Object.entries(WIDGET_REGISTRY).filter(([key]) => !activeWidgets.includes(key)),
    [activeWidgets]
  );

  return (
    <div className="w-full" ref={containerRef}>
      <div className="flex items-center justify-between mb-4 px-1">
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <div className="flex gap-2">
          {availableWidgets.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex items-center gap-1 h-7 rounded-md border border-border bg-background px-2.5 text-sm font-medium shadow-xs hover:bg-accent hover:text-accent-foreground transition-colors">
                <Plus className="h-4 w-4" /> Widget Ekle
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
          <Button variant="ghost" size="sm" onClick={resetLayout}>
            <RotateCcw className="h-4 w-4 mr-1" /> Sıfırla
          </Button>
        </div>
      </div>

      <ResponsiveGridLayout
        width={width ?? 1200}
        layouts={{ lg: layouts }}
        breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480 }}
        cols={{ lg: 12, md: 8, sm: 4, xs: 2 }}
        rowHeight={80}
        onLayoutChange={onLayoutChange}
        dragConfig={{ handle: ".drag-handle" }}
        compactor={verticalCompactor}
        margin={[12, 12]}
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
  );
}
