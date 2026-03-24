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
import {
  Activity, BarChart3, Bot, BrainCircuit,
  GraduationCap, Lock, Radio, Shield, Zap, ArrowRight,
  Target, Layers, Clock, Globe,
} from "lucide-react";

/* ================================================================
   SCROLL REVEAL — IntersectionObserver fade-in
   ================================================================ */

function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const [visible, setVisible] = useState(false);
  const reducedRef = useRef(false);

  useEffect(() => {
    reducedRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (reducedRef.current) setVisible(true);
  }, []);

  const observeRef = useCallback((node: HTMLDivElement | null) => {
    if (!node || reducedRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } },
      { threshold: 0.08 },
    );
    observer.observe(node);
  }, []);

  return (
    <div
      ref={observeRef}
      className={`transition-all duration-700 ease-out ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

/* ================================================================
   STAT COUNTER — count-up on scroll
   ================================================================ */

function Stat({ value, suffix = "", label }: { value: number; suffix?: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [display, setDisplay] = useState(0);
  const hasAnimated = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated.current) {
          hasAnimated.current = true;
          const duration = 1200;
          const start = performance.now();
          const tick = (now: number) => {
            const progress = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setDisplay(Math.round(value * eased));
            if (progress < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);

  return (
    <div ref={ref} className="text-center">
      <div className="text-3xl sm:text-4xl font-display font-bold text-white/90 tabular-nums">
        {display}{suffix}
      </div>
      <div className="text-[11px] text-white/30 mt-1.5 uppercase tracking-[0.15em]">{label}</div>
    </div>
  );
}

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
    <Reveal>
      <div className={`relative h-full rounded-2xl border p-6 sm:p-7 flex flex-col transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
        highlighted
          ? "border-cyan-500/25 bg-gradient-to-b from-cyan-500/[0.06] to-transparent shadow-lg shadow-cyan-500/5"
          : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.12]"
      }`}>
        {highlighted && (
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-[10px] font-bold bg-gradient-to-r from-cyan-500 to-blue-500 text-white tracking-wide font-display shadow-lg shadow-cyan-500/20">
            {badge || "Most Popular"}
          </div>
        )}
        <div className="mb-5">
          <div className="text-xs font-bold text-white/30 uppercase tracking-[0.15em] font-display mb-2">{name}</div>
          <div className="flex items-baseline gap-1 mb-2">
            <span className="text-3xl font-bold text-white/90 font-display">{price}</span>
            {price !== "Free" && <span className="text-xs text-white/25">/mo</span>}
          </div>
          <p className="text-[13px] text-white/30 leading-relaxed">{desc}</p>
        </div>
        <ul className="space-y-2.5 flex-1 mb-6">
          {features.map((f, i) => (
            <li key={i} className="flex items-start gap-2 text-[13px] text-white/45">
              <span className="text-emerald-400 mt-0.5 shrink-0 font-bold">&#10003;</span>
              {f}
            </li>
          ))}
        </ul>
        <Link href={href}>
          <button className={`w-full py-2.5 rounded-xl text-sm font-bold font-display transition-all ${
            highlighted
              ? "bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-white shadow-lg shadow-cyan-500/15"
              : "border border-white/[0.08] hover:border-white/[0.16] text-white/50 hover:text-white/80"
          }`}>
            {cta}
          </button>
        </Link>
      </div>
    </Reveal>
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
    <div className="min-h-screen flex flex-col" style={{ background: "#050510" }}>
      <Navbar />

      {/* ═══════ HERO ═══════ */}
      <section
        ref={heroRef}
        className="relative flex items-center justify-center px-4 pt-28 pb-24 sm:pt-36 sm:pb-32 overflow-hidden min-h-[85vh]"
      >
        {/* Background: radial gradient + grid + noise */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute top-[-30%] left-[20%] w-[800px] h-[800px] rounded-full opacity-[0.06]"
            style={{ background: "radial-gradient(circle, #06B6D4, transparent 65%)" }} />
          <div className="absolute bottom-[-20%] right-[10%] w-[600px] h-[600px] rounded-full opacity-[0.04]"
            style={{ background: "radial-gradient(circle, #3B82F6, transparent 65%)" }} />
          <div className="absolute inset-0 opacity-[0.012]"
            style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.4) 1px, transparent 1px)", backgroundSize: "48px 48px" }} />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left: Text */}
          <div>
            <Reveal>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-medium bg-cyan-500/8 text-cyan-400/80 border border-cyan-500/15 mb-6">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                Multi-agent AI analysis, live 24/7
              </div>
            </Reveal>

            <Reveal delay={80}>
              <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-display font-bold leading-[1.08] tracking-tight">
                <span className="text-white">5 AI Agents.</span>
                <br />
                <span className="text-white">One Consensus</span>
                <br />
                <span className="bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-400">
                  Signal.
                </span>
              </h1>
            </Reveal>

            <Reveal delay={160}>
              <p className="mt-6 text-[15px] sm:text-base text-white/40 max-w-lg leading-relaxed">
                Order Blocks. Elliott Waves. SMC setups. Five specialized agents scan crypto markets around the clock and vote on every signal — so you get exact entry, stop-loss, and target levels with confluence scoring.
              </p>
            </Reveal>

            <Reveal delay={220}>
              <div className="mt-5 flex items-center gap-4 text-xs text-white/25">
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3 h-3" /> No card required
                </span>
                <span className="flex items-center gap-1.5">
                  <Globe className="w-3 h-3" /> 6 languages
                </span>
              </div>
            </Reveal>

            <Reveal delay={300}>
              <div className="mt-8 flex flex-col sm:flex-row items-start gap-3">
                <Link href="/auth">
                  <button className="group px-7 py-3 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-white font-bold rounded-xl transition-all text-sm font-display hover:scale-[1.02] shadow-lg shadow-cyan-500/15 flex items-center gap-2">
                    {t("land_cta_start")}
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </Link>
                <Link href="/indicators">
                  <button className="px-7 py-3 border border-white/[0.08] hover:border-white/[0.15] text-white/60 hover:text-white/80 font-medium rounded-xl transition-all text-sm font-display">
                    {t("land_cta_demo")}
                  </button>
                </Link>
              </div>
            </Reveal>
          </div>

          {/* Right: Terminal mockup */}
          <Reveal delay={200}>
            <div className="relative hidden lg:block">
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] backdrop-blur-sm p-1 shadow-2xl shadow-black/40">
                {/* Terminal header */}
                <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/[0.06]">
                  <div className="flex gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-white/[0.08]" />
                    <div className="w-2.5 h-2.5 rounded-full bg-white/[0.08]" />
                    <div className="w-2.5 h-2.5 rounded-full bg-white/[0.08]" />
                  </div>
                  <span className="text-[10px] text-white/20 font-mono ml-2">u2algo-signal-engine</span>
                </div>
                {/* Terminal body */}
                <div className="p-5 font-mono text-[12px] leading-relaxed space-y-1.5">
                  <div className="text-white/20">
                    <span className="text-cyan-400/60">$</span> scanning BTCUSDT 4h...
                  </div>
                  <div className="text-white/30">
                    <span className="text-emerald-400/70">[AlphaScout]</span> Order Block detected @ $67,420
                  </div>
                  <div className="text-white/30">
                    <span className="text-blue-400/70">[ElliottAI]</span> Wave 3 extension — target $71,200
                  </div>
                  <div className="text-white/30">
                    <span className="text-violet-400/70">[SMCEngine]</span> FVG fill confirmed, bullish bias
                  </div>
                  <div className="text-white/30">
                    <span className="text-amber-400/70">[RiskSentinel]</span> R:R 3.2 — approved
                  </div>
                  <div className="mt-3 pt-3 border-t border-white/[0.06]">
                    <span className="text-emerald-400">CONSENSUS: BUY</span>
                    <span className="text-white/25 ml-2">4/5 agents agree</span>
                  </div>
                  <div className="text-white/20">
                    Entry: <span className="text-white/50">$67,420</span> | SL: <span className="text-rose-400/60">$65,800</span> | TP: <span className="text-emerald-400/60">$71,200</span>
                  </div>
                  <div className="text-white/15 mt-1">
                    Confluence: <span className="text-cyan-400/50">87%</span> | Updated 2s ago
                  </div>
                </div>
              </div>
              {/* Glow behind terminal */}
              <div className="absolute -inset-8 -z-10 rounded-3xl opacity-[0.04]"
                style={{ background: "radial-gradient(circle, #06B6D4, transparent 60%)" }} />
            </div>
          </Reveal>
        </div>
      </section>

      {/* ═══════ STATS BAR ═══════ */}
      <section className="relative py-12 border-y border-white/[0.04]" style={{ background: "rgba(255,255,255,0.008)" }}>
        <div className="max-w-4xl mx-auto px-4 grid grid-cols-2 sm:grid-cols-4 gap-8">
          <Stat value={5} label="AI Agents" />
          <Stat value={50} suffix="+" label="Indicators" />
          <Stat value={24} suffix="/7" label="Market Coverage" />
          <Stat value={6} label="Languages" />
        </div>
      </section>

      {/* ═══════ TESTIMONIALS ═══════ */}
      <Testimonials />

      {/* ═══════ FEATURES — Bento Grid ═══════ */}
      <section className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <Reveal>
            <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight text-center">
              Built for Precision Trading
            </h2>
            <p className="mt-4 text-white/30 max-w-2xl mx-auto text-sm leading-relaxed text-center mb-14">
              Professional-grade tools powered by multi-agent AI. Every feature designed for signal accuracy, not feature count.
            </p>
          </Reveal>

          {/* Bento Grid — asymmetric */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* Large card — spans 2 cols */}
            <Reveal className="sm:col-span-2">
              <div className="group relative h-full rounded-2xl border border-white/[0.06] bg-white/[0.02] p-7 hover:border-white/[0.12] transition-all duration-300 hover:shadow-lg hover:shadow-cyan-500/5">
                <BrainCircuit className="w-8 h-8 text-cyan-400/70 mb-4" strokeWidth={1.5} />
                <h3 className="text-lg font-bold text-white/90 mb-2 font-display">{t("land_feat_swarm")}</h3>
                <p className="text-[13px] text-white/35 leading-relaxed max-w-md">{t("land_feat_swarm_desc")}</p>
              </div>
            </Reveal>

            <Reveal delay={80}>
              <div className="group relative h-full rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 hover:border-white/[0.12] transition-all duration-300 hover:shadow-lg hover:shadow-blue-500/5">
                <Layers className="w-6 h-6 text-blue-400/70 mb-3" strokeWidth={1.5} />
                <h3 className="text-base font-bold text-white/90 mb-2 font-display">{t("land_feat_smc")}</h3>
                <p className="text-[13px] text-white/35 leading-relaxed">{t("land_feat_smc_desc")}</p>
              </div>
            </Reveal>

            <Reveal delay={120}>
              <div className="group relative h-full rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 hover:border-white/[0.12] transition-all duration-300 hover:shadow-lg hover:shadow-emerald-500/5">
                <Activity className="w-6 h-6 text-emerald-400/70 mb-3" strokeWidth={1.5} />
                <h3 className="text-base font-bold text-white/90 mb-2 font-display">{t("land_feat_elliott")}</h3>
                <p className="text-[13px] text-white/35 leading-relaxed">{t("land_feat_elliott_desc")}</p>
              </div>
            </Reveal>

            <Reveal delay={160}>
              <div className="group relative h-full rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 hover:border-white/[0.12] transition-all duration-300 hover:shadow-lg hover:shadow-amber-500/5">
                <BarChart3 className="w-6 h-6 text-amber-400/70 mb-3" strokeWidth={1.5} />
                <h3 className="text-base font-bold text-white/90 mb-2 font-display">{t("land_feat_backtest")}</h3>
                <p className="text-[13px] text-white/35 leading-relaxed">{t("land_feat_backtest_desc")}</p>
              </div>
            </Reveal>

            {/* Large card — spans 2 cols */}
            <Reveal delay={200} className="sm:col-span-2">
              <div className="group relative h-full rounded-2xl border border-white/[0.06] bg-white/[0.02] p-7 hover:border-white/[0.12] transition-all duration-300 hover:shadow-lg hover:shadow-violet-500/5">
                <div className="flex items-start gap-5">
                  <div className="flex-1">
                    <GraduationCap className="w-8 h-8 text-violet-400/70 mb-4" strokeWidth={1.5} />
                    <h3 className="text-lg font-bold text-white/90 mb-2 font-display">{t("land_feat_edu")}</h3>
                    <p className="text-[13px] text-white/35 leading-relaxed">{t("land_feat_edu_desc")}</p>
                  </div>
                  <div className="hidden sm:block flex-1">
                    <Bot className="w-8 h-8 text-rose-400/70 mb-4" strokeWidth={1.5} />
                    <h3 className="text-lg font-bold text-white/90 mb-2 font-display">{t("land_feat_chat")}</h3>
                    <p className="text-[13px] text-white/35 leading-relaxed">{t("land_feat_chat_desc")}</p>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══════ PROCESS — Horizontal Timeline ═══════ */}
      <section className="py-20 px-4 border-y border-white/[0.04]" style={{ background: "rgba(255,255,255,0.005)" }}>
        <div className="max-w-5xl mx-auto">
          <Reveal>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-white/90 tracking-tight text-center mb-14">
              From Raw Data to Entry Level in Seconds
            </h2>
          </Reveal>

          <div className="relative">
            {/* Horizontal connector */}
            <div className="hidden sm:block absolute top-6 left-[15%] right-[15%] h-px bg-gradient-to-r from-cyan-500/20 via-blue-500/20 to-violet-500/20" aria-hidden="true" />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-10 sm:gap-6">
              {[
                { icon: Radio, num: "01", title: t("land_how_1"), desc: t("land_how_1_desc"), color: "text-cyan-400/70" },
                { icon: BrainCircuit, num: "02", title: t("land_how_2"), desc: t("land_how_2_desc"), color: "text-blue-400/70" },
                { icon: Target, num: "03", title: t("land_how_3"), desc: t("land_how_3_desc"), color: "text-violet-400/70" },
              ].map((step, i) => (
                <Reveal key={step.num} delay={i * 100}>
                  <div className="text-center">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white/[0.04] border border-white/[0.06] mb-4">
                      <step.icon className={`w-5 h-5 ${step.color}`} strokeWidth={1.5} />
                    </div>
                    <div className="text-[10px] font-mono text-white/20 mb-2 tracking-wider">{step.num}</div>
                    <h3 className="text-sm font-bold text-white/85 mb-2 font-display">{step.title}</h3>
                    <p className="text-[13px] text-white/30 leading-relaxed max-w-xs mx-auto">{step.desc}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════ TRUST METRICS (replaces fake testimonials) ═══════ */}
      <section className="py-20 px-4">
        <div className="max-w-5xl mx-auto">
          <Reveal>
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-8 sm:p-10">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
                {[
                  { icon: Shield, label: "Bank-grade encryption", desc: "AES-256 for API keys", color: "text-cyan-400/70" },
                  { icon: Zap, label: "Real-time signals", desc: "Sub-second WebSocket feeds", color: "text-amber-400/70" },
                  { icon: Globe, label: "6 languages", desc: "EN, TR, TH, AR, RU, ZH", color: "text-emerald-400/70" },
                  { icon: Clock, label: "24/7 scanning", desc: "No downtime, no gaps", color: "text-violet-400/70" },
                ].map((item, i) => (
                  <Reveal key={i} delay={i * 60}>
                    <div className="text-center">
                      <item.icon className={`w-5 h-5 ${item.color} mx-auto mb-3`} strokeWidth={1.5} />
                      <div className="text-xs font-display font-bold text-white/75 mb-1">{item.label}</div>
                      <div className="text-[10px] text-white/25">{item.desc}</div>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ═══════ RISK DISCLAIMER ═══════ */}
      <RiskDisclaimer />

      {/* ═══════ PRICING ═══════ */}
      <section className="py-24 px-4" style={{ background: "rgba(255,255,255,0.005)" }}>
        <div className="max-w-5xl mx-auto">
          <Reveal>
            <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight text-center">
              Start Free. Scale When Ready.
            </h2>
            <p className="mt-4 text-white/30 max-w-xl mx-auto text-sm leading-relaxed text-center mb-14">
              No lock-in, no tricks. Upgrade or downgrade anytime.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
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

          <Reveal delay={200}>
            <p className="text-center text-xs text-white/20 mt-6">
              All plans include a 7-day free trial. Cancel anytime.{" "}
              <Link href="/pricing" className="text-cyan-400/50 hover:text-cyan-400 transition-colors underline">
                Full comparison
              </Link>
            </p>
          </Reveal>
        </div>
      </section>

      {/* ═══════ FAQ ═══════ */}
      <FAQ />

      {/* ═══════ NEWSLETTER ═══════ */}
      <NewsletterCapture />

      {/* ═══════ FINAL CTA ═══════ */}
      <section className="relative py-24 px-4 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full opacity-[0.03]"
            style={{ background: "radial-gradient(circle, #06B6D4, transparent 60%)" }} />
        </div>

        <Reveal>
          <div className="relative z-10 max-w-2xl mx-auto text-center">
            <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight mb-5">
              {t("land_cta_title")}
            </h2>
            <p className="text-white/30 mb-8 text-sm max-w-lg mx-auto leading-relaxed">
              {t("land_cta_sub")}
            </p>
            <Link href="/auth">
              <button className="group px-8 py-3.5 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-white font-bold rounded-xl transition-all text-sm font-display hover:scale-[1.02] shadow-lg shadow-cyan-500/15 flex items-center gap-2 mx-auto">
                {t("land_cta_start")}
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </Link>
          </div>
        </Reveal>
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
            <button className="w-full px-6 py-3 bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold rounded-xl text-sm font-display flex items-center justify-center gap-2">
              {t("land_cta_start")} <ArrowRight className="w-4 h-4" />
            </button>
          </Link>
        </div>
      )}
    </div>
  );
}
