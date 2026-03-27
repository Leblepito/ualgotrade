"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { RARITY_COLORS } from "@/lib/rooster-world/items";
import type { Rarity } from "@/lib/rooster-world/types";

// ============================================================
// Types
// ============================================================

type EquipmentSlot = "left_spur" | "right_spur" | "left_wing" | "right_wing" | "head";

interface EquippedItemInfo {
  id: string;
  name: string;
  modelPath: string;
  rarity: string;
}

interface InventoryItemInfo {
  id: string;
  name: string;
  slot: EquipmentSlot;
  type: string;
  rarity: string;
  modelPath: string;
  statBonus: Record<string, number>;
}

interface EquipmentPanelProps {
  /** Currently equipped items per slot */
  equipped: Partial<Record<EquipmentSlot, EquippedItemInfo | null>>;
  /** Available items in inventory */
  inventory: InventoryItemInfo[];
  /** Callback when player equips an item */
  onEquip: (itemId: string, slot: EquipmentSlot) => void;
  /** Callback when player unequips an item */
  onUnequip: (slot: EquipmentSlot) => void;
  /** Whether panel is open */
  open: boolean;
  /** Close handler */
  onClose: () => void;
}

// ============================================================
// Slot configuration — positioned around the rooster silhouette
// ============================================================

interface SlotConfig {
  id: EquipmentSlot;
  label: string;
  icon: string;
  /** Position on the silhouette diagram (percentages) */
  position: { top: string; left: string };
  /** Connector line angle class for the visual wire */
  connectorSide: "left" | "right" | "center";
}

const SLOT_CONFIGS: SlotConfig[] = [
  {
    id: "head",
    label: "Head",
    icon: "👑",
    position: { top: "6%", left: "50%" },
    connectorSide: "center",
  },
  {
    id: "left_wing",
    label: "Left Wing",
    icon: "🪽",
    position: { top: "38%", left: "12%" },
    connectorSide: "left",
  },
  {
    id: "right_wing",
    label: "Right Wing",
    icon: "🪽",
    position: { top: "38%", left: "88%" },
    connectorSide: "right",
  },
  {
    id: "left_spur",
    label: "Left Spur",
    icon: "⚔️",
    position: { top: "78%", left: "28%" },
    connectorSide: "left",
  },
  {
    id: "right_spur",
    label: "Right Spur",
    icon: "⚔️",
    position: { top: "78%", left: "72%" },
    connectorSide: "right",
  },
];

// ============================================================
// Rarity helpers
// ============================================================

const RARITY_ORDER: Record<string, number> = {
  legendary: 5,
  epic: 4,
  rare: 3,
  uncommon: 2,
  common: 1,
};

function getRarityColor(rarity: string): string {
  return RARITY_COLORS[rarity as Rarity] ?? "#94a3b8";
}

// ============================================================
// Stat label mapping
// ============================================================

const STAT_LABELS: Record<string, { icon: string; label: string }> = {
  strength: { icon: "⚔️", label: "STR" },
  str: { icon: "⚔️", label: "STR" },
  agility: { icon: "💨", label: "AGI" },
  agi: { icon: "💨", label: "AGI" },
  charm: { icon: "✨", label: "CHA" },
  cha: { icon: "✨", label: "CHA" },
  wisdom: { icon: "📖", label: "WIS" },
  wis: { icon: "📖", label: "WIS" },
  vitality: { icon: "❤️", label: "VIT" },
  vit: { icon: "❤️", label: "VIT" },
  attack: { icon: "🗡️", label: "ATK" },
  atk: { icon: "🗡️", label: "ATK" },
  defense: { icon: "🛡️", label: "DEF" },
  def: { icon: "🛡️", label: "DEF" },
  crit: { icon: "💥", label: "CRIT" },
  hp: { icon: "💚", label: "HP" },
  sta: { icon: "⚡", label: "STA" },
};

// ============================================================
// Sub-components
// ============================================================

/** Single equipment slot circle on the silhouette diagram */
function SlotCircle({
  config,
  equippedItem,
  isSelected,
  onClick,
}: {
  config: SlotConfig;
  equippedItem: EquippedItemInfo | null;
  isSelected: boolean;
  onClick: () => void;
}) {
  const rarityColor = equippedItem ? getRarityColor(equippedItem.rarity) : null;
  const isEmpty = !equippedItem;

  return (
    <button
      onClick={onClick}
      className="absolute flex flex-col items-center gap-1 -translate-x-1/2 -translate-y-1/2 transition-transform duration-200 hover:scale-105 active:scale-95"
      style={{ top: config.position.top, left: config.position.left }}
      title={`${config.label}${equippedItem ? ` — ${equippedItem.name}` : " (Empty)"}`}
    >
      {/* Outer ring */}
      <div
        className="relative flex h-14 w-14 items-center justify-center rounded-full border-2 transition-all duration-300"
        style={{
          borderColor: isSelected
            ? "#FFD700"
            : isEmpty
              ? "rgba(255,255,255,0.08)"
              : `${rarityColor}88`,
          backgroundColor: isSelected
            ? "rgba(255,215,0,0.08)"
            : isEmpty
              ? "rgba(255,255,255,0.02)"
              : `${rarityColor}10`,
          boxShadow: isSelected
            ? "0 0 20px rgba(255,215,0,0.25), 0 0 40px rgba(255,215,0,0.08)"
            : isEmpty
              ? "none"
              : `0 0 12px ${rarityColor}18, inset 0 0 8px ${rarityColor}08`,
        }}
      >
        {/* Animated pulse ring for selected */}
        {isSelected && (
          <span
            className="absolute inset-0 animate-ping rounded-full border border-[#FFD700]/30"
            style={{ animationDuration: "2s" }}
          />
        )}

        {/* Icon */}
        <span className="text-lg">{isEmpty ? "+" : config.icon}</span>

        {/* Equipped indicator dot */}
        {!isEmpty && (
          <span
            className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0a0a0f]"
            style={{ backgroundColor: rarityColor ?? "#94a3b8" }}
          />
        )}
      </div>

      {/* Slot label */}
      <span className="text-[9px] font-medium tracking-wide text-slate-500 uppercase">
        {config.label}
      </span>

      {/* Item name (if equipped) */}
      {equippedItem && (
        <span
          className="max-w-[80px] truncate text-[10px] font-semibold leading-tight"
          style={{ color: rarityColor ?? "#fff" }}
        >
          {equippedItem.name}
        </span>
      )}
    </button>
  );
}

/** Rooster silhouette SVG — stylized outline */
function RoosterSilhouette() {
  return (
    <svg
      viewBox="0 0 200 280"
      className="absolute left-1/2 top-1/2 h-[70%] w-[60%] -translate-x-1/2 -translate-y-1/2 opacity-[0.06]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Comb */}
      <path d="M95 35 Q90 20 95 15 Q100 10 105 15 Q110 20 105 35" className="text-[#ff3366]" />
      {/* Head */}
      <ellipse cx="100" cy="48" rx="18" ry="16" className="text-white" />
      {/* Beak */}
      <path d="M118 48 L130 52 L118 54" className="text-amber-400" />
      {/* Eye */}
      <circle cx="108" cy="44" r="2.5" className="text-white" fill="currentColor" />
      {/* Wattle */}
      <path d="M110 58 Q115 68 108 72" className="text-[#ff3366]" />
      {/* Neck */}
      <path d="M88 60 Q80 80 78 100" className="text-white" />
      <path d="M112 60 Q120 80 122 100" className="text-white" />
      {/* Body */}
      <ellipse cx="100" cy="140" rx="45" ry="50" className="text-white" />
      {/* Left wing */}
      <path d="M58 120 Q30 140 40 170 Q50 155 58 160" className="text-white" />
      {/* Right wing */}
      <path d="M142 120 Q170 140 160 170 Q150 155 142 160" className="text-white" />
      {/* Tail feathers */}
      <path d="M80 180 Q60 210 50 240 Q65 225 80 230" className="text-white" />
      <path d="M90 185 Q75 220 70 250 Q85 235 90 240" className="text-white" />
      <path d="M100 186 Q95 225 92 258 Q105 240 100 245" className="text-white" />
      {/* Left leg */}
      <path d="M85 188 L80 230 L68 240 M80 230 L80 242 M80 230 L90 240" className="text-white" />
      {/* Right leg */}
      <path d="M115 188 L120 230 L132 240 M120 230 L120 242 M120 230 L110 240" className="text-white" />
      {/* Left spur */}
      <path d="M80 222 L70 215" className="text-amber-400" strokeWidth="2" />
      {/* Right spur */}
      <path d="M120 222 L130 215" className="text-amber-400" strokeWidth="2" />
    </svg>
  );
}

/** Stat bonus badge row */
function StatBonusBadges({ statBonus }: { statBonus: Record<string, number> }) {
  const entries = Object.entries(statBonus).filter(([, val]) => val !== 0);
  if (entries.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1">
      {entries.map(([stat, val]) => {
        const info = STAT_LABELS[stat.toLowerCase()] ?? { icon: "✨", label: stat.toUpperCase() };
        const isPositive = val > 0;
        return (
          <span
            key={stat}
            className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-bold"
            style={{
              backgroundColor: isPositive ? "rgba(0,255,136,0.08)" : "rgba(255,51,102,0.08)",
              color: isPositive ? "#00ff88" : "#ff3366",
              border: `1px solid ${isPositive ? "rgba(0,255,136,0.15)" : "rgba(255,51,102,0.15)"}`,
            }}
          >
            <span className="text-[8px]">{info.icon}</span>
            {isPositive ? "+" : ""}{val} {info.label}
          </span>
        );
      })}
    </div>
  );
}

/** Rarity badge */
function RarityBadge({ rarity }: { rarity: string }) {
  const color = getRarityColor(rarity);
  return (
    <span
      className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
      style={{
        backgroundColor: `${color}12`,
        color,
        border: `1px solid ${color}30`,
      }}
    >
      {rarity}
    </span>
  );
}

/** Single inventory item card for the slot detail dropdown */
function InventoryItemCard({
  item,
  onEquip,
}: {
  item: InventoryItemInfo;
  onEquip: () => void;
}) {
  const rarityColor = getRarityColor(item.rarity);

  return (
    <div
      className="group flex items-start gap-3 rounded-xl border p-3 transition-all duration-200 hover:bg-white/[0.03]"
      style={{
        borderColor: "rgba(255,255,255,0.06)",
        backgroundColor: "rgba(255,255,255,0.02)",
      }}
    >
      {/* Rarity dot */}
      <span
        className="mt-1 h-2.5 w-2.5 flex-shrink-0 rounded-full"
        style={{ backgroundColor: rarityColor }}
      />

      {/* Item info */}
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-bold text-white">{item.name}</p>
          <RarityBadge rarity={item.rarity} />
        </div>
        <StatBonusBadges statBonus={item.statBonus} />
      </div>

      {/* Equip button */}
      <button
        onClick={onEquip}
        className="flex-shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all duration-200 hover:brightness-110 active:scale-95"
        style={{
          backgroundColor: `${rarityColor}15`,
          color: rarityColor,
          border: `1px solid ${rarityColor}30`,
        }}
      >
        Equip
      </button>
    </div>
  );
}

// ============================================================
// Main EquipmentPanel
// ============================================================

export function EquipmentPanel({
  equipped,
  inventory,
  onEquip,
  onUnequip,
  open,
  onClose,
}: EquipmentPanelProps) {
  const [selectedSlot, setSelectedSlot] = useState<EquipmentSlot | null>(null);

  // Reset selected slot when panel closes
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!open) setSelectedSlot(null);
  }, [open]);

  // ESC to close: first deselect slot, then close panel
  useEffect(() => {
    if (!open) return;

    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (selectedSlot) {
          setSelectedSlot(null);
        } else {
          onClose();
        }
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose, selectedSlot]);

  // Items compatible with the selected slot
  const compatibleItems = useMemo(() => {
    if (!selectedSlot) return [];
    return inventory
      .filter((item) => item.slot === selectedSlot)
      .sort((a, b) => {
        const ra = RARITY_ORDER[a.rarity] ?? 0;
        const rb = RARITY_ORDER[b.rarity] ?? 0;
        if (rb !== ra) return rb - ra;
        return a.name.localeCompare(b.name);
      });
  }, [inventory, selectedSlot]);

  // Currently equipped item in the selected slot
  const currentEquippedInSlot = selectedSlot ? (equipped[selectedSlot] ?? null) : null;

  // Selected slot config
  const activeSlotConfig = useMemo(
    () => SLOT_CONFIGS.find((s) => s.id === selectedSlot) ?? null,
    [selectedSlot],
  );

  // Total equipped count
  const equippedCount = useMemo(
    () => SLOT_CONFIGS.filter((s) => equipped[s.id] != null).length,
    [equipped],
  );

  const handleEquip = useCallback(
    (itemId: string) => {
      if (!selectedSlot) return;
      onEquip(itemId, selectedSlot);
      setSelectedSlot(null);
    },
    [selectedSlot, onEquip],
  );

  const handleUnequip = useCallback(() => {
    if (!selectedSlot) return;
    onUnequip(selectedSlot);
    setSelectedSlot(null);
  }, [selectedSlot, onUnequip]);

  // Do not render when closed
  if (!open) return null;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Slide-out panel */}
      <div
        className="relative flex h-full w-full max-w-[440px] flex-col border-l border-white/[0.06] bg-[#0a0a0f]/95 backdrop-blur-xl shadow-2xl"
        style={{
          animation: "slideInRight 0.3s ease-out",
        }}
      >
        {/* ---- Header ---- */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-bold text-white">Equipment</h2>
            <span className="rounded-lg bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-slate-400 border border-white/[0.06]">
              {equippedCount}/5 slots
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>

        {/* ---- Rooster silhouette with slot circles ---- */}
        <div className="relative mx-auto h-[340px] w-full max-w-[340px] flex-shrink-0 px-4 py-4">
          {/* Silhouette */}
          <RoosterSilhouette />

          {/* Connector lines from center to slot positions */}
          <svg className="absolute inset-0 h-full w-full pointer-events-none opacity-20">
            {/* Center body point */}
            {SLOT_CONFIGS.map((slot) => {
              const cx = 50; // center %
              const cy = 48; // center %
              const sx = parseFloat(slot.position.left);
              const sy = parseFloat(slot.position.top);
              return (
                <line
                  key={slot.id}
                  x1={`${cx}%`}
                  y1={`${cy}%`}
                  x2={`${sx}%`}
                  y2={`${sy}%`}
                  stroke={equipped[slot.id] ? getRarityColor(equipped[slot.id]?.rarity ?? "common") : "rgba(255,255,255,0.2)"}
                  strokeWidth="1"
                  strokeDasharray={equipped[slot.id] ? "none" : "4 4"}
                />
              );
            })}
          </svg>

          {/* Equipment slot circles */}
          {SLOT_CONFIGS.map((config) => (
            <SlotCircle
              key={config.id}
              config={config}
              equippedItem={equipped[config.id] ?? null}
              isSelected={selectedSlot === config.id}
              onClick={() =>
                setSelectedSlot(selectedSlot === config.id ? null : config.id)
              }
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
                {currentEquippedInSlot && (
                  <button
                    onClick={handleUnequip}
                    className="rounded-lg border border-[#ff3366]/30 bg-[#ff3366]/10 px-3 py-1.5 text-[11px] font-bold text-[#ff3366] transition-all hover:bg-[#ff3366]/20 active:scale-95"
                  >
                    Unequip
                  </button>
                )}
              </div>

              {/* Currently equipped item card */}
              {currentEquippedInSlot && (
                <div
                  className="rounded-xl border p-3"
                  style={{
                    borderColor: `${getRarityColor(currentEquippedInSlot.rarity)}44`,
                    backgroundColor: `${getRarityColor(currentEquippedInSlot.rarity)}08`,
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: getRarityColor(currentEquippedInSlot.rarity) }}
                    />
                    <span
                      className="text-sm font-bold"
                      style={{ color: getRarityColor(currentEquippedInSlot.rarity) }}
                    >
                      {currentEquippedInSlot.name}
                    </span>
                    <RarityBadge rarity={currentEquippedInSlot.rarity} />
                    <span className="text-[10px] font-semibold text-emerald-400">EQUIPPED</span>
                  </div>
                </div>
              )}

              {/* Separator */}
              <div className="h-px bg-white/[0.04]" />

              {/* Available items from inventory */}
              <div>
                <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Available Items ({compatibleItems.length})
                </p>

                {compatibleItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8">
                    <span className="text-3xl opacity-15">📦</span>
                    <p className="mt-2 text-xs text-slate-500">
                      No compatible items in your inventory for this slot.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {compatibleItems.map((item) => (
                      <InventoryItemCard
                        key={item.id}
                        item={item}
                        onEquip={() => handleEquip(item.id)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* No slot selected — prompt */
            <div className="flex h-full flex-col items-center justify-center gap-3 py-8">
              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-white/[0.06] bg-white/[0.02]">
                <span className="text-2xl opacity-30">🐓</span>
              </div>
              <p className="text-sm text-slate-500">
                Select an equipment slot to manage gear
              </p>
              <p className="max-w-[240px] text-center text-[11px] leading-relaxed text-slate-600">
                Click any slot on the rooster diagram above to view equipped items and swap gear from your inventory.
              </p>
            </div>
          )}
        </div>

        {/* ---- Footer with total stat bonuses ---- */}
        <EquipmentFooter equipped={equipped} inventory={inventory} />
      </div>

      {/* Slide-in animation keyframes */}
      <style jsx>{`
        @keyframes slideInRight {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
}

// ============================================================
// Footer — shows aggregate stat bonuses from all equipped items
// ============================================================

function EquipmentFooter({
  equipped,
  inventory,
}: {
  equipped: Partial<Record<EquipmentSlot, EquippedItemInfo | null>>;
  inventory: InventoryItemInfo[];
}) {
  // Calculate total bonuses from equipped items
  const totalBonuses = useMemo(() => {
    const bonuses: Record<string, number> = {};
    for (const slot of SLOT_CONFIGS) {
      const equippedItem = equipped[slot.id];
      if (!equippedItem) continue;

      // Find the full item info from inventory to get stat bonuses
      const fullItem = inventory.find((i) => i.id === equippedItem.id);
      if (!fullItem) continue;

      for (const [stat, val] of Object.entries(fullItem.statBonus)) {
        if (val) bonuses[stat] = (bonuses[stat] ?? 0) + val;
      }
    }
    return bonuses;
  }, [equipped, inventory]);

  const bonusEntries = Object.entries(totalBonuses).filter(([, v]) => v !== 0);

  if (bonusEntries.length === 0) return null;

  return (
    <div className="border-t border-white/[0.06] px-5 py-3">
      <p className="mb-1.5 text-[9px] font-semibold uppercase tracking-wider text-slate-500">
        Total Equipment Bonuses
      </p>
      <div className="flex flex-wrap gap-1.5">
        {bonusEntries.map(([stat, val]) => {
          const info = STAT_LABELS[stat.toLowerCase()] ?? { icon: "✨", label: stat.toUpperCase() };
          return (
            <span
              key={stat}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold"
              style={{
                backgroundColor: "rgba(0,240,255,0.06)",
                color: "#00f0ff",
                border: "1px solid rgba(0,240,255,0.12)",
              }}
            >
              <span className="text-[9px]">{info.icon}</span>
              +{val} {info.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================
// Export types for consumers
// ============================================================

export type { EquipmentSlot, EquippedItemInfo, InventoryItemInfo, EquipmentPanelProps };
