"use client";

import { useState, useEffect } from "react";
import type { RoosterEgg } from "@/lib/rooster-world/types";
import { getAllCharacters, getEggs, breedRoosters, hatchEgg } from "@/lib/rooster-world/api";

interface BreedingPanelProps {
  onClose: () => void;
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return "Ready!";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1_000);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function EggCard({ egg, onHatch }: { egg: RoosterEgg; onHatch: () => void }) {
  const [ms, setMs] = useState(() => Math.max(0, new Date(egg.hatchAt).getTime() - Date.now()));

  useEffect(() => {
    if (ms <= 0) return;
    const t = setInterval(() => setMs(Math.max(0, new Date(egg.hatchAt).getTime() - Date.now())), 1000);
    return () => clearInterval(t);
  }, [egg.hatchAt, ms]);

  const rarityColors: Record<string, string> = { common: "#94a3b8", uncommon: "#00ff88", rare: "#00f0ff", epic: "#a855f7", legendary: "#FFD700" };
  const color = rarityColors[egg.rarity] ?? "#94a3b8";
  const pct = Math.min(100, Math.round(((24 * 3600 * 1000 - ms) / (24 * 3600 * 1000)) * 100));

  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🥚</span>
          <div>
            <p className="text-sm font-semibold capitalize text-white">{egg.rarity} Egg</p>
            <p className="text-[11px] text-slate-500">{egg.parent1.slice(0, 6)} x {egg.parent2.slice(0, 6)}</p>
          </div>
        </div>
        {ms <= 0 ? (
          <button onClick={onHatch} className="rounded-lg bg-gradient-to-r from-[#00f0ff] to-[#0080ff] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 transition-opacity">Hatch!</button>
        ) : (
          <span className="text-xs font-mono" style={{ color }}>{formatCountdown(ms)}</span>
        )}
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

export function BreedingPanel({ onClose }: BreedingPanelProps) {
  const [roosters, setRoosters] = useState<Array<{ id: string; name: string; level: number; isAlive: boolean; stats: Record<string, number>; generation: number }>>([]);
  const [eggs, setEggs] = useState<RoosterEgg[]>([]);
  const [parent1, setParent1] = useState("");
  const [parent2, setParent2] = useState("");
  const [loading, setLoading] = useState(true);
  const [breeding, setBreeding] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    Promise.all([getAllCharacters(), getEggs()])
      .then(([chars, eggsData]) => {
        const eligible = (chars as Array<{ id: string; name: string; level: number; isAlive: boolean; stats: Record<string, number>; generation: number }>).filter((r) => r.level >= 5 && r.isAlive);
        setRoosters(eligible);
        setEggs(eggsData as RoosterEgg[]);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleBreed() {
    if (!parent1 || !parent2 || parent1 === parent2) return;
    setBreeding(true);
    try {
      const result = await breedRoosters(parent1, parent2);
      setMessage({ text: `A ${result.rarity} egg is incubating!`, ok: true });
      const updated = await getEggs();
      setEggs(updated as RoosterEgg[]);
    } catch {
      setMessage({ text: "Breeding failed", ok: false });
    } finally {
      setBreeding(false);
      setTimeout(() => setMessage(null), 3000);
    }
  }

  async function handleHatch(eggId: string) {
    try {
      await hatchEgg(eggId);
      setMessage({ text: "A new rooster hatched!", ok: true });
      const updated = await getEggs();
      setEggs(updated as RoosterEgg[]);
    } catch {
      setMessage({ text: "Hatch failed", ok: false });
    }
    setTimeout(() => setMessage(null), 3000);
  }

  return (
    <div className="pointer-events-auto absolute right-4 top-20 w-80 max-h-[80vh] overflow-y-auto rounded-xl border border-white/10 bg-black/80 backdrop-blur-sm">
      <div className="sticky top-0 flex items-center justify-between border-b border-white/10 bg-black/90 px-4 py-3">
        <h3 className="text-sm font-bold text-[#00ff88]">Breeding</h3>
        <button onClick={onClose} className="text-slate-500 hover:text-white">X</button>
      </div>
      <div className="p-4 space-y-4">
        {message && (
          <div className={`rounded-lg px-3 py-2 text-xs border ${message.ok ? "border-[#00ff88]/30 bg-[#00ff88]/10 text-[#00ff88]" : "border-[#ff3366]/30 bg-[#ff3366]/10 text-[#ff3366]"}`}>{message.text}</div>
        )}
        {loading ? (
          <p className="py-4 text-center text-sm text-slate-500">Loading...</p>
        ) : roosters.length < 2 ? (
          <p className="text-sm text-slate-400 text-center py-4">Need 2+ roosters at level 5+ to breed.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="mb-1 text-[10px] text-slate-500">Parent 1</p>
                <select value={parent1} onChange={(e) => setParent1(e.target.value)} className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-2 py-1.5 text-xs text-white">
                  <option value="">Select...</option>
                  {roosters.filter((r) => r.id !== parent2).map((r) => (
                    <option key={r.id} value={r.id}>{r.name} (Lv.{r.level})</option>
                  ))}
                </select>
              </div>
              <div>
                <p className="mb-1 text-[10px] text-slate-500">Parent 2</p>
                <select value={parent2} onChange={(e) => setParent2(e.target.value)} className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-2 py-1.5 text-xs text-white">
                  <option value="">Select...</option>
                  {roosters.filter((r) => r.id !== parent1).map((r) => (
                    <option key={r.id} value={r.id}>{r.name} (Lv.{r.level})</option>
                  ))}
                </select>
              </div>
            </div>
            <button onClick={handleBreed} disabled={!parent1 || !parent2 || parent1 === parent2 || breeding} className="w-full rounded-xl bg-gradient-to-r from-[#00ff88] to-[#00c070] py-2.5 text-sm font-bold text-black disabled:opacity-40 hover:opacity-90 transition-opacity">
              {breeding ? "Breeding..." : "Breed (50 u2coin)"}
            </button>
          </>
        )}
        {eggs.filter((e) => !e.hatched).length > 0 && (
          <div className="space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Active Eggs</p>
            {eggs.filter((e) => !e.hatched).map((egg) => (
              <EggCard key={egg.id} egg={egg} onHatch={() => handleHatch(egg.id)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
