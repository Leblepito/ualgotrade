"use client";

interface MathFormulaProps {
  formula: string;
  label?: string;
}

export default function MathFormula({ formula, label }: MathFormulaProps) {
  return (
    <div className="my-3">
      {label && (
        <div className="text-xs text-slate-400 mb-1 font-medium">{label}</div>
      )}
      <div className="inline-block rounded-xl bg-white/[0.03] border border-white/[0.06] px-4 py-3">
        <code className="text-[#00f0ff] font-mono text-sm tracking-wide whitespace-pre-wrap">
          {formula}
        </code>
      </div>
    </div>
  );
}
