"use client";

import { useState, useMemo, useEffect } from "react";
import { getNPCById } from "@/lib/rooster-world/npcs";
import { getItemsByIds, RARITY_COLORS, RARITY_STARS } from "@/lib/rooster-world/items";
import type { ItemDef } from "@/lib/rooster-world/items";
import type { Rarity } from "@/lib/rooster-world/types";

// -------------------------------------------------------
// Props
// -------------------------------------------------------
interface ShopPanelProps {
  npcId: string;
  playerGold: number;
  playerLevel: number;
  playerInventory: string[]; // owned item IDs
  onBuy: (itemId: string) => void;
  onClose: () => void;
}

// -------------------------------------------------------
// Stat display map
// -------------------------------------------------------
const STAT_LABELS: Record<string, { icon: string; label: string }> = {
  strength: { icon: "\u2694\uFE0F", label: "STR" },
  agility: { icon: "\uD83D\uDCA8", label: "AGI" },
  charm: { icon: "\u2728", label: "CHA" },
  wisdom: { icon: "\uD83D\uDCD6", label: "WIS" },
  vitality: { icon: "\u2764\uFE0F", label: "VIT" },
};

const COMBAT_LABELS: Record<string, { icon: string; label: string }> = {
  attack: { icon: "\uD83D\uDDE1\uFE0F", label: "ATK" },
  defense: { icon: "\uD83D\uDEE1\uFE0F", label: "DEF" },
};

const CATEGORY_LABELS: Record<string, string> = {
  spur: "Spur",
  armor: "Armor",
  accessory: "Accessory",
  food: "Food",
};

// -------------------------------------------------------
// Stars renderer
// -------------------------------------------------------
function RarityStars({ rarity }: { rarity: Rarity }) {
  const count = RARITY_STARS[rarity];
  const color = RARITY_COLORS[rarity];
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <span
          key={i}
          className="text-xs"
          style={{ color: i < count ? color : "#333340", opacity: i < count ? 1 : 0.4 }}
        >
          \u2605
        </span>
      ))}
    </div>
  );
}

// -------------------------------------------------------
// Item card
// -------------------------------------------------------
function ItemCard({
  item,
  isSelected,
  isOwned,
  canAfford,
  meetsLevel,
  onClick,
}: {
  item: ItemDef;
  isSelected: boolean;
  isOwned: boolean;
  canAfford: boolean;
  meetsLevel: boolean;
  onClick: () => void;
}) {
  const rarityColor = RARITY_COLORS[item.rarity];
  const dimmed = !meetsLevel;

  return (
    <button
      onClick={onClick}
      className="relative flex flex-col rounded-xl border p-3 text-left transition-all duration-200 hover:scale-[1.02]"
      style={{
        borderColor: isSelected ? "#FFD700" : `${rarityColor}44`,
        background: dimmed ? "rgba(255,255,255,0.01)" : "rgba(255,255,255,0.03)",
        boxShadow: isSelected ? `0 0 16px ${rarityColor}33, 0 0 4px #FFD70044` : "none",
        filter: dimmed ? "grayscale(0.7)" : "none",
      }}
    >
      {/* Level overlay */}
      {!meetsLevel && (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-black/50">
          <span className="rounded-lg bg-amber-500/20 px-2 py-1 text-xs font-bold text-amber-400">
            Lv.{item.requiredLevel}
          </span>
        </div>
      )}

      {/* Owned badge */}
      {isOwned && (
        <div className="absolute right-2 top-2 z-10 rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
          OWNED
        </div>
      )}

      {/* Rarity dot + name */}
      <div className="flex items-center gap-1.5">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{ backgroundColor: rarityColor }}
        />
        <span className="text-sm font-bold text-white truncate">{item.name}</span>
      </div>

      {/* Category badge */}
      <div className="mt-1 flex items-center gap-2">
        <span
          className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
          style={{
            backgroundColor: `${rarityColor}15`,
            color: rarityColor,
            border: `1px solid ${rarityColor}33`,
          }}
        >
          {CATEGORY_LABELS[item.category] ?? item.category}
        </span>
      </div>

      {/* Price */}
      <div className="mt-2 flex items-center justify-between">
        <span
          className="text-xs font-bold"
          style={{ color: canAfford || isOwned ? "#FFD700" : "#ff3366" }}
        >
          \uD83E\uDE99 {item.price.toLocaleString()}
        </span>
      </div>
    </button>
  );
}

// -------------------------------------------------------
// Detail panel
// -------------------------------------------------------
function ItemDetail({
  item,
  playerGold,
  playerLevel,
  isOwned,
  onBuy,
}: {
  item: ItemDef;
  playerGold: number;
  playerLevel: number;
  isOwned: boolean;
  onBuy: (itemId: string) => void;
}) {
  const rarityColor = RARITY_COLORS[item.rarity];
  const canAfford = playerGold >= item.price;
  const meetsLevel = playerLevel >= item.requiredLevel;

  // Button state
  let btnText = `Buy for ${item.price.toLocaleString()} \uD83E\uDE99`;
  let btnDisabled = false;
  let btnClass =
    "w-full rounded-xl bg-gradient-to-r from-[#FFD700] to-[#FF8C00] px-4 py-3 text-sm font-bold text-black transition-all hover:brightness-110";

  if (isOwned) {
    btnText = "Already Owned";
    btnDisabled = true;
    btnClass =
      "w-full rounded-xl bg-slate-700/50 px-4 py-3 text-sm font-bold text-slate-500 cursor-not-allowed";
  } else if (!meetsLevel) {
    btnText = `Level ${item.requiredLevel} Required`;
    btnDisabled = true;
    btnClass =
      "w-full rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-sm font-bold text-amber-400 cursor-not-allowed";
  } else if (!canAfford) {
    btnText = "Not Enough Gold";
    btnDisabled = true;
    btnClass =
      "w-full rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm font-bold text-red-400 cursor-not-allowed";
  }

  return (
    <div className="flex h-full flex-col">
      {/* Name */}
      <h3 className="text-lg font-bold" style={{ color: rarityColor }}>
        {item.name}
      </h3>

      {/* Rarity stars */}
      <div className="mt-1">
        <RarityStars rarity={item.rarity} />
      </div>

      {/* Category + level badges */}
      <div className="mt-3 flex flex-wrap gap-2">
        <span
          className="rounded-lg px-2 py-1 text-[11px] font-semibold"
          style={{
            backgroundColor: `${rarityColor}15`,
            color: rarityColor,
            border: `1px solid ${rarityColor}33`,
          }}
        >
          {CATEGORY_LABELS[item.category] ?? item.category}
        </span>
        <span className="rounded-lg bg-white/[0.06] px-2 py-1 text-[11px] font-semibold text-slate-400 border border-white/[0.06]">
          Lv. {item.requiredLevel}+
        </span>
      </div>

      {/* Stat bonuses */}
      {Object.keys(item.statBonus).length > 0 && (
        <div className="mt-4 space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Bonuses
          </p>
          {Object.entries(item.statBonus).map(([stat, value]) => {
            if (!value) return null;
            const statInfo = STAT_LABELS[stat];
            const combatInfo = COMBAT_LABELS[stat];
            const info = statInfo ?? combatInfo;
            return (
              <div key={stat} className="flex items-center gap-2 text-xs">
                <span>{info?.icon ?? "\u2728"}</span>
                <span className="text-[#00ff88] font-semibold">
                  +{value} {info?.label ?? stat.toUpperCase()}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Special ability */}
      {item.special && (
        <div className="mt-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Special
          </p>
          <p className="mt-1 text-xs text-[#00f0ff]">{item.special}</p>
        </div>
      )}

      {/* Lore */}
      <div className="mt-4 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Lore</p>
        <p className="mt-1 text-xs italic text-slate-400 leading-relaxed">{item.lore}</p>
      </div>

      {/* Buy button */}
      <div className="mt-4">
        <button onClick={() => onBuy(item.id)} disabled={btnDisabled} className={btnClass}>
          {btnText}
        </button>
      </div>
    </div>
  );
}

// -------------------------------------------------------
// Main ShopPanel
// -------------------------------------------------------
export function ShopPanel({
  npcId,
  playerGold,
  playerLevel,
  playerInventory,
  onBuy,
  onClose,
}: ShopPanelProps) {
  const npc = getNPCById(npcId);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  // Get items this NPC sells, sorted by price ascending
  // npc.inventory is ShopItem[] with { itemId, stock } — extract IDs
  const shopItems = useMemo(() => {
    if (!npc) return [];
    const ids = npc.inventory.map((s) => s.itemId);
    return getItemsByIds(ids).sort((a, b) => a.price - b.price);
  }, [npc]);

  // Auto-select first item
  useEffect(() => {
    if (shopItems.length > 0 && !selectedItemId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedItemId(shopItems[0].id);
    }
  }, [shopItems, selectedItemId]);

  const selectedItem = useMemo(
    () => shopItems.find((i) => i.id === selectedItemId) ?? null,
    [shopItems, selectedItemId],
  );

  // ESC to close
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  if (!npc) return null;

  const npcName = npc.name;
  const accentColor = npc.accentColor;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-xl">
      <div className="flex h-[90vh] w-[95vw] max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0a0a0f]">
        {/* ---- Header ---- */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-3">
            <div
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <h2 className="text-lg font-bold text-white">
              {npcName}
              <span className="ml-2 text-sm font-normal text-slate-500">Shop</span>
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <span className="rounded-lg bg-[#FFD700]/10 px-3 py-1.5 text-sm font-bold text-[#FFD700] border border-[#FFD700]/20">
              \uD83E\uDE99 {playerGold.toLocaleString()}
            </span>
            <button
              onClick={onClose}
              className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              \u2715
            </button>
          </div>
        </div>

        {/* ---- Body: grid + detail ---- */}
        <div className="flex flex-1 overflow-hidden flex-col lg:flex-row">
          {/* Left: Item grid */}
          <div className="flex-1 overflow-y-auto border-b border-white/[0.06] p-4 lg:w-[60%] lg:border-b-0 lg:border-r lg:flex-none">
            {shopItems.length === 0 ? (
              <div className="flex h-full items-center justify-center">
                <p className="text-sm text-slate-500">This merchant has no items for sale.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {shopItems.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    isSelected={selectedItemId === item.id}
                    isOwned={playerInventory.includes(item.id)}
                    canAfford={playerGold >= item.price}
                    meetsLevel={playerLevel >= item.requiredLevel}
                    onClick={() => setSelectedItemId(item.id)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Right: Detail panel */}
          <div className="flex-1 overflow-y-auto p-5 lg:w-[40%] lg:flex-none">
            {selectedItem ? (
              <ItemDetail
                item={selectedItem}
                playerGold={playerGold}
                playerLevel={playerLevel}
                isOwned={playerInventory.includes(selectedItem.id)}
                onBuy={onBuy}
              />
            ) : (
              <div className="flex h-full items-center justify-center">
                <p className="text-sm text-slate-500">Select an item to view details</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
