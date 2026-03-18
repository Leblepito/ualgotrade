"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/layout/Navbar";
const Footer = dynamic(() => import("@/components/Footer").then(m => m.Footer), { ssr: true });
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/Button";

/* ================================================================
   CONSTANTS
   ================================================================ */

const REDUCED_MOTION =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ================================================================
   u²Algo LOGO COMPONENT — Mathematical identity mark
   ================================================================ */

function U2AlgoLogo({ className = "", size = 48 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      aria-label="u2Algo logo"
    >
      <defs>
        <linearGradient id="logo-grad" x1="120" y1="120" x2="400" y2="400" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#0EA5E9" />
          <stop offset="0.5" stopColor="#6366F1" />
          <stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <text
        x="118" y="310"
        fontFamily="system-ui, sans-serif"
        fontSize="200" fontWeight="300"
        fill="url(#logo-grad)"
      >u</text>
      <text
        x="280" y="205"
        fontFamily="system-ui, sans-serif"
        fontSize="90" fontWeight="700"
        fill="url(#logo-grad)"
      >2</text>
      <line x1="345" y1="180" x2="380" y2="140" stroke="#0EA5E9" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      <circle cx="380" cy="140" r="4" fill="#0EA5E9" opacity="0.9" />
    </svg>
  );
}

/* ================================================================
   LOGOTYPE — u²Algo text mark
   ================================================================ */

function U2AlgoLogotype({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display inline-flex items-baseline ${className}`}>
      <span className="font-light">u</span>
      <sup className="font-bold text-[0.6em] -ml-0.5 relative -top-[0.4em]">2</sup>
      <span className="font-bold tracking-tight">Algo</span>
    </span>
  );
}

/* ================================================================
   FADE-IN SECTION — scroll-triggered reveal
   ================================================================ */

function FadeInSection({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const [visible, setVisible] = useState(REDUCED_MOTION);

  const observeRef = useCallback((node: HTMLDivElement | null) => {
    if (!node || REDUCED_MOTION) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } },
      { threshold: 0.08 },
    );
    observer.observe(node);
  }, []);

  return (
    <div
      ref={observeRef}
      className={`transition-all duration-1000 ease-out ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

/* ================================================================
   ANIMATED COUNTER — count-up on scroll
   ================================================================ */

function AnimatedStat({ value, label, suffix = "" }: { value: number; label: string; suffix?: string }) {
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
          const duration = 1400;
          const start = performance.now();
          const tick = (now: number) => {
            const elapsed = now - start;
            const progress = Math.min(elapsed / duration, 1);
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
    <div ref={ref} className="text-center group">
      <div className="text-4xl sm:text-5xl font-display font-bold bg-clip-text text-transparent bg-gradient-to-b from-white to-white/60">
        {display}{suffix}
      </div>
      <div className="text-[11px] text-white/30 mt-2 uppercase tracking-[0.2em] font-display">{label}</div>
    </div>
  );
}

/* ================================================================
   HERO FORMULA — animated u² · log(u²)
   ================================================================ */

function HeroFormula() {
  return (
    <div className="inline-flex items-center gap-1 px-5 py-2 rounded-full border border-white/[0.08] bg-white/[0.02] backdrop-blur-sm">
      <span className="font-mono text-sm text-white/40">f(x) = </span>
      <span className="font-display text-sm">
        <span className="text-sky-400 font-light">u</span>
        <sup className="text-sky-400 font-bold text-[0.7em]">2</sup>
      </span>
      <span className="font-mono text-sm text-white/20 mx-1">·</span>
      <span className="font-mono text-sm text-indigo-400">log</span>
      <span className="font-mono text-sm text-white/30">(</span>
      <span className="font-display text-sm text-violet-400 font-bold">algo</span>
      <span className="font-mono text-sm text-white/30">)</span>
    </div>
  );
}

/* ================================================================
   AGENT ORBIT — circular agent indicators
   ================================================================ */

function AgentOrbit() {
  const agents = [
    { name: "AlphaScout", color: "#0EA5E9", angle: 0 },
    { name: "TrendPulse", color: "#6366F1", angle: 72 },
    { name: "SMC Engine", color: "#7C3AED", angle: 144 },
    { name: "Elliott AI", color: "#34D399", angle: 216 },
    { name: "RiskSentinel", color: "#F59E0B", angle: 288 },
  ];

  return (
    <div className="relative w-[280px] h-[280px] sm:w-[360px] sm:h-[360px] mx-auto mt-12" aria-hidden="true">
      {/* Orbit rings */}
      <div className="absolute inset-0 rounded-full border border-white/[0.04]" />
      <div className="absolute inset-6 rounded-full border border-white/[0.03]" />
      <div className="absolute inset-12 rounded-full border border-white/[0.02]" />

      {/* Center logo */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-sky-500/20 to-violet-500/20 border border-white/[0.08] flex items-center justify-center backdrop-blur-sm">
          <U2AlgoLogotype className="text-xl sm:text-2xl text-white" />
        </div>
      </div>

      {/* Agent nodes */}
      {agents.map((agent, i) => {
        const radius = 120;
        const smRadius = 155;
        const rad = (agent.angle * Math.PI) / 180;
        return (
          <div
            key={agent.name}
            className="absolute hidden sm:flex flex-col items-center gap-1"
            style={{
              left: `calc(50% + ${Math.cos(rad) * smRadius}px - 28px)`,
              top: `calc(50% + ${Math.sin(rad) * smRadius}px - 16px)`,
              animation: `fade-in 0.6s ease-out ${0.3 + i * 0.12}s both`,
            }}
          >
            <div
              className="w-3 h-3 rounded-full animate-live-dot"
              style={{ backgroundColor: agent.color, animationDelay: `${i * 0.4}s` }}
            />
            <span className="text-[9px] text-white/30 font-display font-medium whitespace-nowrap">{agent.name}</span>
          </div>
        );
      })}

      {/* Mobile: simple dots */}
      <div className="flex sm:hidden items-center justify-center gap-3 absolute -bottom-8 left-0 right-0">
        {agents.map((agent, i) => (
          <div
            key={agent.name}
            className="w-2.5 h-2.5 rounded-full animate-live-dot"
            style={{ backgroundColor: agent.color, animationDelay: `${i * 0.3}s` }}
          />
        ))}
      </div>

      {/* Connecting lines (decorative) */}
      <svg className="absolute inset-0 w-full h-full hidden sm:block" viewBox="0 0 360 360">
        <defs>
          <radialGradient id="orbit-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="180" cy="180" r="140" fill="url(#orbit-glow)" />
      </svg>
    </div>
  );
}

/* ================================================================
   FEATURE CARD — glass morphism with icon
   ================================================================ */

function FeatureCard({
  icon,
  title,
  desc,
  gradient,
  delay = 0,
}: {
  icon: string;
  title: string;
  desc: string;
  gradient: string;
  delay?: number;
}) {
  return (
    <FadeInSection delay={delay}>
      <div className="group relative h-full rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 sm:p-7 hover:border-white/[0.12] transition-all duration-500 hover:-translate-y-1">
        {/* Hover glow */}
        <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none`} />

        <div className="relative">
          <div className="text-3xl mb-4">{icon}</div>
          <h3 className="text-base font-bold text-white/90 mb-2 font-display">{title}</h3>
          <p className="text-[13px] text-white/40 leading-relaxed">{desc}</p>
        </div>
      </div>
    </FadeInSection>
  );
}

/* ================================================================
   STEP CARD — How it works
   ================================================================ */

function StepCard({
  step,
  title,
  desc,
  icon,
  delay = 0,
}: {
  step: string;
  title: string;
  desc: string;
  icon: string;
  delay?: number;
}) {
  return (
    <FadeInSection delay={delay}>
      <div className="relative text-center group">
        <div className="text-4xl mb-5 transition-transform duration-500 group-hover:scale-110">{icon}</div>
        <div className="inline-flex items-center gap-1.5 mb-3">
          <span className="w-5 h-px bg-gradient-to-r from-transparent to-sky-500/40" />
          <span className="text-[10px] font-display font-bold text-sky-400/60 tracking-[0.25em] uppercase">{step}</span>
          <span className="w-5 h-px bg-gradient-to-l from-transparent to-sky-500/40" />
        </div>
        <h3 className="text-base font-bold text-white/90 mb-2 font-display">{title}</h3>
        <p className="text-[13px] text-white/40 leading-relaxed max-w-xs mx-auto">{desc}</p>
      </div>
    </FadeInSection>
  );
}

/* ================================================================
   TESTIMONIAL — review card
   ================================================================ */

function TestimonialCard({
  quote,
  name,
  role,
  accent,
}: {
  quote: string;
  name: string;
  role: string;
  accent: string;
}) {
  return (
    <div className="snap-center min-w-[85vw] sm:min-w-[70vw] md:min-w-0 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 sm:p-7 hover:border-white/[0.1] transition-all duration-300">
      {/* Stars */}
      <div className="flex gap-0.5 mb-4">
        {Array.from({ length: 5 }).map((_, j) => (
          <svg key={j} className="w-3.5 h-3.5 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
          </svg>
        ))}
      </div>
      <p className="text-sm text-white/50 leading-relaxed mb-5">&ldquo;{quote}&rdquo;</p>
      <div className="flex items-center gap-3">
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white/90"
          style={{ background: `${accent}25`, border: `1px solid ${accent}40` }}
        >
          {name[0]}
        </div>
        <div>
          <div className="text-sm font-display font-semibold text-white/80">{name}</div>
          <div className="text-[11px] text-white/30">{role}</div>
        </div>
      </div>
    </div>
  );
}

/* ================================================================
   ANIMATED BACKGROUND — abstract mesh gradient
   ================================================================ */

function HeroBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      {/* Primary orb */}
      <div
        className="absolute top-[-20%] left-[10%] w-[600px] h-[600px] rounded-full opacity-[0.07]"
        style={{ background: "radial-gradient(circle, #0EA5E9, transparent 70%)", animation: "float-slow 20s ease-in-out infinite" }}
      />
      {/* Secondary orb */}
      <div
        className="absolute top-[10%] right-[-10%] w-[500px] h-[500px] rounded-full opacity-[0.05]"
        style={{ background: "radial-gradient(circle, #7C3AED, transparent 70%)", animation: "float-slow 25s ease-in-out infinite reverse" }}
      />
      {/* Grid overlay */}
      <div
        className="absolute inset-0 opacity-[0.015]"
        style={{
          backgroundImage: `linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)`,
          backgroundSize: "60px 60px",
        }}
      />
      {/* Noise texture */}
      <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")" }} />

      <style>{`
        @keyframes float-slow {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(30px, -20px) scale(1.05); }
          66% { transform: translate(-20px, 15px) scale(0.95); }
        }
      `}</style>
    </div>
  );
}

/* ================================================================
   LANDING PAGE
   ================================================================ */

/* ================================================================
   PRICING CARD — compact preview
   ================================================================ */

function PricingCard({
  name,
  price,
  desc,
  features,
  cta,
  href,
  highlighted,
  badge,
}: {
  name: string;
  price: string;
  desc: string;
  features: string[];
  cta: string;
  href: string;
  highlighted?: boolean;
  badge?: string;
}) {
  return (
    <FadeInSection>
      <div className={`relative h-full rounded-2xl border p-6 sm:p-7 flex flex-col transition-all duration-300 hover:-translate-y-1 ${
        highlighted
          ? "border-sky-500/30 bg-gradient-to-b from-sky-500/[0.07] to-transparent"
          : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.1]"
      }`}>
        {highlighted && (
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-[10px] font-bold bg-gradient-to-r from-sky-500 to-indigo-500 text-white tracking-wide font-display shadow-lg shadow-sky-500/20">
            {badge || "Most Popular"}
          </div>
        )}
        <div className="mb-5">
          <div className="text-xs font-bold text-white/35 uppercase tracking-[0.2em] font-display mb-2">{name}</div>
          <div className="flex items-baseline gap-1 mb-2">
            <span className="text-3xl font-bold text-white/90 font-display">{price}</span>
            {price !== "Free" && <span className="text-xs text-white/30">/mo</span>}
          </div>
          <p className="text-[13px] text-white/35 leading-relaxed">{desc}</p>
        </div>
        <ul className="space-y-2.5 flex-1 mb-6">
          {features.map((f, i) => (
            <li key={i} className="flex items-start gap-2 text-[13px] text-white/50">
              <span className="text-emerald-400 mt-0.5 shrink-0 font-bold">&#10003;</span>
              {f}
            </li>
          ))}
        </ul>
        <Link href={href}>
          <button className={`w-full py-2.5 rounded-xl text-sm font-bold font-display transition-all ${
            highlighted
              ? "bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white shadow-lg shadow-sky-500/20"
              : "border border-white/[0.08] hover:border-white/[0.16] text-white/60 hover:text-white/90"
          }`}>
            {cta}
          </button>
        </Link>
      </div>
    </FadeInSection>
  );
}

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

  const features = [
    { icon: "🧠", title: t("land_feat_swarm"), desc: t("land_feat_swarm_desc"), gradient: "from-sky-500/[0.06] to-transparent" },
    { icon: "📐", title: t("land_feat_smc"), desc: t("land_feat_smc_desc"), gradient: "from-indigo-500/[0.06] to-transparent" },
    { icon: "🌊", title: t("land_feat_elliott"), desc: t("land_feat_elliott_desc"), gradient: "from-emerald-500/[0.06] to-transparent" },
    { icon: "🔬", title: t("land_feat_backtest"), desc: t("land_feat_backtest_desc"), gradient: "from-amber-500/[0.06] to-transparent" },
    { icon: "🎓", title: t("land_feat_edu"), desc: t("land_feat_edu_desc"), gradient: "from-violet-500/[0.06] to-transparent" },
    { icon: "⚡", title: t("land_feat_chat"), desc: t("land_feat_chat_desc"), gradient: "from-rose-500/[0.06] to-transparent" },
  ];

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#050510" }}>
      <Navbar />

      {/* ═══════ HERO ═══════ */}
      <section ref={heroRef} className="relative flex flex-col items-center justify-center px-4 pt-24 pb-20 sm:pt-32 sm:pb-28 overflow-hidden">
        <HeroBackground />

        <div className="relative z-10 text-center max-w-4xl mx-auto">
          {/* Badge row */}
          <FadeInSection>
            <div className="flex flex-wrap items-center justify-center gap-3 mb-4">
              <HeroFormula />
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-display">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live AI Analysis
              </span>
            </div>
          </FadeInSection>

          {/* Headline — stronger, more specific */}
          <FadeInSection delay={100}>
            <h1 className="mt-6 text-[2.75rem] sm:text-6xl lg:text-7xl font-display font-bold leading-[1.05] tracking-tight">
              <span className="text-white/95">Stop Guessing.</span>
              <br />
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-sky-400 via-indigo-400 to-violet-400">
                Let AI Find the Edge.
              </span>
            </h1>
          </FadeInSection>

          {/* Stronger subtitle with specifics */}
          <FadeInSection delay={200}>
            <p className="mt-6 text-base sm:text-lg text-white/40 max-w-2xl mx-auto leading-relaxed font-light">
              5 specialized AI agents scan crypto charts 24/7 — detecting Order Blocks, Elliott Waves, and SMC setups so you get exact entry, stop-loss, and target levels.
            </p>
          </FadeInSection>

          {/* Trust micro-signals */}
          <FadeInSection delay={280}>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-white/25">
              <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />No credit card required</span>
              <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-sky-400" />Free plan available</span>
              <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-violet-400" />6 languages supported</span>
            </div>
          </FadeInSection>

          {/* Agent Orbit */}
          <AgentOrbit />

          {/* CTAs */}
          <FadeInSection delay={400}>
            <div className="mt-14 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/auth">
                <button className="group px-8 py-3.5 bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white font-bold rounded-xl transition-all text-sm font-display hover:scale-105 shadow-lg shadow-sky-500/20 hover:shadow-sky-500/30">
                  {t("land_cta_start")}
                  <span className="inline-block ml-2 transition-transform group-hover:translate-x-0.5">&rarr;</span>
                </button>
              </Link>
              <Link href="/indicators">
                <button className="px-8 py-3.5 border border-white/[0.08] hover:border-white/[0.16] text-white/70 hover:text-white/90 font-medium rounded-xl transition-all text-sm font-display hover:bg-white/[0.03]">
                  {t("land_cta_demo")}
                </button>
              </Link>
            </div>
          </FadeInSection>
        </div>
      </section>

      {/* ═══════ STATS ═══════ */}
      <section className="relative py-16 border-y border-white/[0.04]" style={{ background: "rgba(255,255,255,0.01)" }}>
        <div className="max-w-5xl mx-auto px-4 grid grid-cols-2 sm:grid-cols-4 gap-8 sm:gap-12">
          <AnimatedStat value={5} label={t("land_stat_agents")} />
          <AnimatedStat value={50} suffix="+" label={t("land_stat_indicators")} />
          <AnimatedStat value={24} suffix="/7" label={t("land_stat_analysis")} />
          <AnimatedStat value={6} label={t("land_stat_languages")} />
        </div>
      </section>

      {/* ═══════ FEATURES ═══════ */}
      <section aria-label="Features" className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <FadeInSection>
            <div className="text-center mb-16">
              <span className="text-[10px] font-display font-bold text-sky-400/50 tracking-[0.3em] uppercase block mb-3">
                Features
              </span>
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight">
                {t("land_features_title")}
              </h2>
              <p className="mt-4 text-white/30 max-w-2xl mx-auto text-sm leading-relaxed">
                {t("land_features_sub")}
              </p>
            </div>
          </FadeInSection>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f, i) => (
              <FeatureCard key={i} {...f} delay={i * 80} />
            ))}
          </div>
        </div>
      </section>

      {/* ═══════ PARTNERS / TECH STACK ═══════ */}
      <section aria-label="Partners" className="py-10 border-y border-white/[0.04]">
        <div className="max-w-5xl mx-auto px-4">
          <p className="text-[10px] font-display font-bold text-white/20 tracking-[0.3em] uppercase text-center mb-6">
            Built on trusted infrastructure
          </p>
          <div className="flex items-center justify-center flex-wrap gap-x-10 gap-y-4 text-sm text-white/30 font-display">
            <span className="flex items-center gap-2">
              <span className="text-[#F0B90B] font-bold">Binance</span>
              <span className="text-white/[0.08] text-xs">Exchange API</span>
            </span>
            <span className="w-px h-4 bg-white/[0.06]" aria-hidden="true" />
            <span className="flex items-center gap-2">
              <span className="font-bold bg-clip-text text-transparent bg-gradient-to-r from-sky-400 to-indigo-400">Claude AI</span>
              <span className="text-white/[0.08] text-xs">by Anthropic</span>
            </span>
            <span className="w-px h-4 bg-white/[0.06]" aria-hidden="true" />
            <span className="flex items-center gap-2">
              <span className="text-emerald-400 font-bold">WebSocket</span>
              <span className="text-white/[0.08] text-xs">Real-time feeds</span>
            </span>
            <span className="w-px h-4 bg-white/[0.06]" aria-hidden="true" />
            <span className="flex items-center gap-2">
              <span className="text-violet-400 font-bold">Next.js 15</span>
              <span className="text-white/[0.08] text-xs">Frontend</span>
            </span>
          </div>
        </div>
      </section>

      {/* ═══════ HOW IT WORKS ═══════ */}
      <section aria-label="How it works" className="py-24 px-4" style={{ background: "rgba(255,255,255,0.008)" }}>
        <div className="max-w-5xl mx-auto">
          <FadeInSection>
            <div className="text-center mb-16">
              <span className="text-[10px] font-display font-bold text-indigo-400/50 tracking-[0.3em] uppercase block mb-3">
                Process
              </span>
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight">
                {t("land_how_title")}
              </h2>
              <p className="mt-4 text-white/30 max-w-xl mx-auto text-sm leading-relaxed">
                From raw market data to precise trade signals in seconds.
              </p>
            </div>
          </FadeInSection>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-12 relative">
            {/* Connector line */}
            <div className="hidden sm:block absolute top-8 left-[20%] right-[20%] h-px bg-gradient-to-r from-sky-500/20 via-indigo-500/20 to-violet-500/20" aria-hidden="true" />

            <StepCard step={t("land_step") + " 01"} icon="📡" title={t("land_how_1")} desc={t("land_how_1_desc")} delay={0} />
            <StepCard step={t("land_step") + " 02"} icon="🧠" title={t("land_how_2")} desc={t("land_how_2_desc")} delay={150} />
            <StepCard step={t("land_step") + " 03"} icon="🎯" title={t("land_how_3")} desc={t("land_how_3_desc")} delay={300} />
          </div>

          {/* Quick feature bullets below steps */}
          <FadeInSection delay={400}>
            <div className="mt-14 flex flex-wrap items-center justify-center gap-4">
              {[
                "Exact entry & stop-loss levels",
                "Confluence scoring",
                "Risk:Reward ratios",
                "Multi-timeframe analysis",
                "6-language support",
              ].map((item) => (
                <span key={item} className="flex items-center gap-2 text-xs text-white/35 bg-white/[0.03] border border-white/[0.05] px-3 py-1.5 rounded-full font-display">
                  <span className="text-emerald-400 font-bold">&#10003;</span>
                  {item}
                </span>
              ))}
            </div>
          </FadeInSection>
        </div>
      </section>

      {/* ═══════ TRUST / SOCIAL PROOF ═══════ */}
      <section aria-label="Social proof" className="py-24 px-4">
        <div className="max-w-5xl mx-auto">
          <FadeInSection>
            <div className="text-center mb-16">
              <span className="text-[10px] font-display font-bold text-violet-400/50 tracking-[0.3em] uppercase block mb-3">
                Trust
              </span>
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight">
                {t("land_trust_title")}
              </h2>
              <p className="text-white/30 mt-4 max-w-2xl mx-auto text-sm">{t("land_trust_sub")}</p>
            </div>
          </FadeInSection>

          {/* Trust badges */}
          <FadeInSection delay={100}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-16">
              {[
                { icon: "🔒", label: t("land_trust_secure"), desc: t("land_trust_secure_desc"), color: "#0EA5E9" },
                { icon: "⚡", label: t("land_trust_realtime"), desc: t("land_trust_realtime_desc"), color: "#6366F1" },
                { icon: "🌍", label: t("land_trust_global"), desc: t("land_trust_global_desc"), color: "#34D399" },
                { icon: "🛡️", label: t("land_trust_risk"), desc: t("land_trust_risk_desc"), color: "#F59E0B" },
              ].map((b, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5 text-center hover:border-white/[0.1] transition-all duration-300 group"
                >
                  <div className="text-2xl sm:text-3xl mb-3 transition-transform duration-300 group-hover:scale-110">{b.icon}</div>
                  <div className="text-xs font-display font-bold text-white/80 mb-1">{b.label}</div>
                  <div className="text-[10px] text-white/30">{b.desc}</div>
                </div>
              ))}
            </div>
          </FadeInSection>

          {/* Testimonials */}
          <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4 md:grid md:grid-cols-3 md:overflow-visible md:snap-none md:pb-0 scrollbar-hide">
            <TestimonialCard
              quote={t("land_testimonial_1")}
              name="Alex K."
              role={t("land_testimonial_1_role")}
              accent="#0EA5E9"
            />
            <TestimonialCard
              quote={t("land_testimonial_2")}
              name="Mehmet Y."
              role={t("land_testimonial_2_role")}
              accent="#6366F1"
            />
            <TestimonialCard
              quote={t("land_testimonial_3")}
              name="Sarah L."
              role={t("land_testimonial_3_role")}
              accent="#7C3AED"
            />
          </div>
        </div>
      </section>

      {/* ═══════ PRICING PREVIEW ═══════ */}
      <section aria-label="Pricing" className="py-24 px-4" style={{ background: "rgba(255,255,255,0.008)" }}>
        <div className="max-w-5xl mx-auto">
          <FadeInSection>
            <div className="text-center mb-14">
              <span className="text-[10px] font-display font-bold text-amber-400/50 tracking-[0.3em] uppercase block mb-3">
                Pricing
              </span>
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight">
                Start Free. Scale When Ready.
              </h2>
              <p className="mt-4 text-white/30 max-w-2xl mx-auto text-sm leading-relaxed">
                No lock-in, no tricks. Upgrade or downgrade anytime.
              </p>
            </div>
          </FadeInSection>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
            <PricingCard
              name="Free"
              price="Free"
              desc="Perfect for learning the platform"
              features={[
                "Basic crypto indicators",
                "Support & resistance levels",
                "1-hour delayed signals",
                "Education hub access",
                "5 backtests/month",
              ]}
              cta="Get Started Free"
              href="/auth/register"
            />
            <PricingCard
              name="Pro"
              price="$39.99"
              desc="For active traders who need precision"
              features={[
                "All Free features",
                "Order Blocks & Breaker Blocks",
                "Elliott Wave auto-count",
                "5-min delayed signals",
                "20 backtests/day",
                "AI Expert Chat",
              ]}
              cta="Start Pro Trial"
              href="/auth/register?plan=pro"
              highlighted
              badge="Most Popular"
            />
            <PricingCard
              name="Premium"
              price="$59.99"
              desc="Real-time signals for serious traders"
              features={[
                "All Pro features",
                "Real-time AI signals",
                "Bot trading automation",
                "50 backtests/day",
                "Priority support",
                "API access",
              ]}
              cta="Go Premium"
              href="/auth/register?plan=premium"
            />
          </div>

          <FadeInSection delay={200}>
            <p className="text-center text-xs text-white/20 mt-6">
              All plans include a 7-day free trial. Cancel anytime.{" "}
              <Link href="/pricing" className="text-sky-400/60 hover:text-sky-400 transition-colors underline">
                See full comparison
              </Link>
            </p>
          </FadeInSection>
        </div>
      </section>

      {/* ═══════ FINAL CTA ═══════ */}
      <section aria-label="Call to action" className="relative py-24 px-4 overflow-hidden">
        {/* Background glow */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full opacity-[0.04]" style={{ background: "radial-gradient(circle, #6366F1, transparent 70%)" }} />
        </div>

        <FadeInSection>
          <div className="relative z-10 max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest bg-violet-500/10 text-violet-400 border border-violet-500/20 font-display mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
              Join the community
            </div>
            <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight mb-5">
              {t("land_cta_title")}
            </h2>
            <p className="text-white/30 mb-10 text-base max-w-xl mx-auto leading-relaxed">
              {t("land_cta_sub")}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/auth">
                <button className="group px-10 py-4 bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white font-bold rounded-xl transition-all text-sm font-display hover:scale-105 shadow-lg shadow-indigo-500/20">
                  {t("land_cta_start")}
                  <span className="inline-block ml-2 transition-transform group-hover:translate-x-0.5">&rarr;</span>
                </button>
              </Link>
              <Link href="/pricing">
                <button className="px-10 py-4 border border-white/[0.08] hover:border-white/[0.16] text-white/70 hover:text-white/90 font-medium rounded-xl transition-all text-sm font-display hover:bg-white/[0.03]">
                  {t("land_cta_pricing")}
                </button>
              </Link>
            </div>
            {/* Social follow row */}
            <div className="mt-10 flex items-center justify-center gap-4">
              <span className="text-xs text-white/20">Follow for signals:</span>
              {[
                { href: "https://x.com/u2algo", label: "X", color: "hover:text-sky-400" },
                { href: "https://instagram.com/u2algo", label: "Instagram", color: "hover:text-pink-400" },
                { href: "https://facebook.com/u2algo", label: "Facebook", color: "hover:text-indigo-400" },
              ].map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`text-xs font-medium text-white/25 ${s.color} transition-colors`}
                >
                  {s.label}
                </a>
              ))}
            </div>
          </div>
        </FadeInSection>
      </section>

      <Footer />

      {/* Mobile sticky CTA */}
      {pastHero && (
        <div
          className="fixed bottom-0 left-0 right-0 sm:hidden z-40 backdrop-blur-2xl border-t border-white/[0.06] px-4 py-3"
          style={{ backgroundColor: "rgba(5, 5, 16, 0.92)", paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <Link href="/auth" className="block">
            <button className="w-full px-6 py-3 bg-gradient-to-r from-sky-500 to-indigo-500 text-white font-bold rounded-xl transition-all text-sm font-display">
              {t("land_cta_start")} &rarr;
            </button>
          </Link>
        </div>
      )}
    </div>
  );
}
