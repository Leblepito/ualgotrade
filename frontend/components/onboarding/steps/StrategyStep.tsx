"use client";

import { Check, Shield, BarChart3, Activity } from "lucide-react";
import type { StrategyOption } from "../onboarding-types";
import { RiskMeter } from "../onboarding-types";

interface StrategyStepProps {
  strategy: StrategyOption;
  onSelect: (s: StrategyOption) => void;
}

const STRATEGY_CARDS: {
  id: StrategyOption;
  title: string;
  color: string;
  riskLevel: number;
  monthlyReturn: string;
  maxDrawdown: string;
  bestBot: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "conservative",
    title: "Conservative",
    color: "#00ff88",
    riskLevel: 1,
    monthlyReturn: "5-15%",
    maxDrawdown: "~8%",
    bestBot: "DCA Bot",
    description: "Steady growth with minimal risk. Dollar-cost averaging into blue chips.",
    icon: <Shield className="h-6 w-6" />,
  },
  {
    id: "balanced",
    title: "Balanced",
    color: "#00f0ff",
    riskLevel: 3,
    monthlyReturn: "15-40%",
    maxDrawdown: "~15%",
    bestBot: "Signal Bot",
    description: "AI-driven entries with moderate risk. Best risk-reward balance.",
    icon: <BarChart3 className="h-6 w-6" />,
  },
  {
    id: "aggressive",
    title: "Aggressive",
    color: "#ff3366",
    riskLevel: 5,
    monthlyReturn: "40%+",
    maxDrawdown: "~25%",
    bestBot: "Grid + Signal combo",
    description: "Maximum returns with higher volatility. For experienced traders.",
    icon: <Activity className="h-6 w-6" />,
  },
];

export { STRATEGY_CARDS };

export function StrategyStep({ strategy, onSelect }: StrategyStepProps) {
  return (
    <div>
      <h2 className="mb-2 text-center text-2xl font-bold text-white md:text-3xl">
        Pick a Strategy
      </h2>
      <p className="mb-8 text-center text-sm text-slate-400">
        Choose a risk profile that matches your goals.
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {STRATEGY_CARDS.map((card) => {
          const selected = strategy === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onSelect(card.id)}
              className={`
                group relative rounded-xl border p-6 text-left transition-all duration-300
                ${
                  selected
                    ? "bg-white/[0.06]"
                    : "border-white/[0.06] bg-white/[0.03] hover:border-white/[0.12] hover:bg-white/[0.05]"
                }
              `}
              style={{
                borderColor: selected ? card.color : undefined,
                boxShadow: selected
                  ? `0 0 24px ${card.color}20, 0 0 48px ${card.color}10`
                  : undefined,
              }}
            >
              {selected && (
                <div
                  className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full"
                  style={{ backgroundColor: card.color }}
                >
                  <Check className="h-3.5 w-3.5 text-black" />
                </div>
              )}

              <div
                className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${card.color}15`, color: card.color }}
              >
                {card.icon}
              </div>

              <h3 className="mb-3 text-lg font-semibold text-white">{card.title}</h3>

              <div className="mb-4">
                <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Risk Level
                </span>
                <RiskMeter level={card.riskLevel} color={card.color} />
              </div>

              <div className="mb-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Monthly return</span>
                  <span className="font-medium text-white">{card.monthlyReturn}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Max drawdown</span>
                  <span className="font-medium text-white">{card.maxDrawdown}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Best bot</span>
                  <span className="font-medium" style={{ color: card.color }}>
                    {card.bestBot}
                  </span>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-400">{card.description}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
