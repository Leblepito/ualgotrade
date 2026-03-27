"use client";

type FilterValue = "all" | "betting" | "pattern" | "training";

type Props = {
  value: FilterValue;
  onChange: (value: FilterValue) => void;
};

const FILTERS: Array<{ value: FilterValue; label: string }> = [
  { value: "all", label: "All Games" },
  { value: "betting", label: "Betting" },
  { value: "pattern", label: "Patterns" },
  { value: "training", label: "Training" },
];

export default function GameFilters({ value, onChange }: Props) {
  return (
    <div className="flex gap-1 p-1 rounded-xl bg-white/[0.02] border border-white/5 w-fit">
      {FILTERS.map((f) => (
        <button
          key={f.value}
          type="button"
          onClick={() => onChange(f.value)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            value === f.value
              ? "bg-cyan-500/20 text-cyan-300"
              : "text-slate-400 hover:text-white"
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}

export type { FilterValue };
