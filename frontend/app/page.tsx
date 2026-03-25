"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/layout/Navbar";
const Footer = dynamic(() => import("@/components/Footer").then(m => m.Footer), { ssr: true });
import { useI18n } from "@/lib/i18n/context";
import { Testimonials } from "@/components/landing/Testimonials";
import { RiskDisclaimer } from "@/components/landing/RiskDisclaimer";
import { FAQ } from "@/components/landing/FAQ";
import { NewsletterCapture } from "@/components/landing/NewsletterCapture";
import { TrustStrip } from "@/components/landing/TrustStrip";
import { MeshGradient } from "@/components/shared/MeshGradient";
import { ScrollReveal } from "@/components/shared/ScrollReveal";
import { AnimatedCounter } from "@/components/shared/AnimatedCounter";
import {
  Activity, BarChart3, Bot, BrainCircuit,
  GraduationCap, Lock, Radio, Shield, Zap, ArrowRight,
  Target, Layers, Clock, Globe, Sparkles,
  TrendingUp, Play,
} from "lucide-react";

/* ================================================================
   PRICING CARD
   ================================================================ */

function PricingCard({
  name, price, desc, features, cta, href, highlighted, badge,
}: {
  name: string; price: string; desc: string; features: string[];
  cta: string; href: string; highlighted?: boolean; badge?: string;
}) {
  return (
    <ScrollReveal>
      <div className={`relative h-full rounded-2xl border p-6 sm:p-8 flex flex-col transition-all duration-300 hover:-translate-y-1 ${
        highlighted
          ? "border-[#00f0ff]/20 bg-gradient-to-b from-[#00f0ff]/[0.06] via-[#00f0ff]/[0.02] to-transparent shadow-2xl shadow-[#00f0ff]/[0.06] scale-[1.02]"
          : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.12] hover:shadow-xl hover:shadow-black/20"
      }`}>
        {highlighted && (
          <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full text-[10px] font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white tracking-[0.1em] font-display shadow-lg shadow-[#00f0ff]/20 uppercase">
            {badge || "Most Popular"}
          </div>
        )}

        <div className="mb-6">
          <div className="text-[10px] font-bold text-white/25 uppercase tracking-[0.2em] font-display mb-3">{name}</div>
          <div className="flex items-baseline gap-1.5 mb-2">
            <span className="text-4xl font-bold text-white/90 font-display">{price}</span>
            {price !== "Free" && <span className="text-xs text-white/20">/mo</span>}
          </div>
          <p className="text-[13px] text-white/25 leading-relaxed">{desc}</p>
        </div>

        <ul className="space-y-3 flex-1 mb-8">
          {features.map((f, i) => (
            <li key={i} className="flex items-start gap-2.5 text-[13px] text-white/40">
              <span className="w-5 h-5 rounded-md bg-emerald-500/10 border border-emerald-500/15 flex items-center justify-center shrink-0 mt-0.5">
                <svg className="w-3 h-3 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </span>
              {f}
            </li>
          ))}
        </ul>

        <Link href={href}>
          <button className={`w-full py-3 rounded-xl text-sm font-bold font-display transition-all ${
            highlighted
              ? "bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-[#00f0ff]/90 hover:to-[#0080ff]/90 text-white shadow-lg shadow-[#00f0ff]/15 hover:shadow-xl hover:shadow-[#00f0ff]/20"
              : "border border-white/[0.08] hover:border-white/[0.16] text-white/45 hover:text-white/75 hover:bg-white/[0.03]"
          }`}>
            {cta}
          </button>
        </Link>
      </div>
    </ScrollReveal>
  );
}

/* ================================================================
   LANDING PAGE
   ================================================================ */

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

      {/* ═══════ HERO ═══════ */}
      <section
        ref={heroRef}
        className="relative flex items-center justify-center min-h-screen overflow-hidden"
      >
        <MeshGradient />

        {/* Floating particles - CSS only */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute top-[20%] left-[15%] w-1 h-1 rounded-full bg-[#00f0ff]/20 animate-pulse" />
          <div className="absolute top-[60%] left-[80%] w-1.5 h-1.5 rounded-full bg-blue-400/15 animate-pulse" style={{ animationDelay: "1s" }} />
          <div className="absolute top-[30%] right-[20%] w-1 h-1 rounded-full bg-violet-400/20 animate-pulse" style={{ animationDelay: "2s" }} />
          <div className="absolute top-[70%] left-[25%] w-0.5 h-0.5 rounded-full bg-[#00f0ff]/15 animate-pulse" style={{ animationDelay: "0.5s" }} />
          <div className="absolute top-[45%] right-[35%] w-1 h-1 rounded-full bg-emerald-400/15 animate-pulse" style={{ animationDelay: "1.5s" }} />

          {/* Grid overlay */}
          <div className="absolute inset-0 opacity-[0.015]"
            style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.4) 1px, transparent 1px)", backgroundSize: "64px 64px" }} />
        </div>

        <div className="relative z-10 text-center px-4 max-w-5xl mx-auto pt-20 pb-28">
          {/* Badge */}
          <ScrollReveal>
            <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full text-[11px] font-semibold bg-white/[0.04] text-[#00f0ff]/70 border border-[#00f0ff]/10 mb-8 backdrop-blur-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00f0ff] animate-pulse" />
              Multi-agent AI analysis, live 24/7
              <Sparkles className="w-3 h-3 text-[#00f0ff]/50" />
            </div>
          </ScrollReveal>

          {/* Headline */}
          <ScrollReveal delay={80}>
            <h1 className="text-5xl sm:text-6xl lg:text-[4.5rem] font-display font-bold leading-[1.05] tracking-tight mb-6">
              <span className="text-white">Prompt Yaz.</span>
              <br />
              <span className="text-white">Strateji Uret.</span>
              <br />
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-[#00f0ff] via-[#0080ff] to-violet-400">
                Bot&apos;a Donustur.
              </span>
            </h1>
          </ScrollReveal>

          {/* Subtitle */}
          <ScrollReveal delay={160}>
            <p className="text-base sm:text-lg text-white/35 max-w-2xl mx-auto leading-relaxed mb-10">
              Order Blocks. Elliott Waves. SMC setups. Five specialized agents scan
              crypto markets around the clock and vote on every signal — so you get exact
              entry, stop-loss, and target levels with confluence scoring.
            </p>
          </ScrollReveal>

          {/* CTAs */}
          <ScrollReveal delay={240}>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
              <Link href="/auth">
                <button className="group px-8 py-4 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-[#00f0ff]/90 hover:to-[#0080ff]/90 text-white font-bold rounded-xl transition-all text-sm font-display hover:scale-[1.02] shadow-xl shadow-[#00f0ff]/15 flex items-center gap-2.5 hover:shadow-2xl hover:shadow-[#00f0ff]/20">
                  {t("land_cta_start")}
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </button>
              </Link>
              <Link href="/indicators">
                <button className="group px-8 py-4 border border-white/[0.10] hover:border-white/[0.20] text-white/50 hover:text-white/80 font-semibold rounded-xl transition-all text-sm font-display hover:bg-white/[0.03] flex items-center gap-2">
                  <Play className="w-3.5 h-3.5" />
                  {t("land_cta_demo")}
                </button>
              </Link>
            </div>
          </ScrollReveal>

          {/* Trust micro-copy */}
          <ScrollReveal delay={300}>
            <div className="flex items-center justify-center gap-5 text-xs text-white/20 mb-16">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3 h-3" /> No card required
              </span>
              <span className="w-px h-3 bg-white/10" />
              <span className="flex items-center gap-1.5">
                <Globe className="w-3 h-3" /> 6 languages
              </span>
              <span className="w-px h-3 bg-white/10" />
              <span className="flex items-center gap-1.5">
                <Shield className="w-3 h-3" /> AES-256 encrypted
              </span>
            </div>
          </ScrollReveal>

          {/* Stats counters */}
          <ScrollReveal delay={380}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 max-w-3xl mx-auto">
              {[
                { target: 5, suffix: "", label: "AI Agents" },
                { target: 50, suffix: "+", label: "Indicators" },
                { target: 24, suffix: "/7", label: "Market Coverage" },
                { target: 6, suffix: "", label: "Languages" },
              ].map((stat) => (
                <div key={stat.label} className="text-center">
                  <div className="text-3xl sm:text-4xl font-display font-bold text-white/90">
                    <AnimatedCounter target={stat.target} suffix={stat.suffix} className="text-3xl sm:text-4xl font-display font-bold text-white/90" />
                  </div>
                  <div className="text-[10px] text-white/25 mt-1.5 uppercase tracking-[0.15em]">{stat.label}</div>
                </div>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══════ PIPELINE ANIMATION — 3-step ═══════ */}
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

          {/* Horizontal connector line - desktop */}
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

      {/* ═══════ TERMINAL MOCKUP — AI Power ═══════ */}
      <section className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            {/* Left: Text */}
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

            {/* Right: Terminal */}
            <ScrollReveal delay={150}>
              <div className="relative">
                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] backdrop-blur-sm p-1 shadow-2xl shadow-black/40">
                  {/* Terminal header */}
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
                  {/* Terminal body */}
                  <div className="p-5 font-mono text-[12px] leading-[1.8] space-y-0.5">
                    <div className="text-white/15">
                      <span className="text-[#00f0ff]/50">$</span> scanning BTCUSDT 4h...
                    </div>
                    <div className="text-white/30">
                      <span className="text-emerald-400/70">[AlphaScout]</span> Order Block detected @ <span className="text-white/50 font-mono-nums">$67,420</span>
                    </div>
                    <div className="text-white/30">
                      <span className="text-blue-400/70">[ElliottAI]</span> Wave 3 extension — target <span className="text-white/50 font-mono-nums">$71,200</span>
                    </div>
                    <div className="text-white/30">
                      <span className="text-violet-400/70">[SMCEngine]</span> FVG fill confirmed, bullish bias
                    </div>
                    <div className="text-white/30">
                      <span className="text-amber-400/70">[RiskSentinel]</span> R:R <span className="font-mono-nums">3.2</span> — approved
                    </div>
                    <div className="text-white/25">
                      <span className="text-pink-400/60">[MomentumAI]</span> RSI divergence + MACD crossover
                    </div>
                    <div className="mt-4 pt-4 border-t border-white/[0.06]">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[11px] font-bold">CONSENSUS: BUY</span>
                        <span className="text-white/20 text-[11px]">5/5 agents agree</span>
                      </div>
                    </div>
                    <div className="text-white/25 mt-2">
                      Entry: <span className="text-white/50 font-mono-nums">$67,420</span> &nbsp;|&nbsp; SL: <span className="text-[#ff3366]/60 font-mono-nums">$65,800</span> &nbsp;|&nbsp; TP: <span className="text-[#00ff88]/60 font-mono-nums">$71,200</span>
                    </div>
                    <div className="text-white/15 mt-1">
                      Confluence: <span className="text-[#00f0ff]/50 font-mono-nums">87%</span> &nbsp;|&nbsp; Updated 2s ago
                    </div>
                  </div>
                </div>
                {/* Glow behind terminal */}
                <div className="absolute -inset-10 -z-10 rounded-3xl opacity-[0.04]"
                  style={{ background: "radial-gradient(circle, #00f0ff, transparent 55%)" }} />
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ═══════ FEATURES — Bento Grid ═══════ */}
      <section className="py-24 px-4" style={{ background: "rgba(255,255,255,0.005)" }}>
        <div className="max-w-6xl mx-auto">
          <ScrollReveal>
            <div className="text-center mb-16">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-4 uppercase tracking-[0.2em]">
                Platform
              </div>
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight">
                Built for Precision Trading
              </h2>
              <p className="mt-4 text-white/30 max-w-2xl mx-auto text-sm leading-relaxed">
                Professional-grade tools powered by multi-agent AI. Every feature designed for signal accuracy, not feature count.
              </p>
            </div>
          </ScrollReveal>

          {/* Bento Grid — asymmetric */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Large card — spans 2 cols */}
            <ScrollReveal className="sm:col-span-2">
              <div className="group relative h-full rounded-2xl border border-white/[0.06] bg-white/[0.02] p-8 hover:border-[#00f0ff]/15 transition-all duration-300 hover:shadow-xl hover:shadow-[#00f0ff]/[0.03]">
                <div className="absolute top-0 right-0 w-32 h-32 rounded-full opacity-0 group-hover:opacity-[0.04] transition-opacity duration-500 pointer-events-none"
                  style={{ background: "radial-gradient(circle, #00f0ff, transparent 70%)" }} aria-hidden="true" />
                <BrainCircuit className="w-10 h-10 text-[#00f0ff]/60 mb-5" strokeWidth={1.2} />
                <h3 className="text-lg font-bold text-white/90 mb-3 font-display">{t("land_feat_swarm")}</h3>
                <p className="text-[13px] text-white/35 leading-relaxed max-w-md">{t("land_feat_swarm_desc")}</p>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={80}>
              <div className="group relative h-full rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 hover:border-blue-400/15 transition-all duration-300 hover:shadow-lg hover:shadow-blue-500/[0.03]">
                <Layers className="w-7 h-7 text-blue-400/60 mb-4" strokeWidth={1.2} />
                <h3 className="text-base font-bold text-white/90 mb-2 font-display">{t("land_feat_smc")}</h3>
                <p className="text-[13px] text-white/35 leading-relaxed">{t("land_feat_smc_desc")}</p>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={120}>
              <div className="group relative h-full rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 hover:border-emerald-400/15 transition-all duration-300 hover:shadow-lg hover:shadow-emerald-500/[0.03]">
                <Activity className="w-7 h-7 text-emerald-400/60 mb-4" strokeWidth={1.2} />
                <h3 className="text-base font-bold text-white/90 mb-2 font-display">{t("land_feat_elliott")}</h3>
                <p className="text-[13px] text-white/35 leading-relaxed">{t("land_feat_elliott_desc")}</p>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={160}>
              <div className="group relative h-full rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 hover:border-amber-400/15 transition-all duration-300 hover:shadow-lg hover:shadow-amber-500/[0.03]">
                <BarChart3 className="w-7 h-7 text-amber-400/60 mb-4" strokeWidth={1.2} />
                <h3 className="text-base font-bold text-white/90 mb-2 font-display">{t("land_feat_backtest")}</h3>
                <p className="text-[13px] text-white/35 leading-relaxed">{t("land_feat_backtest_desc")}</p>
              </div>
            </ScrollReveal>

            {/* Large card — spans 2 cols */}
            <ScrollReveal delay={200} className="sm:col-span-2">
              <div className="group relative h-full rounded-2xl border border-white/[0.06] bg-white/[0.02] p-8 hover:border-violet-400/15 transition-all duration-300 hover:shadow-xl hover:shadow-violet-500/[0.03]">
                <div className="flex items-start gap-8">
                  <div className="flex-1">
                    <GraduationCap className="w-10 h-10 text-violet-400/60 mb-5" strokeWidth={1.2} />
                    <h3 className="text-lg font-bold text-white/90 mb-3 font-display">{t("land_feat_edu")}</h3>
                    <p className="text-[13px] text-white/35 leading-relaxed">{t("land_feat_edu_desc")}</p>
                  </div>
                  <div className="hidden sm:block flex-1">
                    <Bot className="w-10 h-10 text-rose-400/60 mb-5" strokeWidth={1.2} />
                    <h3 className="text-lg font-bold text-white/90 mb-3 font-display">{t("land_feat_chat")}</h3>
                    <p className="text-[13px] text-white/35 leading-relaxed">{t("land_feat_chat_desc")}</p>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ═══════ TESTIMONIALS ═══════ */}
      <Testimonials />

      {/* ═══════ TRUST METRICS ═══════ */}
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

      {/* ═══════ RISK DISCLAIMER ═══════ */}
      <RiskDisclaimer />

      {/* ═══════ PRICING ═══════ */}
      <section className="py-28 px-4" style={{ background: "rgba(255,255,255,0.005)" }}>
        <div className="max-w-5xl mx-auto">
          <ScrollReveal>
            <div className="text-center mb-16">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-4 uppercase tracking-[0.2em]">
                Pricing
              </div>
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight">
                Start Free. Scale When Ready.
              </h2>
              <p className="mt-4 text-white/30 max-w-xl mx-auto text-sm leading-relaxed">
                No lock-in, no tricks. Upgrade or downgrade anytime.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 items-start">
            <PricingCard
              name="Free" price="Free" desc="Learn the platform"
              features={["Basic crypto indicators", "Support & resistance levels", "1-hour delayed signals", "Education hub access", "5 backtests/month"]}
              cta="Get Started Free" href="/auth/register"
            />
            <PricingCard
              name="Pro" price="$39.99" desc="For active traders"
              features={["All Free features", "Order Blocks & Breaker Blocks", "Elliott Wave auto-count", "5-min delayed signals", "20 backtests/day", "AI Expert Chat"]}
              cta="Start Pro Trial" href="/auth/register?plan=pro" highlighted badge="Most Popular"
            />
            <PricingCard
              name="Premium" price="$59.99" desc="Real-time + bot trading"
              features={["All Pro features", "Real-time AI signals", "Bot trading automation", "50 backtests/day", "Priority support", "API access"]}
              cta="Go Premium" href="/auth/register?plan=premium"
            />
          </div>

          <ScrollReveal delay={200}>
            <p className="text-center text-xs text-white/20 mt-8">
              All plans include a 7-day free trial. Cancel anytime.{" "}
              <Link href="/pricing" className="text-[#00f0ff]/40 hover:text-[#00f0ff]/70 transition-colors underline underline-offset-2">
                Full comparison
              </Link>
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══════ FAQ ═══════ */}
      <FAQ />

      {/* ═══════ NEWSLETTER ═══════ */}
      <NewsletterCapture />

      {/* ═══════ FINAL CTA ═══════ */}
      <section className="relative py-28 px-4 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full opacity-[0.04]"
            style={{ background: "radial-gradient(circle, #00f0ff, transparent 55%)" }} />
        </div>

        <ScrollReveal>
          <div className="relative z-10 max-w-2xl mx-auto text-center">
            <h2 className="text-3xl sm:text-5xl font-display font-bold text-white/90 tracking-tight mb-6">
              {t("land_cta_title")}
            </h2>
            <p className="text-white/30 mb-10 text-base max-w-lg mx-auto leading-relaxed">
              {t("land_cta_sub")}
            </p>
            <Link href="/auth">
              <button className="group px-10 py-4 bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-[#00f0ff]/90 hover:to-[#0080ff]/90 text-white font-bold rounded-xl transition-all text-sm font-display hover:scale-[1.02] shadow-xl shadow-[#00f0ff]/15 flex items-center gap-2.5 mx-auto hover:shadow-2xl hover:shadow-[#00f0ff]/20">
                {t("land_cta_start")}
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>
            </Link>
          </div>
        </ScrollReveal>
      </section>

      {/* ═══════ TRUST STRIP ═══════ */}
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
