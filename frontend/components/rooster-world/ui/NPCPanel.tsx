"use client";

import { useState, useEffect } from "react";
import type { NPC, FoodItem } from "@/lib/rooster-world/types";
import { getFoodItems, buyFood, interactNPC } from "@/lib/rooster-world/api";

interface NPCPanelProps {
  npc: NPC;
  onClose: () => void;
}

const TYPE_LABELS: Record<NPC["npc_type"], string> = {
  merchant: "Merchant",
  trainer: "Combat Trainer",
  healer: "Healer",
  quest_giver: "Quest Giver",
};

const TYPE_COLORS: Record<NPC["npc_type"], string> = {
  merchant: "#00ff88",
  trainer: "#00f0ff",
  healer: "#ff69b4",
  quest_giver: "#FFD700",
};

function MerchantContent() {
  const [items, setItems] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    getFoodItems()
      .then((data) => setItems(data as unknown as FoodItem[]))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  async function handleBuy(itemId: string, price: number) {
    setBuying(itemId);
    try {
      await buyFood(itemId);
      setMessage(`Purchased! -${price} u2coin`);
      setTimeout(() => setMessage(null), 2000);
    } catch {
      setMessage("Purchase failed");
      setTimeout(() => setMessage(null), 2500);
    } finally {
      setBuying(null);
    }
  }

  if (loading) return <p className="py-4 text-center text-sm text-slate-500">Loading inventory...</p>;

  return (
    <div className="space-y-2">
      {message && (
        <div className="rounded-lg border border-[#00ff88]/30 bg-[#00ff88]/10 px-3 py-2 text-xs text-[#00ff88]">{message}</div>
      )}
      {items.map((item) => (
        <div key={item.item_id} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
          <div className="flex-1">
            <p className="text-sm font-semibold text-white">{item.name}</p>
            <p className="text-[11px] text-slate-500">{item.description}</p>
            <div className="mt-1 flex gap-3 text-[10px] text-slate-400">
              {item.hunger_restore > 0 && <span>+{item.hunger_restore} hunger</span>}
              {item.energy_restore > 0 && <span>+{item.energy_restore} energy</span>}
              {item.happiness_restore > 0 && <span>+{item.happiness_restore} happy</span>}
              {item.stat_boost_type && <span className="text-[#ffaa00]">+{item.stat_boost_amount} {item.stat_boost_type}</span>}
            </div>
          </div>
          <button onClick={() => handleBuy(item.item_id, item.price_u2coin)} disabled={buying === item.item_id} className="ml-3 rounded-lg bg-gradient-to-r from-[#00f0ff] to-[#0080ff] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50 hover:opacity-90 transition-opacity">
            {buying === item.item_id ? "..." : `${item.price_u2coin} u2`}
          </button>
        </div>
      ))}
    </div>
  );
}

function TrainerContent() {
  const [training, setTraining] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const options = [
    { id: "strength_drill", label: "Strength Drill", stat: "STR", cost: 30, xp: 50 },
    { id: "agility_training", label: "Agility Training", stat: "AGI", cost: 30, xp: 50 },
    { id: "wisdom_lecture", label: "Wisdom Lecture", stat: "WIS", cost: 20, xp: 40 },
    { id: "vitality_conditioning", label: "Vitality Conditioning", stat: "VIT", cost: 25, xp: 45 },
    { id: "charm_workshop", label: "Charm Workshop", stat: "CHA", cost: 20, xp: 40 },
  ];

  async function handleTrain(optionId: string, cost: number) {
    setTraining(optionId);
    try {
      await interactNPC("trainer", optionId);
      setMessage(`Training complete! -${cost} u2coin`);
      setTimeout(() => setMessage(null), 2500);
    } catch {
      setMessage("Training failed");
      setTimeout(() => setMessage(null), 2500);
    } finally {
      setTraining(null);
    }
  }

  return (
    <div className="space-y-2">
      {message && <div className="rounded-lg border border-[#00f0ff]/30 bg-[#00f0ff]/10 px-3 py-2 text-xs text-[#00f0ff]">{message}</div>}
      {options.map((opt) => (
        <div key={opt.id} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
          <div>
            <p className="text-sm font-semibold text-white">{opt.label}</p>
            <p className="text-[11px] text-slate-500">+{opt.stat} stat | +{opt.xp} XP</p>
          </div>
          <button onClick={() => handleTrain(opt.id, opt.cost)} disabled={training === opt.id} className="ml-3 rounded-lg bg-gradient-to-r from-[#00f0ff] to-[#0080ff] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50 hover:opacity-90 transition-opacity">
            {training === opt.id ? "..." : `${opt.cost} u2`}
          </button>
        </div>
      ))}
    </div>
  );
}

function HealerContent() {
  const [healing, setHealing] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const options = [
    { id: "restore_hunger", label: "Feed & Restore", desc: "Hunger +50", cost: 10 },
    { id: "restore_energy", label: "Rest Treatment", desc: "Energy +50", cost: 15 },
    { id: "full_cleanse", label: "Full Cleanse", desc: "Cleanliness +60", cost: 20 },
    { id: "full_restore", label: "Full Restoration", desc: "All needs +30", cost: 50 },
  ];

  async function handleHeal(optionId: string, cost: number) {
    setHealing(optionId);
    try {
      await interactNPC("healer", optionId);
      setMessage(`Treatment complete! -${cost} u2coin`);
      setTimeout(() => setMessage(null), 2500);
    } catch {
      setMessage("Treatment failed");
      setTimeout(() => setMessage(null), 2500);
    } finally {
      setHealing(null);
    }
  }

  return (
    <div className="space-y-2">
      {message && <div className="rounded-lg border border-[#ff69b4]/30 bg-[#ff69b4]/10 px-3 py-2 text-xs text-[#ff69b4]">{message}</div>}
      {options.map((opt) => (
        <div key={opt.id} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
          <div>
            <p className="text-sm font-semibold text-white">{opt.label}</p>
            <p className="text-[11px] text-slate-500">{opt.desc}</p>
          </div>
          <button onClick={() => handleHeal(opt.id, opt.cost)} disabled={healing === opt.id} className="ml-3 rounded-lg bg-gradient-to-r from-[#ff69b4] to-[#ff3366] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50 hover:opacity-90 transition-opacity">
            {healing === opt.id ? "..." : `${opt.cost} u2`}
          </button>
        </div>
      ))}
    </div>
  );
}

export function NPCPanel({ npc, onClose }: NPCPanelProps) {
  const accentColor = TYPE_COLORS[npc.npc_type];
  const dialogue = npc.dialogue?.greeting ?? "Greetings, young rooster.";

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-xl border border-white/10 bg-slate-900/95 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h3 className="font-bold text-white">{npc.name}</h3>
            <p className="text-xs" style={{ color: accentColor }}>{TYPE_LABELS[npc.npc_type]}</p>
          </div>
          <button onClick={onClose} className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-400 hover:text-white transition-colors">X</button>
        </div>
        <div className="px-5 py-3">
          <p className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-sm italic text-slate-300">&ldquo;{dialogue}&rdquo;</p>
        </div>
        <div className="max-h-72 overflow-y-auto px-5 pb-5">
          {npc.npc_type === "merchant" && <MerchantContent />}
          {npc.npc_type === "trainer" && <TrainerContent />}
          {npc.npc_type === "healer" && <HealerContent />}
          {npc.npc_type === "quest_giver" && (
            <div className="rounded-lg border border-[#FFD700]/20 bg-[#FFD700]/5 px-3 py-2 text-xs text-[#FFD700]">
              Press <kbd className="rounded border border-white/20 px-1">Q</kbd> to open Quest Journal
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
