"use client";

import { TrendingUp, Zap, GraduationCap, Rocket, FileText } from "lucide-react";
import type { StyleOption, StrategyOption } from "../onboarding-types";
import { EXCHANGES, RiskMeter } from "../onboarding-types";
import { STRATEGY_CARDS } from "./StrategyStep";

interface LaunchStepProps {
  style: StyleOption;
  exchange: string | null;
  strategy: StrategyOption;
  onComplete: (mode: "live" | "paper") => void;
}

const STYLE_META: Record<string, { icon: React.ReactNode; label: string; color: string }> = {
  passive: { icon: <TrendingUp className="h-5 w-5" />, label: "Passive Income", color: "#00ff88" },
  active: { icon: <Zap className="h-5 w-5" />, label: "Active Trading", color: "#00f0ff" },
  learning: { icon: <GraduationCap className="h-5 w-5" />, label: "Learning First", color: "#ffaa00" },
};

export function LaunchStep({ style, exchange, strategy, onComplete }: LaunchStepProps) {
  const styleMeta = style ? STYLE_META[style] : null;
  const strategyCard = STRATEGY_CARDS.find((c) => c.id === strategy);
  const strategyMeta = strategyCard
    ? { label: strategyCard.title, risk: strategyCard.riskLevel, color: strategyCard.color }
    : null;
  const isDemo = exchange === "demo";

  const exchangeLabel = (() => {
    if (!exchange) return "None";
    if (exchange === "demo") return "Demo Mode";
    return EXCHANGES.find((e) => e.id === exchange)?.label ?? exchange;
  })();

  return (
    <div>
      <h2 className="mb-2 text-center text-2xl font-bold text-white md:text-3xl">
        Ready to Launch
      </h2>
      <p className="mb-8 text-center text-sm text-slate-400">
        Review your setup and start trading.
      </p>

      <div className="mx-auto mb-8 max-w-md rounded-xl border border-white/[0.06] bg-white/[0.03] p-6">
        <div className="mb-4 flex items-center justify-between">
          <span className="text-sm text-slate-400">Trading Style</span>
          <div className="flex items-center gap-2">
            {styleMeta && <span style={{ color: styleMeta.color }}>{styleMeta.icon}</span>}
            <span className="font-medium text-white">{styleMeta?.label ?? "—"}</span>
          </div>
        </div>

        <div className="mb-4 flex items-center justify-between">
          <span className="text-sm text-slate-400">Exchange</span>
          <span className={`font-medium ${isDemo ? "text-[#ffaa00]" : "text-white"}`}>
            {exchangeLabel}
          </span>
        </div>

        <div className="mb-4 flex items-center justify-between">
          <span className="text-sm text-slate-400">Strategy</span>
          <div className="flex items-center gap-3">
            <span className="font-medium" style={{ color: strategyMeta?.color }}>
              {strategyMeta?.label ?? "—"}
            </span>
            {strategyMeta && <RiskMeter level={strategyMeta.risk} color={strategyMeta.color} />}
          </div>
        </div>

        <div className="my-5 h-px bg-white/[0.06]" />

        <div className="space-y-3">
          <button
            type="button"
            disabled={isDemo}
            onClick={() => onComplete("live")}
            className={`
              flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold transition-all
              ${
                isDemo
                  ? "cursor-not-allowed bg-white/[0.05] text-slate-500"
                  : "bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white shadow-lg shadow-[#00f0ff]/20 hover:shadow-[#00f0ff]/30"
              }
            `}
          >
            <Rocket className="h-4 w-4" />
            Deploy Live Bot
          </button>

          <button
            type="button"
            onClick={() => onComplete("paper")}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] px-6 py-3.5 text-sm font-semibold text-slate-200 transition-all hover:bg-white/[0.1]"
          >
            <FileText className="h-4 w-4" />
            Start Paper Trading
          </button>
        </div>

        <p className="mt-4 text-center text-xs text-slate-500">You can always switch later</p>
      </div>
    </div>
  );
}
