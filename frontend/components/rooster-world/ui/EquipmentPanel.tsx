"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { getItemById, RARITY_COLORS } from "@/lib/rooster-world/items";
import type { ItemDef, ItemCategory } from "@/lib/rooster-world/items";
import type { EquipmentSlot } from "@/lib/rooster-world/types";

// ============================================================
// Types
// ============================================================

interface EquipmentPanelProps {
  equipped: Record<string, string | null>; // slot -> itemId
  inventory: string[]; // owned item IDs
  playerLevel: number;
  onEquip: (slot: string, itemId: string) => void;
  onUnequip: (slot: string) => void;
  onClose: () => void;
}

// ============================================================
// Slot configuration
// ============================================================

interface SlotConfig {
  id: EquipmentSlot;
  label: string;
  icon: string;
  category: ItemCategory;
  position: { top: string; left: string };
}

const EQUIPMENT_SLOTS: SlotConfig[] = [
  { id: "accessory1", label: "Head", icon: "👑", category: "accessory", position: { top: "8%", left: "50%" } },
  { id: "accessory2", label: "Neck", icon: "📿", category: "accessory", position: { top: "25%", left: "50%" } },
  { id: "armor", label: "Body", icon: "🛡️", category: "armor", position: { top: "45%", left: "50%" } },
  { id: "spur", label: "Legs", icon: "🦶", category: "spur", position: { top: "68%", left: "50%" } },
  { id: "accessory3", label: "Tail", icon: "🪶", category: "accessory", position: { top: "85%", left: "50%" } },
];

// ============================================================
// Stat labels
// ============================================================

const STAT_LABELS: Record<string, { icon: string; label: string }> = {
  strength: { icon: "⚔️", label: "STR" },
  agility: { icon: "💨", label: "AGI" },
  charm: { icon: "✨", label: "CHA" },
  wisdom: { icon: "📖", label: "WIS" },
  vitality: { icon: "❤️", label: "VIT" },
  attack: { icon: "🗡️", label: "ATK" },
  defense: { icon: "🛡️", label: "DEF" },
  hp: { icon: "💚", label: "HP" },
  hunger: { icon: "🍚", label: "Hunger" },
  energy: { icon: "⚡", label: "Energy" },
  happiness: { icon: "❤️", label: "Happy" },
};

// ============================================================
// Sub-components
// ============================================================

function EquipSlotCircle({
  slotConfig,
  equippedItem,
  isSelected,
  onClick,
}: {
  slotConfig: SlotConfig;
  equippedItem: ItemDef | null;
  isSelected: boolean;
  onClick: () => void;
}) {
  const rarityColor = equippedItem ? RARITY_COLORS[equippedItem.rarity] : null;

  return (
    <button
      onClick={onClick}
      className="absolute flex flex-col items-center gap-1 -translate-x-1/2"
      style={{ top: slotConfig.position.top, left: slotConfig.position.left }}
      title={slotConfig.label}
    >
      <div
        className="flex h-12 w-12 items-center justify-center rounded-full border-2 transition-all duration-200"
        style={{
          borderColor: isSelected
            ? "#FFD700"
            : equippedItem
              ? rarityColor ?? "rgba(255,255,255,0.2)"
              : "rgba(255,255,255,0.08)",
          backgroundColor: equippedItem
            ? `${rarityColor}15`
            : "rgba(255,255,255,0.02)",
          boxShadow: isSelected
            ? "0 0 16px rgba(255,215,0,0.3)"
            : equippedItem
              ? `0 0 8px ${rarityColor}22`
              : "none",
        }}
      >
        <span className="text-lg">{equippedItem ? slotConfig.icon : "+"}</span>
      </div>
      <span className="text-[9px] font-medium text-slate-500">{slotConfig.label}</span>
      {equippedItem && (
        <span
          className="max-w-[72px] truncate text-[9px] font-semibold"
          style={{ color: rarityColor ?? "#fff" }}
        >
          {equippedItem.name}
        </span>
      )}
    </button>
  );
}

function StatComparison({
  stat,
  current,
  next,
}: {
  stat: string;
  current: number;
  next: number;
}) {
  const info = STAT_LABELS[stat] ?? { icon: "✨", label: stat.toUpperCase() };
  const diff = next - current;
  if (diff === 0) return null;

  return (
    <div className="flex items-center gap-2 text-xs">
      <span>{info.icon}</span>
      <span className="text-slate-400">{info.label}</span>
      <span className="text-slate-500">{current > 0 ? `+${current}` : "0"}</span>
      <span style={{ color: diff > 0 ? "#00ff88" : "#ff3366" }}>
        {diff > 0 ? `+${diff}` : diff} {diff > 0 ? "▲" : "▼"}
      </span>
      <span className="font-bold text-white">= +{next}</span>
    </div>
  );
}

function InventoryItemRow({
  item,
  meetsLevel,
  isHovered,
  onEquip,
  onHoverStart,
  onHoverEnd,
}: {
  item: ItemDef;
  meetsLevel: boolean;
  isHovered: boolean;
  onEquip: () => void;
  onHoverStart: () => void;
  onHoverEnd: () => void;
}) {
  const rarityColor = RARITY_COLORS[item.rarity];

  return (
    <div
      className="flex items-center gap-3 rounded-xl border p-3 transition-all"
      style={{
        borderColor: isHovered ? `${rarityColor}66` : "rgba(255,255,255,0.06)",
        backgroundColor: isHovered ? `${rarityColor}08` : "rgba(255,255,255,0.02)",
        filter: meetsLevel ? "none" : "grayscale(0.7)",
        opacity: meetsLevel ? 1 : 0.6,
      }}
      onMouseEnter={onHoverStart}
      onMouseLeave={onHoverEnd}
    >
      {/* Rarity dot */}
      <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: rarityColor }} />

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-white truncate">{item.name}</p>
        <div className="mt-0.5 flex flex-wrap gap-1">
          {Object.entries(item.statBonus).map(([stat, val]) => {
            if (!val) return null;
            const info = STAT_LABELS[stat];
            return (
              <span key={stat} className="text-[10px] text-[#00ff88]">
                +{val} {info?.label ?? stat}
              </span>
            );
          })}
        </div>
      </div>

      {/* Action */}
      {meetsLevel ? (
        <button
          onClick={onEquip}
          className="rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all hover:brightness-110 active:scale-95"
          style={{
            backgroundColor: `${rarityColor}20`,
            color: rarityColor,
            border: `1px solid ${rarityColor}33`,
          }}
        >
          Equip
        </button>
      ) : (
        <span className="rounded-md bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-400 flex-shrink-0">
          Lv.{item.requiredLevel}
        </span>
      )}
    </div>
  );
}

// ============================================================
// Main component
// ============================================================

export function EquipmentPanel({
  equipped,
  inventory,
  playerLevel,
  onEquip,
  onUnequip,
  onClose,
}: EquipmentPanelProps) {
  const [selectedSlot, setSelectedSlot] = useState<EquipmentSlot | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);

  // Resolve equipped items to their definitions
  const equippedItems = useMemo(() => {
    const result: Record<string, ItemDef | null> = {};
    for (const slot of EQUIPMENT_SLOTS) {
      const itemId = equipped[slot.id];
      result[slot.id] = itemId ? (getItemById(itemId) ?? null) : null;
    }
    return result;
  }, [equipped]);

  // Get the selected slot config
  const activeSlotConfig = useMemo(
    () => EQUIPMENT_SLOTS.find((s) => s.id === selectedSlot) ?? null,
    [selectedSlot],
  );

  // Get compatible items from inventory for the selected slot
  const compatibleItems = useMemo(() => {
    if (!activeSlotConfig) return [];
    return inventory
      .map((id) => getItemById(id))
      .filter((item): item is ItemDef => {
        if (!item) return false;
        // For accessory slots, match "accessory" category
        if (activeSlotConfig.category === "accessory" && item.category === "accessory") return true;
        if (activeSlotConfig.category === item.category) return true;
        return false;
      })
      .filter((item) => {
        // Exclude items already equipped in other slots
        for (const [slotId, equippedId] of Object.entries(equipped)) {
          if (slotId !== selectedSlot && equippedId === item.id) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Sort: legendary first, then by price desc
        const rarityOrder: Record<string, number> = { legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
        const ra = rarityOrder[a.rarity] ?? 0;
        const rb = rarityOrder[b.rarity] ?? 0;
        if (rb !== ra) return rb - ra;
        return b.price - a.price;
      });
  }, [activeSlotConfig, inventory, equipped, selectedSlot]);

  // Currently equipped item in selected slot
  const currentEquippedItem = selectedSlot ? equippedItems[selectedSlot] : null;

  // Hovered item for stat preview
  const hoveredItem = useMemo(
    () => (hoveredItemId ? getItemById(hoveredItemId) ?? null : null),
    [hoveredItemId],
  );

  // ESC to close
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (selectedSlot) setSelectedSlot(null);
        else onClose();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose, selectedSlot]);

  const handleEquip = useCallback(
    (itemId: string) => {
      if (!selectedSlot) return;
      onEquip(selectedSlot, itemId);
      setSelectedSlot(null);
    },
    [selectedSlot, onEquip],
  );

  const handleUnequip = useCallback(() => {
    if (!selectedSlot) return;
    onUnequip(selectedSlot);
    setSelectedSlot(null);
  }, [selectedSlot, onUnequip]);

  return (
    <div className="pointer-events-auto fixed right-0 top-0 z-50 flex h-full w-full max-w-[420px] flex-col border-l border-white/[0.06] bg-[#0a0a0f]/95 backdrop-blur-xl">
      {/* ---- Header ---- */}
      <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
        <h2 className="font-display text-lg font-bold text-white">Equipment</h2>
        <button
          onClick={onClose}
          className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
        >
          ✕
        </button>
      </div>

      {/* ---- Character silhouette with slots ---- */}
      <div className="relative mx-auto h-80 w-full max-w-[280px] flex-shrink-0 px-4 py-6">
        {/* Silhouette body line */}
        <div className="absolute left-1/2 top-[12%] h-[76%] w-0.5 -translate-x-1/2 bg-gradient-to-b from-white/10 via-white/5 to-white/10" />

        {/* Center rooster icon */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-4xl opacity-10">
          🐓
        </div>

        {/* Equipment slots */}
        {EQUIPMENT_SLOTS.map((slotConfig) => (
          <EquipSlotCircle
            key={slotConfig.id}
            slotConfig={slotConfig}
            equippedItem={equippedItems[slotConfig.id]}
            isSelected={selectedSlot === slotConfig.id}
            onClick={() => setSelectedSlot(selectedSlot === slotConfig.id ? null : slotConfig.id)}
          />
        ))}
      </div>

      {/* ---- Slot detail / item list ---- */}
      <div className="flex-1 overflow-y-auto border-t border-white/[0.06] px-4 py-4">
        {selectedSlot && activeSlotConfig ? (
          <div className="space-y-3">
            {/* Slot header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-lg">{activeSlotConfig.icon}</span>
                <h3 className="text-sm font-bold text-white">{activeSlotConfig.label} Slot</h3>
              </div>
              {currentEquippedItem && (
                <button
                  onClick={handleUnequip}
                  className="rounded-lg border border-[#ff3366]/30 bg-[#ff3366]/10 px-3 py-1 text-[11px] font-bold text-[#ff3366] transition hover:bg-[#ff3366]/20"
                >
                  Unequip
                </button>
              )}
            </div>

            {/* Current equipped */}
            {currentEquippedItem && (
              <div
                className="rounded-xl border p-3"
                style={{
                  borderColor: `${RARITY_COLORS[currentEquippedItem.rarity]}44`,
                  backgroundColor: `${RARITY_COLORS[currentEquippedItem.rarity]}08`,
                }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: RARITY_COLORS[currentEquippedItem.rarity] }}
                  />
                  <span
                    className="text-sm font-bold"
                    style={{ color: RARITY_COLORS[currentEquippedItem.rarity] }}
                  >
                    {currentEquippedItem.name}
                  </span>
                  <span className="text-[10px] text-emerald-400 font-semibold">EQUIPPED</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {Object.entries(currentEquippedItem.statBonus).map(([stat, val]) => {
                    if (!val) return null;
                    const info = STAT_LABELS[stat];
                    return (
                      <span key={stat} className="text-[10px] text-[#00ff88]">
                        +{val} {info?.label ?? stat}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Stat preview on hover */}
            {hoveredItem && currentEquippedItem && (
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Stat Change Preview</p>
                {(() => {
                  const allStats = new Set([
                    ...Object.keys(currentEquippedItem.statBonus),
                    ...Object.keys(hoveredItem.statBonus),
                  ]);
                  return Array.from(allStats).map((stat) => (
                    <StatComparison
                      key={stat}
                      stat={stat}
                      current={currentEquippedItem.statBonus[stat] ?? 0}
                      next={hoveredItem.statBonus[stat] ?? 0}
                    />
                  ));
                })()}
              </div>
            )}

            {/* Compatible items from inventory */}
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Compatible Items ({compatibleItems.length})
              </p>
              {compatibleItems.length === 0 ? (
                <p className="text-sm text-slate-500">No compatible items in inventory.</p>
              ) : (
                <div className="space-y-2">
                  {compatibleItems.map((item) => (
                    <InventoryItemRow
                      key={item.id}
                      item={item}
                      meetsLevel={playerLevel >= item.requiredLevel}
                      isHovered={hoveredItemId === item.id}
                      onEquip={() => handleEquip(item.id)}
                      onHoverStart={() => setHoveredItemId(item.id)}
                      onHoverEnd={() => setHoveredItemId(null)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-slate-500">Select an equipment slot above</p>
          </div>
        )}
      </div>
    </div>
  );
}
