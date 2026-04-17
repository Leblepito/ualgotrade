# v2 Phase 2: UI/UX Overhaul Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform u2Algo frontend from current glass-morphism design to a professional, widget-based, bot-centric trading dashboard using shadcn/ui + react-grid-layout.

**Architecture:** Design System First approach — install shadcn/ui, define theme tokens, then rebuild dashboard as widget grid. Gradual migration: existing pages continue working while new design system is adopted page by page.

**Tech Stack:** Next.js 16, React 19, TailwindCSS 4, shadcn/ui (New York), react-grid-layout, Inter + JetBrains Mono fonts, SWR, lightweight-charts

**Spec:** `docs/superpowers/specs/2026-03-17-v2-phase2-ui-ux-overhaul-design.md`

---

## Chunk 1: Design System Foundation + Widget Dashboard

### Task 1: Initialize shadcn/ui

**Files:**
- Modify: `frontend/package.json`
- Create: `frontend/components.json` (shadcn config)
- Modify: `frontend/app/globals.css`
- Modify: `frontend/lib/cn.ts`

- [ ] **Step 1: Install shadcn/ui CLI and initialize**

Run:
```bash
cd frontend && npx shadcn@latest init
```

When prompted:
- Style: New York
- Base color: Slate
- CSS variables: Yes
- Tailwind CSS version: 4
- Components directory: components/ui

This creates `components.json` and updates `globals.css` with shadcn CSS variables.

**IMPORTANT:** shadcn init will add `@import "tailwindcss"` — the existing `globals.css` already has this on line 2. After init, review `globals.css` and remove the duplicate `@import "tailwindcss"` line. Also review any `@theme` block shadcn adds and merge it with existing content.

- [ ] **Step 2: Verify cn utility exists**

shadcn/ui needs a `cn()` utility. Check `frontend/lib/cn.ts` — it already exists with `clsx` + `tailwind-merge`. If shadcn init created `frontend/lib/utils.ts`, merge it into the existing `cn.ts` or update imports.

- [ ] **Step 3: Install first batch of shadcn components**

Run:
```bash
cd frontend
npx shadcn@latest add button card badge tabs dialog sheet dropdown-menu tooltip input select switch separator skeleton avatar alert breadcrumb popover
```

This creates files in `frontend/components/ui/`. It will OVERWRITE existing files (Button.tsx, Card.tsx, etc.) — this is intentional. The shadcn versions replace the custom ones.

- [ ] **Step 4: Verify build**

Run: `cd frontend && npm run build`
Expected: Build succeeds (may have import warnings from existing components referencing old Button/Card API)

- [ ] **Step 5: Commit**

```bash
git add frontend/
git commit -m "feat: initialize shadcn/ui design system with component library"
```

---

### Task 2: Configure Theme Tokens & Typography

**Files:**
- Modify: `frontend/app/globals.css`
- Modify: `frontend/app/layout.tsx`
- Modify: `frontend/lib/design-tokens.ts`

- [ ] **Step 1: Update CSS variables in globals.css**

In `frontend/app/globals.css`, shadcn init already added its variables. Update them to match the spec's trading-focused dark theme. In the `:root` or `.dark` block that shadcn created, set:

```css
--background: 240 10% 4%;       /* #0a0a0f */
--foreground: 210 40% 98%;
--card: 240 10% 7%;              /* #12121a */
--card-foreground: 210 40% 98%;
--primary: 239 84% 67%;          /* #6366f1 indigo */
--primary-foreground: 0 0% 100%;
--secondary: 240 10% 12%;
--secondary-foreground: 210 40% 98%;
--muted: 240 10% 15%;            /* #1e1e2e */
--muted-foreground: 215 20% 65%;
--accent: 258 90% 66%;           /* #8b5cf6 purple */
--accent-foreground: 0 0% 100%;
--destructive: 0 84% 60%;       /* #ef4444 */
--destructive-foreground: 0 0% 100%;
--border: 240 10% 22%;           /* #2e2e3e */
--input: 240 10% 22%;
--ring: 239 84% 67%;
--radius: 0.5rem;
```

Add custom trading tokens after shadcn's variables:
```css
--success: 142 71% 45%;          /* #22c55e */
--success-foreground: 0 0% 100%;
--warning: 38 92% 50%;           /* #f59e0b */
--warning-foreground: 0 0% 0%;
```

Keep the existing `--u2-*` variables but add alias comments:
```css
/* Legacy aliases — will be removed after full migration */
--u2-primary: var(--primary);
--u2-success: var(--success);
--u2-danger: var(--destructive);
```

- [ ] **Step 2: Update fonts in layout.tsx**

In `frontend/app/layout.tsx`, update font imports:

Replace existing font setup (lines 12-21) with:
```tsx
import localFont from "next/font/local";
import { JetBrains_Mono } from "next/font/google";

const inter = localFont({
  src: "./fonts/inter-var.woff2",
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});
```

Remove `spaceGrotesk` font import.

Update body className (around line 163) and remove inline styles:
```tsx
<body className={`${inter.variable} ${jetbrainsMono.variable} font-sans antialiased bg-background text-foreground`}
```

- [ ] **Step 3: Remove Outfit font import from globals.css**

In `globals.css` line 1, change the Google Fonts import to only JetBrains Mono (as fallback if next/font fails):
```css
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap');
```

Remove `Outfit` from the import. Update `.font-display` class to use Inter instead of Outfit.

- [ ] **Step 3b: Add Tailwind CSS 4 font theme registration**

In `globals.css`, add a `@theme` block to register custom fonts with Tailwind 4:
```css
@theme {
  --font-sans: var(--font-inter), Inter, system-ui, sans-serif;
  --font-mono: var(--font-jetbrains), 'JetBrains Mono', monospace;
}
```
This is required for Tailwind 4 — without it, `font-sans` and `font-mono` utilities won't use the custom fonts.

- [ ] **Step 4: Update design-tokens.ts**

Update `frontend/lib/design-tokens.ts` typography section:
```typescript
typography: {
  fontFamily: {
    sans: "var(--font-sans), Inter, system-ui, sans-serif",
    mono: "var(--font-mono), 'JetBrains Mono', monospace",
  },
}
```

Remove `display: "Outfit"` reference.

- [ ] **Step 5: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 6: Commit**

```bash
git add frontend/app/globals.css frontend/app/layout.tsx frontend/lib/design-tokens.ts
git commit -m "feat: configure dark-first trading theme with Inter + JetBrains Mono"
```

---

### Task 3: Fix Component Import Breaking Changes

**Files:**
- Modify: Multiple files importing old Button/Card/Badge/etc.

- [ ] **Step 1: Find all imports of old UI components**

Run grep for files importing from the old component paths:
```bash
grep -rn "from.*components/ui/Button" frontend/app frontend/components --include="*.tsx" --include="*.ts"
grep -rn "from.*components/ui/Card" frontend/app frontend/components --include="*.tsx" --include="*.ts"
grep -rn "from.*components/ui/Badge" frontend/app frontend/components --include="*.tsx" --include="*.ts"
grep -rn "from.*components/ui/Tabs" frontend/app frontend/components --include="*.tsx" --include="*.ts"
grep -rn "from.*components/ui/Modal" frontend/app frontend/components --include="*.tsx" --include="*.ts"
grep -rn "from.*components/ui/Input" frontend/app frontend/components --include="*.tsx" --include="*.ts"
```

- [ ] **Step 2: Update Button imports and usage**

shadcn Button API: `<Button variant="default|destructive|outline|secondary|ghost|link" size="default|sm|lg|icon">`

Map old variants:
- `primary` → `default`
- `secondary` → `outline`
- `ghost` → `ghost`
- `danger` → `destructive`
- `accent` → `default` with custom className

Old `loading` prop → wrap content: `{loading ? <Loader2 className="animate-spin" /> : children}`
Old `icon` prop → place icon as child: `<Button><Icon /> Text</Button>`

Update each file that imports Button.

- [ ] **Step 3: Update Card imports and usage**

shadcn Card API: `<Card>`, `<CardHeader>`, `<CardTitle>`, `<CardDescription>`, `<CardContent>`, `<CardFooter>`

Map old API:
- `<Card variant="panel">` → `<Card>` (default)
- `<Card variant="interactive">` → `<Card className="cursor-pointer hover:bg-accent/5">`
- `<CardBody>` → `<CardContent>`
- `<CardHeader>` → `<CardHeader>` (same name, different import)

- [ ] **Step 4: Update Modal → Dialog migration**

Old: `<Modal isOpen onClose>` → New: `<Dialog open onOpenChange>`

```tsx
// Old
<Modal isOpen={open} onClose={() => setOpen(false)}>content</Modal>

// New
<Dialog open={open} onOpenChange={setOpen}>
  <DialogContent>content</DialogContent>
</Dialog>
```

- [ ] **Step 5: Update Skeleton imports**

Old `frontend/components/Skeleton.tsx` exports multiple skeleton types.
New shadcn Skeleton is a single primitive: `<Skeleton className="h-4 w-full" />`

Keep the old `Skeleton.tsx` but rename it to `SkeletonPatterns.tsx` and update it to use shadcn's `<Skeleton>` internally.

- [ ] **Step 6: Build and verify**

Run: `cd frontend && npm run build`
Fix any remaining import errors.

- [ ] **Step 7: Commit**

```bash
git add frontend/
git commit -m "refactor: migrate existing components to shadcn/ui API"
```

---

### Task 4: Install react-grid-layout and Create Widget Grid

**Files:**
- Modify: `frontend/package.json`
- Create: `frontend/components/dashboard/WidgetGrid.tsx`
- Create: `frontend/components/dashboard/WidgetWrapper.tsx`
- Create: `frontend/components/dashboard/WidgetRegistry.ts`

- [ ] **Step 1: Install react-grid-layout**

```bash
cd frontend && npm install react-grid-layout @types/react-grid-layout
```

If React 19 peer dependency issues: `npm install react-grid-layout --legacy-peer-deps`
If runtime errors: `npm install react-grid-layout-19` as fallback.

- [ ] **Step 2: Import react-grid-layout CSS**

Add to `frontend/app/globals.css` BEFORE the `@import "tailwindcss"` line (order matters for CSS resolution):
```css
@import "react-grid-layout/css/styles.css";
@import "react-resizable/css/styles.css";
```

If these imports fail (Tailwind 4 PostCSS resolver may not find node_modules), alternative: copy the CSS content directly into globals.css or import in layout.tsx:
```tsx
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
```

- [ ] **Step 3: Create WidgetRegistry**

Create `frontend/components/dashboard/WidgetRegistry.ts`:
```typescript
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
  { i: "live-trades", x: 0, y: 2, w: 6, h: 3 },
  { i: "ai-signals", x: 6, y: 2, w: 6, h: 3 },
  { i: "price-chart", x: 0, y: 5, w: 12, h: 4 },
];
```

- [ ] **Step 4: Create WidgetWrapper**

Create `frontend/components/dashboard/WidgetWrapper.tsx`:
```tsx
"use client";
import { Suspense } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Minimize2, X } from "lucide-react";

interface Props {
  title: string;
  children: React.ReactNode;
  onRemove?: () => void;
  onMinimize?: () => void;
  minimized?: boolean;
}

export default function WidgetWrapper({ title, children, onRemove, onMinimize, minimized }: Props) {
  return (
    <Card className="h-full flex flex-col overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between py-2 px-4 space-y-0 cursor-move drag-handle">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <div className="flex gap-1">
          {onMinimize && (
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onMinimize}>
              <Minimize2 className="h-3 w-3" />
            </Button>
          )}
          {onRemove && (
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onRemove}>
              <X className="h-3 w-3" />
            </Button>
          )}
        </div>
      </CardHeader>
      {!minimized && (
        <CardContent className="flex-1 overflow-auto p-4 pt-0">
          <Suspense fallback={<Skeleton className="h-full w-full" />}>
            {children}
          </Suspense>
        </CardContent>
      )}
    </Card>
  );
}
```

- [ ] **Step 5: Create WidgetGrid**

Create `frontend/components/dashboard/WidgetGrid.tsx`:
```tsx
"use client";
import { useState, useCallback, useMemo } from "react";
import { Responsive, WidthProvider, type Layout } from "react-grid-layout";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Plus, RotateCcw } from "lucide-react";
import WidgetWrapper from "./WidgetWrapper";
import { WIDGET_REGISTRY, WIDGET_COMPONENTS, DEFAULT_LAYOUT, type WidgetConfig } from "./WidgetRegistry";

const ResponsiveGridLayout = WidthProvider(Responsive);

const STORAGE_KEY = "u2algo-dashboard-layout";
const WIDGETS_KEY = "u2algo-dashboard-widgets";

function loadLayout(): Layout[] {
  if (typeof window === "undefined") return DEFAULT_LAYOUT;
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? JSON.parse(saved) : DEFAULT_LAYOUT;
}

function loadWidgets(): string[] {
  if (typeof window === "undefined") return DEFAULT_LAYOUT.map((l) => l.i);
  const saved = localStorage.getItem(WIDGETS_KEY);
  return saved ? JSON.parse(saved) : DEFAULT_LAYOUT.map((l) => l.i);
}

export default function WidgetGrid() {
  const [layouts, setLayouts] = useState<Layout[]>(loadLayout);
  const [activeWidgets, setActiveWidgets] = useState<string[]>(loadWidgets);
  const [minimized, setMinimized] = useState<Set<string>>(new Set());

  const onLayoutChange = useCallback((layout: Layout[]) => {
    setLayouts(layout);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
  }, []);

  const addWidget = useCallback((type: string) => {
    const config = WIDGET_REGISTRY[type];
    if (!config || activeWidgets.includes(type)) return;
    const newLayout: Layout = {
      i: type, x: 0, y: Infinity, w: config.defaultW, h: config.defaultH,
      minW: config.minW, minH: config.minH,
    };
    const updated = [...activeWidgets, type];
    setActiveWidgets(updated);
    setLayouts((prev) => [...prev, newLayout]);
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
    setLayouts(DEFAULT_LAYOUT);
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
    <div className="w-full">
      <div className="flex items-center justify-between mb-4 px-1">
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <div className="flex gap-2">
          {availableWidgets.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Plus className="h-4 w-4 mr-1" /> Widget Ekle
                </Button>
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
        layouts={{ lg: layouts }}
        breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480 }}
        cols={{ lg: 12, md: 8, sm: 4, xs: 2 }}
        rowHeight={80}
        onLayoutChange={onLayoutChange}
        draggableHandle=".drag-handle"
        compactType="vertical"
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
```

- [ ] **Step 6: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 7: Commit**

```bash
git add frontend/
git commit -m "feat: add widget grid system with drag-drop and layout persistence"
```

---

### Task 5: Create Dashboard Widgets (PnL + Active Bots + Risk)

**Files:**
- Create: `frontend/components/dashboard/widgets/PnlSummary.tsx`
- Create: `frontend/components/dashboard/widgets/ActiveBots.tsx`
- Create: `frontend/components/dashboard/widgets/RiskMonitor.tsx`

- [ ] **Step 1: Create PnlSummary widget**

Create `frontend/components/dashboard/widgets/PnlSummary.tsx`:
```tsx
"use client";
import useSWR from "swr";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown } from "lucide-react";
import { getJson } from "@/lib/auth";

// getJson already prepends BASE URL and handles auth via cookies
export default function PnlSummary() {
  const { data, isLoading } = useSWR("/api/portfolio/summary", getJson<any>, { refreshInterval: 30000 });

  if (isLoading) return (
    <div className="grid grid-cols-2 gap-3">
      {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-16" />)}
    </div>
  );

  const pnl = data?.totalPnl ?? 0;
  const isPositive = pnl >= 0;

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">Toplam PnL</p>
        <p className={`text-xl font-mono font-bold ${isPositive ? "text-[hsl(var(--success))]" : "text-destructive"}`}>
          {isPositive ? "+" : ""}{pnl.toFixed(2)} USDT
        </p>
      </div>
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">Win Rate</p>
        <p className="text-xl font-mono font-bold">{data?.winRate ?? 0}%</p>
      </div>
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">Bakiye</p>
        <p className="text-lg font-mono">{data?.balance?.toFixed(2) ?? "0.00"} USDT</p>
      </div>
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">Bugün</p>
        <Badge variant={data?.dailyPnl >= 0 ? "default" : "destructive"} className="font-mono">
          {data?.dailyPnl >= 0 ? <TrendingUp className="h-3 w-3 mr-1" /> : <TrendingDown className="h-3 w-3 mr-1" />}
          {data?.dailyPnl?.toFixed(2) ?? "0.00"}
        </Badge>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create ActiveBots widget**

Create `frontend/components/dashboard/widgets/ActiveBots.tsx`:
```tsx
"use client";
import useSWR from "swr";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Bot, Circle } from "lucide-react";
import { getJson } from "@/lib/auth";

// getJson handles BASE URL + auth cookies automatically

interface BotStatus {
  name: string;
  status: "running" | "stopped" | "error";
  openPositions: number;
  pnl: number;
}

export default function ActiveBots() {
  const { data, isLoading } = useSWR<BotStatus[]>("/api/bots/status", fetcher, { refreshInterval: 10000 });

  if (isLoading) return (
    <div className="space-y-3">
      {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12" />)}
    </div>
  );

  const bots = data ?? [];

  if (bots.length === 0) return (
    <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
      <Bot className="h-8 w-8 mb-2" />
      <p className="text-sm">Aktif bot yok</p>
    </div>
  );

  return (
    <div className="space-y-2">
      {bots.map((bot) => (
        <div key={bot.name} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
          <div className="flex items-center gap-2">
            <Circle className={`h-2 w-2 fill-current ${
              bot.status === "running" ? "text-[hsl(var(--success))]" :
              bot.status === "error" ? "text-destructive" : "text-muted-foreground"
            }`} />
            <span className="text-sm font-medium">{bot.name}</span>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="text-xs">{bot.openPositions} pos</Badge>
            <span className={`text-sm font-mono ${bot.pnl >= 0 ? "text-[hsl(var(--success))]" : "text-destructive"}`}>
              {bot.pnl >= 0 ? "+" : ""}{bot.pnl.toFixed(2)}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Create RiskMonitor widget**

Create `frontend/components/dashboard/widgets/RiskMonitor.tsx`:
```tsx
"use client";
import useSWR from "swr";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ShieldAlert, ShieldCheck, Activity } from "lucide-react";
import { getJson } from "@/lib/auth";

// getJson handles BASE URL + auth cookies automatically

export default function RiskMonitor() {
  const { data, isLoading } = useSWR("/api/risk/status", fetcher, { refreshInterval: 5000 });

  if (isLoading) return (
    <div className="grid grid-cols-3 gap-3">
      {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12" />)}
    </div>
  );

  const drawdown = data?.drawdownPercent ?? 0;
  const dailyTrades = data?.dailyTradeCount ?? 0;
  const killSwitch = data?.killSwitchActive ?? false;

  return (
    <div className="grid grid-cols-3 gap-3">
      <div className="text-center space-y-1">
        <Activity className="h-5 w-5 mx-auto text-muted-foreground" />
        <p className={`text-lg font-mono font-bold ${drawdown > 10 ? "text-destructive" : drawdown > 5 ? "text-[hsl(var(--warning))]" : "text-[hsl(var(--success))]"}`}>
          {drawdown.toFixed(1)}%
        </p>
        <p className="text-xs text-muted-foreground">Drawdown</p>
      </div>
      <div className="text-center space-y-1">
        <Activity className="h-5 w-5 mx-auto text-muted-foreground" />
        <p className="text-lg font-mono font-bold">{dailyTrades}/10</p>
        <p className="text-xs text-muted-foreground">Günlük Trade</p>
      </div>
      <div className="text-center space-y-1">
        {killSwitch ? <ShieldAlert className="h-5 w-5 mx-auto text-destructive" /> : <ShieldCheck className="h-5 w-5 mx-auto text-[hsl(var(--success))]" />}
        <Badge variant={killSwitch ? "destructive" : "default"} className="text-xs">
          {killSwitch ? "AKTİF" : "Güvenli"}
        </Badge>
        <p className="text-xs text-muted-foreground">Kill Switch</p>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 5: Commit**

```bash
git add frontend/components/dashboard/widgets/
git commit -m "feat: add PnL, Active Bots, Risk Monitor dashboard widgets"
```

---

### Task 6: Create Dashboard Widgets (Live Trades + AI Signals + Price Chart)

**Files:**
- Create: `frontend/components/dashboard/widgets/LiveTrades.tsx`
- Create: `frontend/components/dashboard/widgets/AiSignals.tsx`
- Create: `frontend/components/dashboard/widgets/PriceChart.tsx`

- [ ] **Step 1: Create LiveTrades widget**

Create `frontend/components/dashboard/widgets/LiveTrades.tsx`:
```tsx
"use client";
import useSWR from "swr";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowUp, ArrowDown } from "lucide-react";
import { getJson } from "@/lib/auth";

// getJson handles BASE URL + auth cookies automatically

interface Trade {
  symbol: string;
  side: "LONG" | "SHORT";
  entryPrice: number;
  currentPrice: number;
  pnlPercent: number;
  quantity: number;
}

export default function LiveTrades() {
  const { data, isLoading } = useSWR<Trade[]>("/api/trades/open", fetcher, { refreshInterval: 5000 });

  if (isLoading) return <Skeleton className="h-full w-full" />;

  const trades = data ?? [];

  if (trades.length === 0) return (
    <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
      Açık pozisyon yok
    </div>
  );

  return (
    <div className="overflow-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-muted-foreground border-b border-border">
            <th className="text-left py-2">Sembol</th>
            <th className="text-left py-2">Yön</th>
            <th className="text-right py-2">Giriş</th>
            <th className="text-right py-2">Güncel</th>
            <th className="text-right py-2">PnL%</th>
          </tr>
        </thead>
        <tbody>
          {trades.map((t) => (
            <tr key={t.symbol + t.side} className="border-b border-border/50 hover:bg-muted/30">
              <td className="py-2 font-mono font-medium">{t.symbol}</td>
              <td className="py-2">
                <Badge variant={t.side === "LONG" ? "default" : "destructive"} className="text-xs">
                  {t.side === "LONG" ? <ArrowUp className="h-3 w-3 mr-0.5" /> : <ArrowDown className="h-3 w-3 mr-0.5" />}
                  {t.side}
                </Badge>
              </td>
              <td className="py-2 text-right font-mono">{t.entryPrice}</td>
              <td className="py-2 text-right font-mono">{t.currentPrice}</td>
              <td className={`py-2 text-right font-mono font-bold ${t.pnlPercent >= 0 ? "text-[hsl(var(--success))]" : "text-destructive"}`}>
                {t.pnlPercent >= 0 ? "+" : ""}{t.pnlPercent.toFixed(2)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 2: Create AiSignals widget**

Create `frontend/components/dashboard/widgets/AiSignals.tsx`:
```tsx
"use client";
import useSWR from "swr";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, CheckCircle, XCircle } from "lucide-react";
import { getJson } from "@/lib/auth";

// getJson handles BASE URL + auth cookies automatically

interface Signal {
  id: string;
  symbol: string;
  direction: "LONG" | "SHORT";
  confidence: number;
  status: "approved" | "rejected" | "pending";
  createdAt: string;
}

export default function AiSignals() {
  const { data, isLoading } = useSWR<Signal[]>("/api/signals/recent", fetcher, { refreshInterval: 30000 });

  if (isLoading) return (
    <div className="space-y-3">
      {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10" />)}
    </div>
  );

  const signals = data ?? [];

  if (signals.length === 0) return (
    <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
      <Brain className="h-8 w-8 mb-2" />
      <p className="text-sm">Henüz sinyal yok</p>
    </div>
  );

  return (
    <div className="space-y-2">
      {signals.slice(0, 8).map((s) => (
        <div key={s.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
          <div className="flex items-center gap-2">
            {s.status === "approved" ? <CheckCircle className="h-4 w-4 text-[hsl(var(--success))]" /> :
             s.status === "rejected" ? <XCircle className="h-4 w-4 text-destructive" /> :
             <Brain className="h-4 w-4 text-[hsl(var(--accent))]" />}
            <span className="text-sm font-mono">{s.symbol}</span>
            <Badge variant={s.direction === "LONG" ? "default" : "destructive"} className="text-xs">{s.direction}</Badge>
          </div>
          <span className="text-xs font-mono text-muted-foreground">{(s.confidence * 100).toFixed(0)}%</span>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Create PriceChart widget**

Create `frontend/components/dashboard/widgets/PriceChart.tsx`:
```tsx
"use client";
import { useEffect, useRef, useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";

export default function PriceChart() {
  const chartRef = useRef<HTMLDivElement>(null);
  const [timeframe, setTimeframe] = useState("1h");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!chartRef.current) return;
    let chart: any;

    import("lightweight-charts").then(({ createChart }) => {
      if (!chartRef.current) return;
      chart = createChart(chartRef.current, {
        layout: {
          background: { color: "transparent" },
          textColor: "hsl(215 20% 65%)",
        },
        grid: {
          vertLines: { color: "hsl(240 10% 15%)" },
          horzLines: { color: "hsl(240 10% 15%)" },
        },
        width: chartRef.current.clientWidth,
        height: chartRef.current.clientHeight,
        crosshair: { mode: 0 },
        timeScale: { borderColor: "hsl(240 10% 22%)" },
        rightPriceScale: { borderColor: "hsl(240 10% 22%)" },
      });

      const series = chart.addCandlestickSeries({
        upColor: "hsl(142 71% 45%)",
        downColor: "hsl(0 84% 60%)",
        borderUpColor: "hsl(142 71% 45%)",
        borderDownColor: "hsl(0 84% 60%)",
        wickUpColor: "hsl(142 71% 45%)",
        wickDownColor: "hsl(0 84% 60%)",
      });

      // Placeholder data — will connect to real API
      series.setData([]);
      setLoaded(true);

      const observer = new ResizeObserver(() => {
        if (chartRef.current) {
          chart.applyOptions({ width: chartRef.current.clientWidth, height: chartRef.current.clientHeight });
        }
      });
      observer.observe(chartRef.current);

      return () => observer.disconnect();
    });

    return () => { chart?.remove(); };
  }, [timeframe]);

  return (
    <div className="flex flex-col h-full gap-2">
      <Tabs value={timeframe} onValueChange={setTimeframe}>
        <TabsList className="h-7">
          {["1m", "5m", "15m", "1h", "4h", "1d"].map((tf) => (
            <TabsTrigger key={tf} value={tf} className="text-xs px-2 h-6">{tf}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div ref={chartRef} className="flex-1 min-h-0">
        {!loaded && <Skeleton className="h-full w-full" />}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 5: Commit**

```bash
git add frontend/components/dashboard/widgets/
git commit -m "feat: add Live Trades, AI Signals, Price Chart dashboard widgets"
```

---

### Task 7: Wire Dashboard Page to Widget Grid

**Files:**
- Create: `frontend/app/(dashboard)/page.tsx`
- Create: `frontend/app/(dashboard)/layout.tsx`
- Modify: `frontend/app/page.tsx` (keep as landing page)

- [ ] **Step 1: Create dashboard route at `/dashboard`**

The current `app/page.tsx` is a marketing landing page — keep it as-is. Create the widget dashboard at `/dashboard`.

Create `frontend/app/dashboard/layout.tsx`:
```tsx
import Navbar from "@/components/Navbar";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-[1600px] mx-auto px-4 py-6">
        {children}
      </main>
    </div>
  );
}
```

Create `frontend/app/dashboard/page.tsx`:
```tsx
import { Metadata } from "next";
import WidgetGrid from "@/components/dashboard/WidgetGrid";

export const metadata: Metadata = { title: "Dashboard | u2Algo" };

export default function DashboardPage() {
  return <WidgetGrid />;
}
```

- [ ] **Step 2: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 3: Commit**

```bash
git add frontend/app/dashboard/
git commit -m "feat: wire widget dashboard to /dashboard route"
```

---

## Chunk 2: Page Migrations + General UI

### Task 8: Navbar Redesign

**Files:**
- Create: `frontend/components/layout/Navbar.tsx`
- Create: `frontend/components/layout/MobileNav.tsx`
- Modify: imports across all pages

- [ ] **Step 1: Create new Navbar**

Create `frontend/components/layout/Navbar.tsx` — redesigned navbar using shadcn components:
- Logo + "u2Algo" text
- Desktop nav links using shadcn Button variant="ghost"
- User avatar with shadcn DropdownMenu (hesap, ayarlar, çıkış)
- Theme toggle with shadcn Switch
- shadcn Sheet for mobile menu

Read the existing `components/Navbar.tsx` fully, then create the new version at `components/layout/Navbar.tsx` preserving all functionality (auth state, language switcher, admin links, theme toggle) but using shadcn components.

- [ ] **Step 2: Create MobileNav bottom bar**

Create `frontend/components/layout/MobileNav.tsx`:
```tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Bot, LineChart, Settings } from "lucide-react";
import { cn } from "@/lib/cn";

const items = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/bot", icon: Bot, label: "Botlar" },
  { href: "/analysis", icon: LineChart, label: "Analiz" },
  { href: "/settings", icon: Settings, label: "Ayarlar" },
];

export default function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card md:hidden">
      <div className="flex justify-around py-2">
        {items.map(({ href, icon: Icon, label }) => (
          <Link key={href} href={href} className={cn(
            "flex flex-col items-center gap-0.5 px-3 py-1 text-xs",
            pathname.startsWith(href) ? "text-primary" : "text-muted-foreground"
          )}>
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
```

- [ ] **Step 3: Add MobileNav to root layout**

In `frontend/app/layout.tsx`, add MobileNav before closing body:
```tsx
import MobileNav from "@/components/layout/MobileNav";
// ... in body:
<MobileNav />
```

- [ ] **Step 4: Update Navbar imports across all pages**

Run to find all files:
```bash
grep -rn 'from.*@/components/Navbar' frontend/app frontend/components --include="*.tsx" | grep -v node_modules
```

Expected: ~22 files. Update each import from `"@/components/Navbar"` to `"@/components/layout/Navbar"`. This can be done with a single find-and-replace:
```bash
cd frontend && grep -rl '@/components/Navbar' app/ components/ --include="*.tsx" | xargs sed -i 's|@/components/Navbar|@/components/layout/Navbar|g'
```

- [ ] **Step 5: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 6: Commit**

```bash
git add frontend/components/layout/ frontend/app/layout.tsx
git commit -m "feat: redesign navbar with shadcn + add mobile bottom navigation"
```

---

### Task 9: Bot Page Redesign

**Files:**
- Modify: `frontend/app/bot/BotPageClient.tsx`

- [ ] **Step 1: Redesign BotPageClient with split panel layout**

Rewrite `frontend/app/bot/BotPageClient.tsx` using shadcn components:
- Left panel: Bot list with Card components, status badges, PnL
- Right panel: shadcn Tabs (Pozisyonlar | Trade Geçmişi | Ayarlar | Loglar)
- Top bar: Bot start/stop Switch, Kill switch Button with AlertDialog confirmation
- Responsive: on mobile, no split — tabs only

Use existing `BotGrid`, `HedgeBotDetail`, `BotDashboard` components where possible, wrapping them in shadcn Cards.

- [ ] **Step 2: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 3: Commit**

```bash
git add frontend/app/bot/
git commit -m "feat: redesign bot page with split panel and shadcn tabs"
```

---

### Task 10: Analysis Page Update

**Files:**
- Modify: `frontend/app/analysis/page.tsx`

- [ ] **Step 1: Update Analysis page with shadcn components**

Read the current `frontend/app/analysis/page.tsx`. Update:
- Timeframe selector → shadcn `Tabs` with `TabsList` + `TabsTrigger`
- SMC overlay toggles → shadcn `Switch` for Order Blocks, FVG, Breaker Blocks
- ExpertChat → wrap in shadcn `Card`
- On mobile: sağ panel → shadcn `Sheet` (bottom drawer)

Keep the existing `lightweight-charts` FinancialChart component as-is.

- [ ] **Step 2: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 3: Commit**

```bash
git add frontend/app/analysis/
git commit -m "feat: update analysis page with shadcn tabs and switch toggles"
```

---

### Task 11: Settings Page with 2FA Integration

**Files:**
- Modify: `frontend/app/settings/page.tsx`

- [ ] **Step 1: Redesign Settings with shadcn Tabs**

Rewrite settings page with 4 tabs:
- **Profil:** Display name, email (readonly), language select
- **Güvenlik:** Import TwoFactorSetup component, password change form
- **Bildirimler:** Telegram connection status, alert preferences
- **API Anahtarları:** "Yakında" empty state with shadcn Alert

Use shadcn Input, Select, Switch, Button, Card, Alert throughout.

- [ ] **Step 2: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 3: Commit**

```bash
git add frontend/app/settings/
git commit -m "feat: redesign settings page with shadcn tabs and 2FA integration"
```

---

### Task 12: Add Breadcrumbs + Error Boundary

**Files:**
- Create: `frontend/components/layout/Breadcrumbs.tsx`
- Modify: `frontend/components/ErrorBoundary.tsx`
- Modify: `frontend/app/dashboard/layout.tsx`

- [ ] **Step 1: Create Breadcrumbs component**

Create `frontend/components/layout/Breadcrumbs.tsx`:
```tsx
"use client";
import { usePathname } from "next/navigation";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator } from "@/components/ui/breadcrumb";

const labels: Record<string, string> = {
  dashboard: "Dashboard",
  bot: "Botlar",
  analysis: "Analiz",
  settings: "Ayarlar",
  backtest: "Backtest",
  indicators: "İndikatörler",
  marketplace: "Mağaza",
  pricing: "Fiyatlandırma",
};

export default function Breadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return null;

  return (
    <Breadcrumb className="mb-4">
      <BreadcrumbList>
        <BreadcrumbItem><BreadcrumbLink href="/">Ana Sayfa</BreadcrumbLink></BreadcrumbItem>
        {segments.map((seg, i) => (
          <span key={seg} className="contents">
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {i === segments.length - 1 ? (
                <span className="text-foreground">{labels[seg] ?? seg}</span>
              ) : (
                <BreadcrumbLink href={`/${segments.slice(0, i + 1).join("/")}`}>{labels[seg] ?? seg}</BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </span>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
```

- [ ] **Step 2: Update ErrorBoundary to use shadcn Alert**

Read existing `frontend/components/ErrorBoundary.tsx`. Update the fallback UI to use shadcn `Alert`:
```tsx
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertTriangle } from "lucide-react";

// In the fallback render:
<Alert variant="destructive">
  <AlertTriangle className="h-4 w-4" />
  <AlertTitle>Bir hata oluştu</AlertTitle>
  <AlertDescription>Sayfa yüklenirken bir sorun yaşandı. Lütfen sayfayı yenileyin.</AlertDescription>
</Alert>
```

- [ ] **Step 3: Add Breadcrumbs to dashboard layout**

In `frontend/app/dashboard/layout.tsx`, add:
```tsx
import Breadcrumbs from "@/components/layout/Breadcrumbs";
// Inside main:
<Breadcrumbs />
{children}
```

- [ ] **Step 4: Build and verify**

Run: `cd frontend && npm run build`

- [ ] **Step 5: Commit**

```bash
git add frontend/components/layout/Breadcrumbs.tsx frontend/components/ErrorBoundary.tsx frontend/app/dashboard/layout.tsx
git commit -m "feat: add breadcrumb navigation and shadcn error boundary"
```

---

### Task 13: Old Component Cleanup + Final Verification

**Files:**
- Delete or rename old components replaced by shadcn
- Verify all pages build

- [ ] **Step 1: Remove old UI components replaced by shadcn**

Check if any file still imports from the old component paths. If not:
- Remove `frontend/components/Navbar.tsx` (replaced by `layout/Navbar.tsx`)
- Rename `frontend/components/Skeleton.tsx` → `frontend/components/SkeletonPatterns.tsx` (if still used)

- [ ] **Step 2: Run full build**

Run: `cd frontend && npm run build`
Expected: All routes build successfully

- [ ] **Step 3: Run backend tests (ensure no regressions)**

Run: `cd backend && dotnet build`

- [ ] **Step 4: Final commit**

```bash
git add frontend/
git commit -m "chore: clean up old components, verify all pages build"
```
