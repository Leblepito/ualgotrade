"use client";

import { useMemo } from "react";
import { getBreedById } from "@/lib/rooster-world/breeds";

interface AppearanceCustomizerProps {
  breedId: string;
  appearance: { bodyColor: string; tailColor: string; legColor: string };
  onChange: (appearance: { bodyColor: string; tailColor: string; legColor: string }) => void;
}

interface ColorPreset {
  label: string;
  value: string;
}

const BREED_PRESETS: Record<string, { body: ColorPreset[]; tail: ColorPreset[]; leg: ColorPreset[] }> = {
  shamo: {
    body: [
      { label: "Russet", value: "#8B4513" },
      { label: "Dark Red", value: "#8B0000" },
      { label: "Brown", value: "#654321" },
      { label: "Black", value: "#1a1a1a" },
      { label: "Copper", value: "#B87333" },
    ],
    tail: [
      { label: "Midnight", value: "#1a0a00" },
      { label: "Black", value: "#0a0a0a" },
      { label: "Deep Brown", value: "#3E2723" },
      { label: "Charcoal", value: "#2c2c2c" },
      { label: "Bronze", value: "#6B4226" },
    ],
    leg: [
      { label: "Gold", value: "#FFD700" },
      { label: "Yellow", value: "#DAA520" },
      { label: "Amber", value: "#FF8C00" },
      { label: "Olive", value: "#808000" },
      { label: "Slate", value: "#708090" },
    ],
  },
  aseel: {
    body: [
      { label: "Golden", value: "#8B6914" },
      { label: "Mahogany", value: "#6E3B2A" },
      { label: "Rusty", value: "#A0522D" },
      { label: "Clay", value: "#C19A6B" },
      { label: "Chestnut", value: "#954535" },
    ],
    tail: [
      { label: "Umber", value: "#5C3A1E" },
      { label: "Dark Olive", value: "#3E3E1E" },
      { label: "Coal", value: "#1a1a1a" },
      { label: "Earth", value: "#5D4037" },
      { label: "Walnut", value: "#4E3629" },
    ],
    leg: [
      { label: "Gold", value: "#DAA520" },
      { label: "Orange", value: "#FF8C00" },
      { label: "Yellow", value: "#FFD700" },
      { label: "Khaki", value: "#BDB76B" },
      { label: "Olive", value: "#6B8E23" },
    ],
  },
  thai_game: {
    body: [
      { label: "Gold", value: "#FFD700" },
      { label: "Flame", value: "#FF6347" },
      { label: "Crimson", value: "#DC143C" },
      { label: "Amber", value: "#FFBF00" },
      { label: "Bronze", value: "#CD7F32" },
    ],
    tail: [
      { label: "Orange", value: "#FFA500" },
      { label: "Red", value: "#FF4500" },
      { label: "Maroon", value: "#800000" },
      { label: "Copper", value: "#B87333" },
      { label: "Scarlet", value: "#FF2400" },
    ],
    leg: [
      { label: "Gold", value: "#DAA520" },
      { label: "Yellow", value: "#FFD700" },
      { label: "Amber", value: "#FF8C00" },
      { label: "Bone", value: "#E3DAC9" },
      { label: "Sand", value: "#C2B280" },
    ],
  },
  silkie: {
    body: [
      { label: "Snow", value: "#FFFAF0" },
      { label: "Cream", value: "#FFF8DC" },
      { label: "Lavender", value: "#E6E6FA" },
      { label: "Buff", value: "#F5DEB3" },
      { label: "Black Silk", value: "#1a1a2e" },
    ],
    tail: [
      { label: "Ivory", value: "#F5F5DC" },
      { label: "Pearl", value: "#FDEEF4" },
      { label: "Silver", value: "#C0C0C0" },
      { label: "Lilac", value: "#C8A2C8" },
      { label: "Smoke", value: "#3E3E3E" },
    ],
    leg: [
      { label: "Slate", value: "#2F4F4F" },
      { label: "Charcoal", value: "#36454F" },
      { label: "Black", value: "#1a1a1a" },
      { label: "Pewter", value: "#8E8E8E" },
      { label: "Teal", value: "#008080" },
    ],
  },
  ogye: {
    body: [
      { label: "Void Black", value: "#0a0a0a" },
      { label: "Midnight", value: "#1a1a2e" },
      { label: "Obsidian", value: "#0d0d0d" },
      { label: "Shadow", value: "#1c1c1c" },
      { label: "Onyx", value: "#101010" },
    ],
    tail: [
      { label: "Pure Black", value: "#0a0a0a" },
      { label: "Dark Purple", value: "#1a0a2e" },
      { label: "Jet", value: "#0d0d0d" },
      { label: "Pitch", value: "#080808" },
      { label: "Ink", value: "#141414" },
    ],
    leg: [
      { label: "Black", value: "#0a0a0a" },
      { label: "Dark Slate", value: "#1a1a2e" },
      { label: "Charcoal", value: "#2c2c2c" },
      { label: "Graphite", value: "#3c3c3c" },
      { label: "Carbon", value: "#141414" },
    ],
  },
  onagadori: {
    body: [
      { label: "White", value: "#FFFAFA" },
      { label: "Crimson", value: "#DC143C" },
      { label: "Pearl", value: "#F5F5F5" },
      { label: "Gold", value: "#FFD700" },
      { label: "Silver", value: "#C0C0C0" },
    ],
    tail: [
      { label: "Crimson", value: "#DC143C" },
      { label: "White", value: "#FFFAFA" },
      { label: "Ruby", value: "#9B111E" },
      { label: "Gold", value: "#FFD700" },
      { label: "Black", value: "#1a1a1a" },
    ],
    leg: [
      { label: "Cream", value: "#F5F5DC" },
      { label: "Gold", value: "#FFD700" },
      { label: "Yellow", value: "#F0E68C" },
      { label: "Ivory", value: "#FFFFF0" },
      { label: "Sand", value: "#C2B280" },
    ],
  },
};

function ColorSection({
  title,
  presets,
  selectedColor,
  onSelect,
}: {
  title: string;
  presets: ColorPreset[];
  selectedColor: string;
  onSelect: (color: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-400 mb-2">{title}</label>
      <div className="flex items-center gap-2 flex-wrap">
        {presets.map((preset) => {
          const isActive = selectedColor.toLowerCase() === preset.value.toLowerCase();
          return (
            <button
              key={preset.value}
              onClick={() => onSelect(preset.value)}
              title={preset.label}
              className={`w-8 h-8 rounded-full transition-all duration-200 ${
                isActive
                  ? "ring-2 ring-amber-400 ring-offset-2 ring-offset-[#0a0a0f] scale-110"
                  : "hover:scale-105 ring-1 ring-white/10"
              }`}
              style={{ backgroundColor: preset.value }}
            />
          );
        })}
        {/* Custom color picker */}
        <div className="relative">
          <label
            className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all border border-dashed border-white/20 hover:border-white/40 ${
              !presets.some((p) => p.value.toLowerCase() === selectedColor.toLowerCase())
                ? "ring-2 ring-amber-400 ring-offset-2 ring-offset-[#0a0a0f]"
                : ""
            }`}
            style={{
              background: !presets.some((p) => p.value.toLowerCase() === selectedColor.toLowerCase())
                ? selectedColor
                : "transparent",
            }}
            title="Custom color"
          >
            <svg className="w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.098 19.902a3.75 3.75 0 005.304 0l6.401-6.402M6.75 21A3.75 3.75 0 013 17.25V4.125C3 3.504 3.504 3 4.125 3h5.25c.621 0 1.125.504 1.125 1.125v4.072M6.75 21a3.75 3.75 0 003.75-3.75V8.197M6.75 21h13.125c.621 0 1.125-.504 1.125-1.125v-5.25c0-.621-.504-1.125-1.125-1.125h-4.072M10.5 8.197l2.88-2.88c.438-.439 1.15-.439 1.59 0l3.712 3.713c.44.44.44 1.152 0 1.59l-2.879 2.88M6.75 17.25h.008v.008H6.75v-.008z" />
            </svg>
            <input
              type="color"
              value={selectedColor}
              onChange={(e) => onSelect(e.target.value)}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </label>
        </div>
      </div>
    </div>
  );
}

export function AppearanceCustomizer({ breedId, appearance, onChange }: AppearanceCustomizerProps) {
  const breed = useMemo(() => getBreedById(breedId), [breedId]);
  const presets = BREED_PRESETS[breedId] || BREED_PRESETS.shamo;

  function handleReset() {
    if (!breed) return;
    onChange({
      bodyColor: breed.appearance.bodyColor,
      tailColor: breed.appearance.tailColor,
      legColor: breed.appearance.legColor,
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">Customize Appearance</h3>
        <button
          onClick={handleReset}
          className="text-[11px] text-slate-500 hover:text-slate-300 border border-white/10 bg-white/[0.03] hover:bg-white/[0.06] rounded-lg px-2.5 py-1 transition"
        >
          Reset to Default
        </button>
      </div>

      <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 space-y-4">
        <ColorSection
          title="Body Color"
          presets={presets.body}
          selectedColor={appearance.bodyColor}
          onSelect={(color) => onChange({ ...appearance, bodyColor: color })}
        />
        <ColorSection
          title="Tail Color"
          presets={presets.tail}
          selectedColor={appearance.tailColor}
          onSelect={(color) => onChange({ ...appearance, tailColor: color })}
        />
        <ColorSection
          title="Leg Color"
          presets={presets.leg}
          selectedColor={appearance.legColor}
          onSelect={(color) => onChange({ ...appearance, legColor: color })}
        />
      </div>
    </div>
  );
}
