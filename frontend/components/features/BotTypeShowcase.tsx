"use client";

import { useState } from "react";
import { Bot, Grid3X3, Radio, BrainCircuit } from "lucide-react";
import { ScrollReveal } from "@/components/shared/ScrollReveal";

interface BotType {
  id: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  title: string;
  description: string;
  bestFor: string;
  details: string[];
  color: string;
  sparkline: number[];
}

const BOTS: BotType[] = [
  {
    id: "dca",
    icon: Bot,
    title: "DCA Bot",
    description: "Dollar-cost average into positions automatically. Buys at regular intervals regardless of price, reducing average entry cost.",
    bestFor: "Long-Term Holders",
    details: ["Auto-buy at intervals (1h, 4h, daily)", "Safety orders on dips", "Take profit at target %", "Avg. monthly return: 4.2%"],
    color: "#00f0ff",
    sparkline: [10, 12, 11, 14, 13, 16, 15, 18, 17, 20, 19, 22, 21, 24, 23, 26],
  },
  {
    id: "grid",
    icon: Grid3X3,
    title: "Grid Bot",
    description: "Places buy and sell orders at preset price intervals. Profits from sideways/ranging markets by capturing volatility.",
    bestFor: "Range Traders",
    details: ["Auto grid placement (10-100 levels)", "Upper/lower bound configuration", "Geometric or arithmetic spacing", "Avg. monthly return: 3.8%"],
    color: "#00ff88",
    sparkline: [15, 18, 14, 19, 13, 20, 15, 18, 16, 19, 14, 20, 16, 18, 15, 19],
  },
  {
    id: "signal",
    icon: Radio,
    title: "Signal Bot",
    description: "Executes trades based on real-time AI consensus signals. 5 agents vote on every setup for high-confidence entries.",
    bestFor: "Swing Traders",
    details: ["Entry, SL, TP auto-placed", "Multi-agent consensus filter", "Risk:Reward minimum 1:2.5", "Avg. monthly return: 5.6%"],
    color: "#a855f7",
    sparkline: [10, 13, 11, 16, 14, 19, 17, 22, 18, 24, 21, 27, 23, 30, 26, 32],
  },
  {
    id: "strategy",
    icon: BrainCircuit,
    title: "AI Strategy Bot",
    description: "Write a prompt, AI generates a full trading strategy with indicators, entry/exit rules, and risk management. Deploy in one click.",
    bestFor: "Creative Traders",
    details: ["Natural language → strategy code", "Auto-backtest before deploy", "Sandboxed code execution", "Custom indicator support"],
    color: "#FFD700",
    sparkline: [10, 14, 12, 18, 15, 22, 19, 25, 21, 28, 24, 31, 27, 34, 30, 38],
  },
];

function MiniSparkline({ data, color, active }: { data: number[]; color: string; active: boolean }) {
  const w = 120, h = 32;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / range) * (h - 4) - 2}`).join(" ");

  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className={`transition-opacity duration-300 ${active ? "opacity-100" : "opacity-40"}`}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth={active ? 2 : 1.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BotTypeShowcase() {
  const [active, setActive] = useState("dca");
  const activeBot = BOTS.find(b => b.id === active) || BOTS[0];

  return (
    <section className="py-24 px-4">
      <div className="max-w-6xl mx-auto">
        <ScrollReveal>
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-4 uppercase tracking-[0.2em]">
              Trading Bots
            </div>
            <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight">
              4 Bot Types for Every <span className="text-[#00f0ff]">Strategy</span>
            </h2>
          </div>
        </ScrollReveal>

        {/* Tabs */}
        <div className="flex flex-wrap justify-center gap-2 mb-8">
          {BOTS.map(bot => {
            const Icon = bot.icon;
            const isActive = active === bot.id;
            return (
              <button
                key={bot.id}
                onClick={() => setActive(bot.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? "border-2 shadow-lg"
                    : "border border-white/[0.06] bg-white/[0.02] text-slate-400 hover:text-white hover:border-white/[0.12]"
                }`}
                style={isActive ? { borderColor: `${bot.color}40`, backgroundColor: `${bot.color}10`, color: bot.color, boxShadow: `0 4px 20px ${bot.color}15` } : undefined}
              >
                <Icon className="w-4 h-4" style={isActive ? { color: bot.color } : undefined} />
                {bot.title}
              </button>
            );
          })}
        </div>

        {/* Active bot detail */}
        <ScrollReveal key={activeBot.id}>
          <div className="rounded-2xl border bg-white/[0.03] p-6 sm:p-8 transition-all duration-300" style={{ borderColor: `${activeBot.color}20` }}>
            <div className="grid sm:grid-cols-2 gap-8 items-start">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${activeBot.color}15`, border: `1px solid ${activeBot.color}25` }}>
                    <activeBot.icon className="w-6 h-6" style={{ color: activeBot.color }} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">{activeBot.title}</h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: `${activeBot.color}15`, color: activeBot.color }}>
                      Best for: {activeBot.bestFor}
                    </span>
                  </div>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed mb-5">{activeBot.description}</p>
                <ul className="space-y-2">
                  {activeBot.details.map((d, i) => (
                    <li key={i} className="flex items-start gap-2 text-[13px] text-slate-400">
                      <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ backgroundColor: activeBot.color }} />
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col items-center justify-center gap-4">
                <MiniSparkline data={activeBot.sparkline} color={activeBot.color} active />
                <p className="text-[10px] text-slate-400">Simulated equity curve (not financial advice)</p>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
