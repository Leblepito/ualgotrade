"use client"

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/cn"

// ── New shadcn-style Tabs API ─────────────────────────────────────────────────

type TabsRootProps = TabsPrimitive.Root.Props

function ShadcnTabs({
  className,
  orientation = "horizontal",
  ...props
}: TabsRootProps) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn(
        "group/tabs flex gap-2 data-horizontal:flex-col",
        className
      )}
      {...props}
    />
  )
}

const tabsListVariants = cva(
  "group/tabs-list inline-flex w-fit items-center justify-center rounded-lg p-[3px] text-muted-foreground group-data-horizontal/tabs:h-8 group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col data-[variant=line]:rounded-none",
  {
    variants: {
      variant: {
        default: "bg-muted",
        line: "gap-1 bg-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function TabsList({
  className,
  variant = "default",
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  )
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-1.5 py-0.5 text-sm font-medium whitespace-nowrap text-foreground/60 transition-all group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 dark:text-muted-foreground dark:hover:text-foreground group-data-[variant=default]/tabs-list:data-active:shadow-sm group-data-[variant=line]/tabs-list:data-active:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        "group-data-[variant=line]/tabs-list:bg-transparent group-data-[variant=line]/tabs-list:data-active:bg-transparent dark:group-data-[variant=line]/tabs-list:data-active:border-transparent dark:group-data-[variant=line]/tabs-list:data-active:bg-transparent",
        "data-active:bg-background data-active:text-foreground dark:data-active:border-input dark:data-active:bg-input/30 dark:data-active:text-foreground",
        "after:absolute after:bg-foreground after:opacity-0 after:transition-opacity group-data-horizontal/tabs:after:inset-x-0 group-data-horizontal/tabs:after:bottom-[-5px] group-data-horizontal/tabs:after:h-0.5 group-data-vertical/tabs:after:inset-y-0 group-data-vertical/tabs:after:-right-1 group-data-vertical/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-active:after:opacity-100",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("flex-1 text-sm outline-none", className)}
      {...props}
    />
  )
}

// ── Legacy Tabs API (backward compat) ─────────────────────────────────────────
// Supports old props: tabs, activeTab, onTabChange, size
// Used by AlertPanel until Task 3 refactors it.

interface LegacyTabItem {
  id: string
  label: string
}

interface LegacyTabsProps {
  tabs: LegacyTabItem[]
  activeTab: string
  onTabChange: (id: string) => void
  size?: "sm" | "md" | "lg"
  className?: string
}

function LegacyTabsBar({ tabs, activeTab, onTabChange, size: _size, className }: LegacyTabsProps) {
  return (
    <div className={cn("flex border-b border-white/[0.06]", className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onTabChange(t.id)}
          className={cn(
            "flex-1 px-3 py-2 text-xs font-medium transition-colors",
            activeTab === t.id
              ? "border-b-2 border-[#00f0ff] text-[#00f0ff]"
              : "text-slate-500 hover:text-slate-300"
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

// TabPanel — backward compat: renders children only when id matches activeTab
function TabPanel({
  id,
  activeTab,
  children,
  className,
}: {
  id: string
  activeTab: string
  children: React.ReactNode
  className?: string
}) {
  if (id !== activeTab) return null
  return <div className={className}>{children}</div>
}

// ── Unified Tabs export ───────────────────────────────────────────────────────
// If the old props are present, renders LegacyTabsBar; otherwise renders shadcn Tabs root.

type TabsProps =
  | LegacyTabsProps
  | (TabsRootProps & { tabs?: undefined })

function Tabs(props: TabsProps) {
  if ("tabs" in props && props.tabs !== undefined) {
    const { tabs, activeTab, onTabChange, size, className } = props as LegacyTabsProps
    return (
      <LegacyTabsBar
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={onTabChange}
        size={size}
        className={className}
      />
    )
  }
  const { className, orientation = "horizontal", ...rest } = props as TabsRootProps & { tabs?: undefined }
  return (
    <ShadcnTabs
      className={className}
      orientation={orientation}
      {...rest}
    />
  )
}

export {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  TabPanel,
  tabsListVariants,
}
