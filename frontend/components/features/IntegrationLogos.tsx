"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ScrollReveal } from "@/components/shared/ScrollReveal";

interface Exchange {
  name: string;
  abbr: string;
  color: string;
  status: "live" | "soon";
}

const EXCHANGES: Exchange[] = [
  { name: "Binance", abbr: "BN", color: "#F0B90B", status: "live" },
  { name: "OKX", abbr: "OK", color: "#FFFFFF", status: "soon" },
  { name: "Bybit", abbr: "BY", color: "#F7A600", status: "soon" },
  { name: "KuCoin", abbr: "KC", color: "#23AF91", status: "soon" },
  { name: "Gate.io", abbr: "GT", color: "#2354E6", status: "soon" },
  { name: "MEXC", abbr: "MX", color: "#2ECC71", status: "soon" },
  { name: "Kraken", abbr: "KR", color: "#5741D9", status: "soon" },
];

export function IntegrationLogos() {
  return (
    <section className="py-24 px-4" style={{ background: "rgba(255,255,255,0.005)" }}>
      <div className="max-w-4xl mx-auto">
        <ScrollReveal>
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-4 uppercase tracking-[0.2em]">
              Integrations
            </div>
            <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight">
              Connect Your <span className="text-[#00f0ff]">Exchange</span>
            </h2>
            <p className="mt-3 text-sm text-slate-400">Connect any supported exchange in under 2 minutes</p>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-4 mb-8">
          {EXCHANGES.map((ex, i) => (
            <ScrollReveal key={ex.name} delay={i * 60}>
              <div className="group relative rounded-xl border border-white/[0.06] bg-white/[0.03] p-4 flex flex-col items-center justify-center gap-2 hover:border-white/[0.16] hover:scale-105 hover:shadow-lg transition-all duration-200 cursor-default aspect-square">
                <div
                  className="w-12 h-12 rounded-full border-2 flex items-center justify-center text-sm font-black transition-all duration-200 group-hover:shadow-lg"
                  style={{
                    borderColor: `${ex.color}30`,
                    color: ex.color,
                    backgroundColor: `${ex.color}08`,
                  }}
                >
                  {ex.abbr}
                </div>
                <span className="text-[11px] font-semibold text-slate-400 group-hover:text-white transition-colors">{ex.name}</span>
                {ex.status === "soon" && (
                  <span className="absolute top-2 right-2 text-[8px] font-bold text-slate-400 bg-white/[0.04] px-1 py-0.5 rounded">Soon</span>
                )}
                {ex.status === "live" && (
                  <span className="absolute top-2 right-2 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00ff88] animate-pulse" />
                    <span className="text-[8px] font-bold text-[#00ff88]">Live</span>
                  </span>
                )}
              </div>
            </ScrollReveal>
          ))}
        </div>

        <ScrollReveal delay={300}>
          <div className="text-center">
            <Link href="/settings" className="inline-flex items-center gap-2 text-xs text-[#00f0ff]/60 hover:text-[#00f0ff] font-semibold transition-colors">
              Connect your exchange now <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
