"use client";

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type ReactNode,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";
import { ChevronDown } from "lucide-react";

export interface DropdownItem {
  id: string;
  label: string;
  icon?: ReactNode;
  description?: string;
  disabled?: boolean;
}

export interface DropdownProps {
  items: DropdownItem[];
  value?: string;
  onSelect: (id: string) => void;
  trigger?: ReactNode;
  placeholder?: string;
  className?: string;
  align?: "start" | "end";
  searchable?: boolean;
}

export function Dropdown({
  items,
  value,
  onSelect,
  trigger,
  placeholder = "Select...",
  className,
  align = "start",
  searchable,
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [focusIndex, setFocusIndex] = useState(-1);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const selected = items.find((item) => item.id === value);
  const filtered = searchable && search
    ? items.filter((item) => item.label.toLowerCase().includes(search.toLowerCase()))
    : items;

  // Click outside
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        menuRef.current && !menuRef.current.contains(e.target as Node) &&
        triggerRef.current && !triggerRef.current.contains(e.target as Node)
      ) {
         
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // Focus management
  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFocusIndex(-1);
       
      setSearch("");
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusIndex((prev) => Math.min(prev + 1, filtered.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === "Enter" && focusIndex >= 0) {
        e.preventDefault();
        const item = filtered[focusIndex];
        if (item && !item.disabled) {
          onSelect(item.id);
          setOpen(false);
          triggerRef.current?.focus();
        }
      }
    },
    [filtered, focusIndex, onSelect],
  );

  useEffect(() => {
    if (focusIndex >= 0) {
      itemRefs.current[focusIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [focusIndex]);

  return (
    <div className={cn("relative inline-block", className)}>
      {/* Trigger */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={cn(
          "inline-flex items-center gap-2 rounded-lg border border-[var(--u2-border-default)] bg-white/[0.02] px-3 py-2 text-sm transition-all",
          "text-[var(--u2-text-primary)] hover:bg-white/[0.04] hover:border-[var(--u2-border-hover)]",
          !trigger && "min-w-[140px] justify-between",
        )}
      >
        {trigger || (
          <>
            <span className="flex items-center gap-2 truncate">
              {selected?.icon}
              {selected?.label || <span className="text-[var(--u2-text-muted)]">{placeholder}</span>}
            </span>
            <ChevronDown className={cn("w-4 h-4 text-[var(--u2-text-muted)] transition-transform", open && "rotate-180")} aria-hidden="true" />
          </>
        )}
      </button>

      {/* Menu */}
      {open &&
        createPortal(
          <DropdownMenu
            ref={menuRef}
            triggerRef={triggerRef}
            align={align}
            searchable={searchable}
            search={search}
            onSearchChange={setSearch}
            searchRef={searchRef}
            items={filtered}
            value={value}
            focusIndex={focusIndex}
            itemRefs={itemRefs}
            onSelect={(id) => {
              onSelect(id);
              setOpen(false);
              triggerRef.current?.focus();
            }}
            onKeyDown={handleKeyDown}
          />,
          document.body,
        )}
    </div>
  );
}

// ── Internal Menu Component ─────────────────────────────
import { forwardRef } from "react";

interface DropdownMenuProps {
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  align: "start" | "end";
  searchable?: boolean;
  search: string;
  onSearchChange: (v: string) => void;
  searchRef: React.RefObject<HTMLInputElement | null>;
  items: DropdownItem[];
  value?: string;
  focusIndex: number;
  itemRefs: React.RefObject<(HTMLButtonElement | null)[]>;
  onSelect: (id: string) => void;
  onKeyDown: (e: KeyboardEvent) => void;
}

const DropdownMenu = forwardRef<HTMLDivElement, DropdownMenuProps>(
  ({ triggerRef, align, searchable, search, onSearchChange, searchRef, items, value, focusIndex, itemRefs, onSelect, onKeyDown }, ref) => {
    const [pos, setPos] = useState({ top: 0, left: 0, width: 0 });

    useEffect(() => {
      const el = triggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
       
      setPos({
        top: rect.bottom + 4 + window.scrollY,
        left: align === "end" ? rect.right - 200 + window.scrollX : rect.left + window.scrollX,
        width: Math.max(rect.width, 200),
      });
    }, [triggerRef, align]);

    return (
      <div
        ref={ref}
        role="listbox"
        style={{ position: "absolute", top: pos.top, left: pos.left, minWidth: pos.width, zIndex: 60 }}
        className="rounded-lg border border-[var(--u2-border-default)] bg-[var(--u2-surface-base)] shadow-xl backdrop-blur-xl overflow-hidden"
        onKeyDown={onKeyDown as unknown as React.KeyboardEventHandler}
      >
        {searchable && (
          <div className="p-2 border-b border-[var(--u2-border-subtle)]">
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search..."
              className="w-full px-3 py-1.5 text-sm rounded-lg bg-white/[0.02] border border-[var(--u2-border-subtle)] text-[var(--u2-text-primary)] placeholder:text-[var(--u2-text-muted)] outline-none focus:border-[var(--u2-primary-border)]"
            />
          </div>
        )}
        <div className="max-h-60 overflow-y-auto py-1" style={{ animation: "dropdown-in 150ms ease-out" }}>
          {items.length === 0 && (
            <div className="px-3 py-2 text-sm text-[var(--u2-text-muted)]">No results</div>
          )}
          {items.map((item, i) => (
            <button
              key={item.id}
              ref={(el) => { if (itemRefs.current) itemRefs.current[i] = el; }}
              role="option"
              aria-selected={item.id === value}
              disabled={item.disabled}
              onClick={() => !item.disabled && onSelect(item.id)}
              className={cn(
                "w-full flex items-center gap-2 px-3 py-2 text-sm text-left transition-colors",
                item.id === value
                  ? "text-[var(--u2-primary-light)] bg-[var(--u2-primary-muted)]"
                  : "text-[var(--u2-text-primary)] hover:bg-white/[0.02]",
                i === focusIndex && "bg-white/[0.02]",
                item.disabled && "opacity-40 cursor-not-allowed",
              )}
            >
              {item.icon}
              <span className="flex flex-col">
                <span>{item.label}</span>
                {item.description && (
                  <span className="text-xs text-[var(--u2-text-muted)]">{item.description}</span>
                )}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  },
);
DropdownMenu.displayName = "DropdownMenu";
