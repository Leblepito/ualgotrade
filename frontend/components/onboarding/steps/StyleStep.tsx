"use client";

import { TrendingUp, Zap, GraduationCap, Check } from "lucide-react";
import type { StyleOption } from "../onboarding-types";

interface StyleStepProps {
  style: StyleOption;
  onSelect: (s: StyleOption) => void;
}

const STYLE_CARDS: {
  id: StyleOption;
  title: string;
  icon: React.ReactNode;
  color: string;
  description: string;
  bestFor: string;
}[] = [
  {
    id: "passive",
    title: "Passive Income",
    icon: <TrendingUp className="h-7 w-7" />,
    color: "#00ff88",
    description: "Set it and forget it. DCA bots trade for you 24/7.",
    bestFor: "Long-term holders",
  },
  {
    id: "active",
    title: "Active Trading",
    icon: <Zap className="h-7 w-7" />,
    color: "#00f0ff",
    description: "Get real-time AI signals and execute manually.",
    bestFor: "Day/swing traders",
  },
  {
    id: "learning",
    title: "Learning First",
    icon: <GraduationCap className="h-7 w-7" />,
    color: "#ffaa00",
    description: "Master trading through games and academy before risking capital.",
    bestFor: "Beginners",
  },
];

export function StyleStep({ style, onSelect }: StyleStepProps) {
  return (
    <div>
      <h2 className="mb-2 text-center text-2xl font-bold text-white md:text-3xl">
        Choose Your Style
      </h2>
      <p className="mb-8 text-center text-sm text-slate-400">
        How do you want to start your trading journey?
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {STYLE_CARDS.map((card) => {
          const selected = style === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onSelect(card.id)}
              className={`
                group relative rounded-xl border p-6 text-left transition-all duration-300
                ${
                  selected
                    ? "border-current bg-white/[0.06]"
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
                className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${card.color}15`, color: card.color }}
              >
                {card.icon}
              </div>

              <h3 className="mb-2 text-lg font-semibold text-white">{card.title}</h3>
              <p className="mb-3 text-sm leading-relaxed text-slate-400">{card.description}</p>
              <p className="text-xs text-slate-500">
                <span className="font-medium text-slate-400">Best for:</span> {card.bestFor}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
