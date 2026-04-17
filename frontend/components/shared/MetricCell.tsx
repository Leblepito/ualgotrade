"use client";

interface MetricCellProps {
  label: string;
  value: string;
  subValue?: string;
  sentiment?: "good" | "bad" | "neutral";
  accent?: string;
}

export function MetricCell({
  label,
  value,
  subValue,
  sentiment,
  accent,
}: MetricCellProps) {
  const valueColor = accent
    ? undefined
    : sentiment === "good"
      ? "text-[#00ff88]"
      : sentiment === "bad"
        ? "text-[#ff3366]"
        : "text-white";

  return (
    <div
      className="flex-1 min-w-[100px] px-4 py-2.5 border-r border-white/[0.04] last:border-r-0"
      style={accent ? { borderLeft: `2px solid ${accent}20` } : undefined}
    >
      <p className="text-[9px] text-slate-400 uppercase tracking-widest font-display mb-0.5">
        {label}
      </p>
      <p
        className={`text-base font-bold ${valueColor ?? ""}`}
        style={accent ? { color: accent } : undefined}
      >
        {value}
      </p>
      {subValue && (
        <p className="text-[10px] text-slate-500 mt-0.5">{subValue}</p>
      )}
    </div>
  );
}
