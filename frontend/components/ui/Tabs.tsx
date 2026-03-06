"use client";

import { useRef, useCallback, type ReactNode, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

export interface Tab {
  id: string;
  label: string;
  icon?: ReactNode;
}

export interface TabsProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (id: string) => void;
  className?: string;
  size?: "sm" | "md";
}

export function Tabs({ tabs, activeTab, onTabChange, className, size = "md" }: TabsProps) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent, index: number) => {
      let nextIndex = index;
      if (e.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
      else if (e.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
      else if (e.key === "Home") nextIndex = 0;
      else if (e.key === "End") nextIndex = tabs.length - 1;
      else return;
      e.preventDefault();
      const tab = tabs[nextIndex];
      onTabChange(tab.id);
      tabRefs.current[nextIndex]?.focus();
    },
    [tabs, onTabChange],
  );

  return (
    <div
      role="tablist"
      className={cn(
        "flex border-b border-[var(--u2-border-subtle)]",
        size === "sm" ? "gap-1" : "gap-2",
        className,
      )}
    >
      {tabs.map((tab, i) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            ref={(el) => { tabRefs.current[i] = el; }}
            role="tab"
            aria-selected={isActive}
            aria-controls={`tabpanel-${tab.id}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onTabChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, i)}
            className={cn(
              "relative flex items-center gap-1.5 font-medium transition-colors",
              size === "sm" ? "px-3 py-2 text-xs" : "px-4 py-2.5 text-sm",
              isActive
                ? "text-[var(--u2-primary-light)]"
                : "text-[var(--u2-text-muted)] hover:text-[var(--u2-text-secondary)]",
            )}
          >
            {tab.icon}
            {tab.label}
            {/* Active indicator */}
            {isActive && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--u2-primary)] rounded-full" />
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── TabPanel ────────────────────────────────────────────
export interface TabPanelProps {
  id: string;
  activeTab: string;
  children: ReactNode;
  className?: string;
}

export function TabPanel({ id, activeTab, children, className }: TabPanelProps) {
  if (id !== activeTab) return null;
  return (
    <div role="tabpanel" id={`tabpanel-${id}`} aria-labelledby={id} className={className}>
      {children}
    </div>
  );
}
