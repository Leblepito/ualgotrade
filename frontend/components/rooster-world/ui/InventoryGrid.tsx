"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { getItemById, RARITY_COLORS, ITEMS } from "@/lib/rooster-world/items";
import type { ItemDef, ItemCategory } from "@/lib/rooster-world/items";
import type { Rarity } from "@/lib/rooster-world/types";

// ============================================================
// Types
// ============================================================

interface InventoryGridProps {
  items: Array<{ itemId: string; quantity: number }>;
  onUse: (itemId: string) => void;
  onEquip: (itemId: string) => void;
  onDrop: (itemId: string) => void;
  onClose: () => void;
}

type FilterTab = "all" | "spur" | "armor" | "accessory" | "food";

// ============================================================
// Constants
// ============================================================

const FILTER_TABS: { id: FilterTab; label: string; icon: string }[] = [
  { id: "all", label: "All", icon: "📦" },
  { id: "spur", label: "Spur", icon: "🦶" },
  { id: "armor", label: "Armor", icon: "🛡️" },
  { id: "accessory", label: "Accessory", icon: "💎" },
  { id: "food", label: "Food", icon: "🍚" },
];

const RARITY_ORDER: Record<Rarity, number> = {
  legendary: 5,
  epic: 4,
  rare: 3,
  uncommon: 2,
  common: 1,
};

const CATEGORY_ORDER: Record<ItemCategory, number> = {
  spur: 1,
  armor: 2,
  accessory: 3,
  food: 4,
};

// ============================================================
// Sub-components
// ============================================================

function InventoryCell({
  item,
  quantity,
  isSelected,
  onClick,
}: {
  item: ItemDef | null;
  quantity: number;
  isSelected: boolean;
  onClick: () => void;
}) {
  if (!item) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-xl border border-dashed border-white/[0.06] bg-white/[0.01]">
        <span className="text-xs text-white/10">-</span>
      </div>
    );
  }

  const rarityColor = RARITY_COLORS[item.rarity];

  return (
    <button
      onClick={onClick}
      className="group relative flex aspect-square flex-col items-center justify-center rounded-xl border-2 transition-all duration-200 hover:scale-[1.03] active:scale-[0.97]"
      style={{
        borderColor: isSelected ? "#FFD700" : `${rarityColor}44`,
        backgroundColor: isSelected ? `${rarityColor}12` : "rgba(255,255,255,0.02)",
        boxShadow: isSelected
          ? `0 0 20px ${rarityColor}33, 0 0 4px #FFD70055`
          : `inset 0 0 20px ${rarityColor}05`,
      }}
      title={item.name}
    >
      {/* Rarity glow line at top */}
      <div
        className="absolute left-2 right-2 top-0 h-0.5 rounded-full"
        style={{ backgroundColor: `${rarityColor}66` }}
      />

      {/* Icon */}
      <span className="text-xl">
        {item.category === "spur"
          ? "🦶"
          : item.category === "armor"
            ? "🛡️"
            : item.category === "food"
              ? "🍚"
              : "💎"}
      </span>

      {/* Quantity badge */}
      {quantity > 1 && (
        <span
          className="absolute bottom-1 right-1 min-w-[18px] rounded-md px-1 py-0.5 text-center text-[9px] font-bold text-white"
          style={{ backgroundColor: `${rarityColor}88` }}
        >
          {quantity}
        </span>
      )}

      {/* Item name */}
      <span className="mt-0.5 max-w-full truncate px-1 text-[8px] font-medium text-slate-400 group-hover:text-slate-200">
        {item.name}
      </span>
    </button>
  );
}

function ContextMenu({
  item,
  position,
  onUse,
  onEquip,
  onDrop,
  onDismiss,
}: {
  item: ItemDef;
  position: { x: number; y: number };
  onUse: () => void;
  onEquip: () => void;
  onDrop: () => void;
  onDismiss: () => void;
}) {
  const isFood = item.category === "food";
  const isEquipment = item.category === "spur" || item.category === "armor" || item.category === "accessory";
  const rarityColor = RARITY_COLORS[item.rarity];

  // Dismiss on outside click
  useEffect(() => {
    function handle(e: MouseEvent) {
      onDismiss();
    }
    // Delay to avoid immediate dismissal
    const timer = setTimeout(() => {
      window.addEventListener("click", handle);
    }, 50);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("click", handle);
    };
  }, [onDismiss]);

  return (
    <div
      className="fixed z-[60] min-w-[160px] rounded-xl border border-white/[0.1] bg-[#0e0e16] p-1.5 shadow-2xl backdrop-blur-xl"
      style={{
        top: Math.min(position.y, window.innerHeight - 200),
        left: Math.min(position.x, window.innerWidth - 180),
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Item header */}
      <div className="mb-1.5 border-b border-white/[0.06] px-3 py-2">
        <p className="text-sm font-bold" style={{ color: rarityColor }}>
          {item.name}
        </p>
        <p className="mt-0.5 text-[10px] text-slate-500 capitalize">{item.rarity} {item.category}</p>
      </div>

      {/* Actions */}
      <div className="space-y-0.5">
        {isEquipment && (
          <button
            onClick={onEquip}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[#00f0ff] transition hover:bg-[#00f0ff]/10"
          >
            <span>🛡️</span>
            Equip
          </button>
        )}
        {isFood && (
          <button
            onClick={onUse}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[#00ff88] transition hover:bg-[#00ff88]/10"
          >
            <span>🍴</span>
            Use
          </button>
        )}
        <button
          onClick={onDrop}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[#ff3366] transition hover:bg-[#ff3366]/10"
        >
          <span>🗑️</span>
          Drop
        </button>
      </div>
    </div>
  );
}

function ItemTooltip({ item }: { item: ItemDef }) {
  const rarityColor = RARITY_COLORS[item.rarity];

  return (
    <div className="space-y-2">
      {/* Name */}
      <h4 className="text-sm font-bold" style={{ color: rarityColor }}>
        {item.name}
      </h4>

      {/* Rarity + category */}
      <div className="flex items-center gap-2">
        <span
          className="rounded-md px-1.5 py-0.5 text-[10px] font-bold capitalize"
          style={{ backgroundColor: `${rarityColor}15`, color: rarityColor, border: `1px solid ${rarityColor}33` }}
        >
          {item.rarity}
        </span>
        <span className="text-[10px] text-slate-500 capitalize">{item.category}</span>
      </div>

      {/* Description */}
      <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>

      {/* Stat bonuses */}
      {Object.keys(item.statBonus).length > 0 && (
        <div className="space-y-0.5">
          {Object.entries(item.statBonus).map(([stat, val]) => {
            if (!val) return null;
            return (
              <p key={stat} className="text-[11px] text-[#00ff88] font-medium">
                +{val} {stat.toUpperCase()}
              </p>
            );
          })}
        </div>
      )}

      {/* Special */}
      {item.special && (
        <p className="text-[11px] text-[#00f0ff] italic">{item.special}</p>
      )}

      {/* Lore */}
      <p className="text-[10px] text-slate-500 italic leading-relaxed">{item.lore}</p>
    </div>
  );
}

// ============================================================
// Main InventoryGrid
// ============================================================

export function InventoryGrid({ items, onUse, onEquip, onDrop, onClose }: InventoryGridProps) {
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    itemId: string;
    x: number;
    y: number;
  } | null>(null);

  // Resolve items with their definitions
  const resolvedItems = useMemo(() => {
    return items
      .map((entry) => ({
        ...entry,
        def: getItemById(entry.itemId) ?? null,
      }))
      .filter((entry): entry is { itemId: string; quantity: number; def: ItemDef } => entry.def !== null);
  }, [items]);

  // Filter
  const filteredItems = useMemo(() => {
    const filtered =
      activeFilter === "all"
        ? resolvedItems
        : resolvedItems.filter((entry) => entry.def.category === activeFilter);

    // Sort: category order -> rarity descending -> name
    return [...filtered].sort((a, b) => {
      const catA = CATEGORY_ORDER[a.def.category] ?? 99;
      const catB = CATEGORY_ORDER[b.def.category] ?? 99;
      if (catA !== catB) return catA - catB;
      const rarA = RARITY_ORDER[a.def.rarity] ?? 0;
      const rarB = RARITY_ORDER[b.def.rarity] ?? 0;
      if (rarB !== rarA) return rarB - rarA;
      return a.def.name.localeCompare(b.def.name);
    });
  }, [resolvedItems, activeFilter]);

  // Fill empty cells to maintain grid shape (min 24 cells)
  const gridCells = useMemo(() => {
    const cells: Array<{ itemId: string; quantity: number; def: ItemDef } | null> = [...filteredItems];
    const minCells = Math.max(24, filteredItems.length);
    while (cells.length < minCells) cells.push(null);
    return cells;
  }, [filteredItems]);

  // ESC to close
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (contextMenu) setContextMenu(null);
        else onClose();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose, contextMenu]);

  const handleCellClick = useCallback(
    (itemId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setSelectedItemId(itemId);
      setContextMenu({
        itemId,
        x: e.clientX,
        y: e.clientY,
      });
    },
    [],
  );

  const handleUse = useCallback(() => {
    if (contextMenu) {
      onUse(contextMenu.itemId);
      setContextMenu(null);
    }
  }, [contextMenu, onUse]);

  const handleEquipAction = useCallback(() => {
    if (contextMenu) {
      onEquip(contextMenu.itemId);
      setContextMenu(null);
    }
  }, [contextMenu, onEquip]);

  const handleDrop = useCallback(() => {
    if (contextMenu) {
      onDrop(contextMenu.itemId);
      setContextMenu(null);
    }
  }, [contextMenu, onDrop]);

  const selectedDef = useMemo(
    () => (selectedItemId ? getItemById(selectedItemId) ?? null : null),
    [selectedItemId],
  );

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-xl">
      <div className="flex h-[90vh] w-[95vw] max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0a0a0f]">
        {/* ---- Header ---- */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-bold text-white">Inventory</h2>
            <span className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-slate-400 border border-white/[0.06]">
              {totalItems} item{totalItems !== 1 ? "s" : ""}
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>

        {/* ---- Filter Tabs ---- */}
        <div className="flex gap-1 border-b border-white/[0.06] px-4 py-2">
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.id;
            const count =
              tab.id === "all"
                ? resolvedItems.length
                : resolvedItems.filter((i) => i.def.category === tab.id).length;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveFilter(tab.id);
                  setSelectedItemId(null);
                  setContextMenu(null);
                }}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all"
                style={{
                  backgroundColor: isActive ? "rgba(0,240,255,0.1)" : "transparent",
                  color: isActive ? "#00f0ff" : "rgb(148,163,184)",
                  border: isActive ? "1px solid rgba(0,240,255,0.2)" : "1px solid transparent",
                }}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
                <span
                  className="rounded-full px-1.5 py-0.5 text-[9px]"
                  style={{
                    backgroundColor: isActive ? "rgba(0,240,255,0.15)" : "rgba(255,255,255,0.05)",
                    color: isActive ? "#00f0ff" : "rgb(100,116,139)",
                  }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* ---- Body ---- */}
        <div className="flex flex-1 overflow-hidden flex-col lg:flex-row">
          {/* Grid */}
          <div className="flex-1 overflow-y-auto p-4">
            {filteredItems.length === 0 ? (
              <div className="flex h-full items-center justify-center">
                <div className="text-center">
                  <p className="text-3xl opacity-20">📦</p>
                  <p className="mt-2 text-sm text-slate-500">
                    {activeFilter === "all" ? "Your inventory is empty" : `No ${activeFilter} items`}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-6 gap-2 sm:grid-cols-6 max-sm:grid-cols-4">
                {gridCells.map((cell, idx) => (
                  <InventoryCell
                    key={cell ? cell.itemId : `empty-${idx}`}
                    item={cell?.def ?? null}
                    quantity={cell?.quantity ?? 0}
                    isSelected={!!cell && selectedItemId === cell.itemId}
                    onClick={() => {
                      if (cell) {
                        // Create a synthetic event position for context menu
                        setSelectedItemId(cell.itemId);
                        setContextMenu({
                          itemId: cell.itemId,
                          x: window.innerWidth / 2,
                          y: window.innerHeight / 2,
                        });
                      }
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Right: Selected item tooltip / detail */}
          <div className="w-full border-t border-white/[0.06] p-4 lg:w-[280px] lg:flex-none lg:border-l lg:border-t-0 overflow-y-auto">
            {selectedDef ? (
              <ItemTooltip item={selectedDef} />
            ) : (
              <div className="flex h-full items-center justify-center">
                <p className="text-xs text-slate-500">Select an item to view details</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ---- Context Menu ---- */}
      {contextMenu && (() => {
        const menuItem = getItemById(contextMenu.itemId);
        if (!menuItem) return null;
        return (
          <ContextMenu
            item={menuItem}
            position={{ x: contextMenu.x, y: contextMenu.y }}
            onUse={handleUse}
            onEquip={handleEquipAction}
            onDrop={handleDrop}
            onDismiss={() => setContextMenu(null)}
          />
        );
      })()}
    </div>
  );
}
