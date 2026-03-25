"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/layout/Navbar";
const Footer = dynamic(() => import("@/components/Footer").then(m => m.Footer), { ssr: true });
import { useI18n } from "@/lib/i18n/context";
import { HeroSection } from "@/components/landing/HeroSection";
import { LiveStatsBanner } from "@/components/landing/LiveStatsBanner";
import { FeatureCards } from "@/components/landing/FeatureCards";
import { DashboardPreview } from "@/components/landing/DashboardPreview";
import { PricingTable } from "@/components/landing/PricingTable";
import { Testimonials } from "@/components/landing/Testimonials";
import { RiskDisclaimer } from "@/components/landing/RiskDisclaimer";
import { FAQ } from "@/components/landing/FAQ";
import { NewsletterCapture } from "@/components/landing/NewsletterCapture";
import { TrustStrip } from "@/components/landing/TrustStrip";
import { ScrollReveal } from "@/components/shared/ScrollReveal";
import {
  Radio, BrainCircuit, Target, TrendingUp, Layers, Shield,
  Zap, Globe, Clock, ArrowRight, Bot, GraduationCap, Activity,
} from "lucide-react";

export default function Home() {
  const { t } = useI18n();
  const heroRef = useRef<HTMLDivElement>(null);
  const [pastHero, setPastHero] = useState(false);

  const handleHeroObserver = useCallback((entries: IntersectionObserverEntry[]) => {
    setPastHero(!entries[0].isIntersecting);
  }, []);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(handleHeroObserver, { threshold: 0 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [handleHeroObserver]);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--u2-hero-gradient-start, #050510)" }}>
      <Navbar />

      {/* Hero */}
      <div ref={heroRef}>
        <HeroSection />
      </div>

      {/* Live Stats */}
      <LiveStatsBanner />

      {/* Pipeline — How it works */}
      <section className="relative py-28 px-4 overflow-hidden" style={{ background: "rgba(255,255,255,0.005)" }}>
        <div className="absolute inset-0 trading-grid-bg pointer-events-none" aria-hidden="true" />
        <div className="max-w-6xl mx-auto relative z-10">
          <ScrollReveal>
            <div className="text-center mb-16">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-4 uppercase tracking-[0.2em]">
                How it works
              </div>
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight">
                From Raw Data to Entry Level in Seconds
              </h2>
              <p className="mt-4 text-white/30 max-w-2xl mx-auto text-sm leading-relaxed">
                Professional-grade tools powered by multi-agent AI. Every feature designed for signal accuracy, not feature count.
              </p>
            </div>
          </ScrollReveal>

          <div className="relative">
            <div className="hidden sm:block absolute top-8 left-[17%] right-[17%] h-px" aria-hidden="true">
              <div className="w-full h-full bg-gradient-to-r from-[#00f0ff]/20 via-blue-500/20 to-violet-500/20" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-10 sm:gap-6">
              {[
                { icon: Radio, num: "01", title: t("land_how_1"), desc: t("land_how_1_desc"), color: "from-[#00f0ff] to-blue-500", iconColor: "text-[#00f0ff]/70" },
                { icon: BrainCircuit, num: "02", title: t("land_how_2"), desc: t("land_how_2_desc"), color: "from-blue-500 to-violet-500", iconColor: "text-blue-400/70" },
                { icon: Target, num: "03", title: t("land_how_3"), desc: t("land_how_3_desc"), color: "from-violet-500 to-pink-500", iconColor: "text-violet-400/70" },
              ].map((step, i) => (
                <ScrollReveal key={step.num} delay={i * 120}>
                  <div className="text-center">
                    <div className="relative inline-block mb-5">
                      <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${step.color} p-[1px]`}>
                        <div className="w-full h-full rounded-2xl bg-[#0a0a1a] flex items-center justify-center">
                          <step.icon className={`w-6 h-6 ${step.iconColor}`} strokeWidth={1.5} />
                        </div>
                      </div>
                      <span className="absolute -bottom-2 -right-2 w-6 h-6 rounded-lg bg-white/[0.06] border border-white/[0.08] flex items-center justify-center text-[9px] font-mono font-bold text-white/30">
                        {step.num}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white/85 mb-2 font-display">{step.title}</h3>
                    <p className="text-[13px] text-white/30 leading-relaxed max-w-xs mx-auto">{step.desc}</p>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Dashboard Preview */}
      <DashboardPreview />

      {/* AI Engine — Terminal */}
      <section className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <ScrollReveal>
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-5 uppercase tracking-[0.2em]">
                  AI Engine
                </div>
                <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight mb-5">
                  5 AI Agents.<br />
                  <span className="bg-clip-text text-transparent bg-gradient-to-r from-[#00f0ff] to-blue-400">One Consensus Signal.</span>
                </h2>
                <p className="text-white/35 text-[15px] leading-relaxed mb-8 max-w-md">
                  Each agent specializes in a different market analysis method. When they agree, you get high-conviction signals with exact levels.
                </p>
                <div className="space-y-4">
                  {[
                    { icon: TrendingUp, label: "Elliott Wave auto-counting", color: "text-emerald-400/60" },
                    { icon: Layers, label: "SMC: Order Blocks, FVG, MSB", color: "text-blue-400/60" },
                    { icon: Shield, label: "Risk:Reward filtering (3:1 minimum)", color: "text-amber-400/60" },
                    { icon: Zap, label: "Sub-second signal delivery", color: "text-violet-400/60" },
                  ].map((feature) => (
                    <div key={feature.label} className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center shrink-0">
                        <feature.icon className={`w-4 h-4 ${feature.color}`} strokeWidth={1.5} />
                      </div>
                      <span className="text-white/50 text-sm">{feature.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={150}>
              <div className="relative">
                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] backdrop-blur-sm p-1 shadow-2xl shadow-black/40">
                  <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/[0.06]">
                    <div className="flex gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-[#ff3366]/50" />
                      <div className="w-2.5 h-2.5 rounded-full bg-[#ffaa00]/50" />
                      <div className="w-2.5 h-2.5 rounded-full bg-[#00ff88]/50" />
                    </div>
                    <span className="text-[10px] text-white/15 font-mono ml-2">u2algo-signal-engine v3.2</span>
                    <span className="ml-auto flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#00ff88] animate-pulse" />
                      <span className="text-[9px] text-[#00ff88]/60 font-mono">LIVE</span>
                    </span>
                  </div>
                  <div className="p-5 font-mono text-[12px] leading-[1.8] space-y-0.5">
                    <div className="text-white/15"><span className="text-[#00f0ff]/50">$</span> scanning BTCUSDT 4h...</div>
                    <div className="text-white/30"><span className="text-emerald-400/70">[AlphaScout]</span> Order Block detected @ <span className="text-white/50">$67,420</span></div>
                    <div className="text-white/30"><span className="text-blue-400/70">[ElliottAI]</span> Wave 3 extension — target <span className="text-white/50">$71,200</span></div>
                    <div className="text-white/30"><span className="text-violet-400/70">[SMCEngine]</span> FVG fill confirmed, bullish bias</div>
                    <div className="text-white/30"><span className="text-amber-400/70">[RiskSentinel]</span> R:R <span>3.2</span> — approved</div>
                    <div className="text-white/25"><span className="text-pink-400/60">[MomentumAI]</span> RSI divergence + MACD crossover</div>
                    <div className="mt-4 pt-4 border-t border-white/[0.06]">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[11px] font-bold">CONSENSUS: BUY</span>
                        <span className="text-white/20 text-[11px]">5/5 agents agree</span>
                      </div>
                    </div>
                    <div className="text-white/25 mt-2">Entry: <span className="text-white/50">$67,420</span> | SL: <span className="text-[#ff3366]/60">$65,800</span> | TP: <span className="text-[#00ff88]/60">$71,200</span></div>
                    <div className="text-white/15 mt-1">Confluence: <span className="text-[#00f0ff]/50">87%</span> | Updated 2s ago</div>
                  </div>
                </div>
                <div className="absolute -inset-10 -z-10 rounded-3xl opacity-[0.04]" style={{ background: "radial-gradient(circle, #00f0ff, transparent 55%)" }} />
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Feature Cards */}
      <FeatureCards />

      {/* Testimonials */}
      <Testimonials />

      {/* Trust Metrics */}
      <section className="py-20 px-4">
        <div className="max-w-5xl mx-auto">
          <ScrollReveal>
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-8 sm:p-10">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-8">
                {[
                  { icon: Shield, label: "Bank-grade encryption", desc: "AES-256 for API keys", color: "text-[#00f0ff]/60" },
                  { icon: Zap, label: "Real-time signals", desc: "Sub-second WebSocket feeds", color: "text-amber-400/60" },
                  { icon: Globe, label: "6 languages", desc: "EN, TR, TH, AR, RU, ZH", color: "text-emerald-400/60" },
                  { icon: Clock, label: "24/7 scanning", desc: "No downtime, no gaps", color: "text-violet-400/60" },
                ].map((item, i) => (
                  <ScrollReveal key={i} delay={i * 80}>
                    <div className="text-center">
                      <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center mx-auto mb-3">
                        <item.icon className={`w-5 h-5 ${item.color}`} strokeWidth={1.5} />
                      </div>
                      <div className="text-xs font-display font-bold text-white/70 mb-1">{item.label}</div>
                      <div className="text-[10px] text-white/25">{item.desc}</div>
                    </div>
                  </ScrollReveal>
                ))}
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Risk Disclaimer */}
      <RiskDisclaimer />

      {/* Pricing */}
      <PricingTable />

      {/* FAQ */}
      <FAQ />

      {/* Newsletter */}
      <NewsletterCapture />

      {/* Final CTA */}
      <section className="relative py-28 px-4 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full opacity-[0.04]" style={{ background: "radial-gradient(circle, #00f0ff, transparent 55%)" }} />
        </div>
        <ScrollReveal>
          <div className="relative z-10 max-w-2xl mx-auto text-center">
            <h2 className="text-3xl sm:text-5xl font-display font-bold text-white/90 tracking-tight mb-6">{t("land_cta_title")}</h2>
            <p className="text-white/30 mb-10 text-base max-w-lg mx-auto leading-relaxed">{t("land_cta_sub")}</p>
            <Link href="/auth">
              <button className="group px-10 py-4 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-[#00f0ff]/90 hover:to-[#0080ff]/90 text-white font-bold rounded-xl transition-all text-sm font-display hover:scale-[1.02] shadow-xl shadow-[#00f0ff]/15 flex items-center gap-2.5 mx-auto hover:shadow-2xl hover:shadow-[#00f0ff]/20">
                {t("land_cta_start")}
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>
            </Link>
          </div>
        </ScrollReveal>
      </section>

      {/* Trust Strip */}
      <TrustStrip />

      <Footer />

      {/* Mobile sticky CTA */}
      {pastHero && (
        <div
          className="fixed bottom-0 left-0 right-0 sm:hidden z-40 backdrop-blur-2xl border-t border-white/[0.06] px-4 py-3"
          style={{ backgroundColor: "rgba(5, 5, 16, 0.92)", paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <Link href="/auth" className="block">
            <button className="w-full px-6 py-3.5 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white font-bold rounded-xl text-sm font-display flex items-center justify-center gap-2 shadow-lg shadow-[#00f0ff]/15">
              {t("land_cta_start")} <ArrowRight className="w-4 h-4" />
            </button>
          </Link>
        </div>
      )}
    </div>
  );
}
