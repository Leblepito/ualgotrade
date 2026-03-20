"use client";

export interface ParameterDef {
  default: number;
  min: number;
  max: number;
  type: "number" | "slider";
}

interface StrategyParamEditorProps {
  parameters: Record<string, ParameterDef>;
  values: Record<string, number>;
  onChange: (key: string, value: number) => void;
}

export default function StrategyParamEditor({ parameters, values, onChange }: StrategyParamEditorProps) {
  const paramEntries = Object.entries(parameters);

  if (paramEntries.length === 0) {
    return (
      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4">
        <p className="text-slate-500 text-sm text-center">No configurable parameters</p>
      </div>
    );
  }

  return (
    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 space-y-4">
      <h3 className="text-white font-display text-sm font-bold">Parameters</h3>
      <div className="space-y-4">
        {paramEntries.map(([key, def]) => {
          const value = values[key] ?? def.default;
          const label = key
            .replace(/_/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase());

          return (
            <div key={key} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-400">{label}</label>
                <span className="text-xs font-mono text-[#00f0ff]">{value}</span>
              </div>

              {def.type === "slider" ? (
                <div className="flex items-center gap-3">
                  <span className="text-[10px] text-slate-500 w-8 text-right">{def.min}</span>
                  <input
                    type="range"
                    min={def.min}
                    max={def.max}
                    step={def.max - def.min > 100 ? 1 : 0.01}
                    value={value}
                    onChange={(e) => onChange(key, parseFloat(e.target.value))}
                    className="flex-1 h-1.5 rounded-full appearance-none bg-white/[0.06] accent-[#00f0ff] cursor-pointer"
                  />
                  <span className="text-[10px] text-slate-500 w-8">{def.max}</span>
                </div>
              ) : (
                <input
                  type="number"
                  min={def.min}
                  max={def.max}
                  step={def.max - def.min > 100 ? 1 : 0.01}
                  value={value}
                  onChange={(e) => onChange(key, parseFloat(e.target.value) || def.default)}
                  className="w-full bg-white/[0.03] border border-white/[0.06] rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-[#00f0ff]/40 transition-colors"
                />
              )}

              <div className="flex justify-between text-[10px] text-slate-600">
                <span>Min: {def.min}</span>
                <span>Default: {def.default}</span>
                <span>Max: {def.max}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
