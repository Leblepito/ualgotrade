"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/layout/Navbar";
const Footer = dynamic(() => import("@/components/Footer").then(m => m.Footer), { ssr: true });
import { ScrollReveal } from "@/components/shared/ScrollReveal";
import { BotTypeShowcase } from "@/components/features/BotTypeShowcase";
import { IndicatorGrid } from "@/components/features/IndicatorGrid";
import { SecurityFeatures } from "@/components/features/SecurityFeatures";
import { IntegrationLogos } from "@/components/features/IntegrationLogos";
import { ArrowRight, Bot, BarChart3, Shield, Plug } from "lucide-react";

export function PageClient() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#050510" }}>
      <Navbar />

      {/* Hero */}
      <section className="relative pt-32 pb-20 px-4 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full opacity-[0.04]" style={{ background: "radial-gradient(circle, #00f0ff, transparent 55%)" }} />
        </div>

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <ScrollReveal>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-6 uppercase tracking-[0.2em]">
              Platform Features
            </div>
          </ScrollReveal>

          <ScrollReveal delay={80}>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-bold text-white/90 leading-[1.1] tracking-tight mb-6">
              Everything You Need to<br />
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-[#00f0ff] to-[#0080ff]">Trade Smarter</span>
            </h1>
          </ScrollReveal>

          <ScrollReveal delay={160}>
            <p className="text-base text-slate-400 max-w-2xl mx-auto mb-10">
              50+ indicators, 4 bot types, 7 exchanges, bank-grade security — all powered by multi-agent AI consensus.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={240}>
            <div className="flex flex-wrap items-center justify-center gap-6 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5"><Bot className="w-3.5 h-3.5 text-[#00f0ff]/50" /> 4 Bot Types</span>
              <span className="w-px h-4 bg-white/[0.08]" />
              <span className="flex items-center gap-1.5"><BarChart3 className="w-3.5 h-3.5 text-[#00ff88]/50" /> 50+ Indicators</span>
              <span className="w-px h-4 bg-white/[0.08]" />
              <span className="flex items-center gap-1.5"><Plug className="w-3.5 h-3.5 text-[#ffaa00]/50" /> 7 Exchanges</span>
              <span className="w-px h-4 bg-white/[0.08]" />
              <span className="flex items-center gap-1.5"><Shield className="w-3.5 h-3.5 text-[#a855f7]/50" /> AES-256 Encrypted</span>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Bot Types */}
      <BotTypeShowcase />

      {/* Indicator Grid */}
      <IndicatorGrid />

      {/* Security */}
      <SecurityFeatures />

      {/* Integrations */}
      <IntegrationLogos />

      {/* CTA */}
      <section className="py-20 px-4">
        <ScrollReveal>
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight mb-4">
              Start Your 7-Day Free Trial
            </h2>
            <p className="text-slate-400 text-sm mb-8">
              Full access to all features. No credit card required. Cancel anytime.
            </p>
            <Link href="/auth">
              <button className="group px-10 py-4 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-[#00f0ff]/90 hover:to-[#0080ff]/90 text-white font-bold rounded-xl transition-all text-sm hover:scale-[1.02] shadow-xl shadow-[#00f0ff]/15 flex items-center gap-2.5 mx-auto">
                Start Free Trial
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>
            </Link>
            <p className="text-[10px] text-slate-400 mt-3">No credit card required</p>
          </div>
        </ScrollReveal>
      </section>

      <Footer />
    </div>
  );
}
