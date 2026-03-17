"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/layout/Navbar";
const Footer = dynamic(() => import("@/components/Footer").then(m => m.Footer), { ssr: true });
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/Button";

/* ------------------------------------------------------------------ */
/*  FadeInSection — Intersection Observer fade+slide on scroll          */
/* ------------------------------------------------------------------ */

const REDUCED_MOTION =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function FadeInSection({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const [visible, setVisible] = useState(REDUCED_MOTION);

  const observeRef = useCallback((node: HTMLDivElement | null) => {
    if (!node || REDUCED_MOTION) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } },
      { threshold: 0.1 },
    );
    observer.observe(node);
  }, []);

  return (
    <div
      ref={observeRef}
      className={`transition-all duration-700 ease-out ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"} ${className}`}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Animated stat counter with Intersection Observer                    */
/* ------------------------------------------------------------------ */

function AnimatedStat({ value, label }: { value: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [display, setDisplay] = useState(value);
  const hasAnimated = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const numericMatch = value.match(/^(\d+)/);
    if (!numericMatch) return;

    const target = parseInt(numericMatch[1], 10);
    const suffix = value.slice(numericMatch[0].length);

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated.current) {
          hasAnimated.current = true;
          const duration = 1200;
          const start = performance.now();

          const tick = (now: number) => {
            const elapsed = now - start;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            const current = Math.round(target * eased);
            setDisplay(`${current}${suffix}`);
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
      <div className="text-3xl sm:text-4xl font-bold text-[#00f0ff] font-mono-nums animate-count-up">{display}</div>
      <div className="text-[10px] sm:text-xs text-[var(--u2-text-muted)] mt-1 uppercase tracking-widest font-display">{label}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Feature card with hover glow                                        */
/* ------------------------------------------------------------------ */

function FeatureCard({ icon, title, desc, color }: { icon: string; title: string; desc: string; color: string }) {
  return (
    <div className="group relative rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] p-6 hover:border-[#00f0ff]/20 transition-all duration-300 hover:scale-[1.02]">
      <div className="absolute inset-0 rounded-lg bg-gradient-to-br from-[#00f0ff]/[0.03] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
      <div className="relative">
        <div className={`w-12 h-12 rounded-lg bg-gradient-to-br ${color} flex items-center justify-center text-2xl mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
          {icon}
        </div>
        <h3 className="text-base font-bold text-[var(--u2-text-primary)] mb-2 font-display">{title}</h3>
        <p className="text-xs text-[var(--u2-text-muted)] leading-relaxed">{desc}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Hero Agent Pulse — 5 nodes showing live analysis                    */
/* ------------------------------------------------------------------ */

function AgentPulse() {
  const agents = [
    { name: "Trend", color: "bg-[#00f0ff]", delay: "0s" },
    { name: "SMC", color: "bg-purple-500", delay: "0.3s" },
    { name: "Elliott", color: "bg-[#00ff88]", delay: "0.6s" },
    { name: "Risk", color: "bg-[#ffaa00]", delay: "0.9s" },
    { name: "Signal", color: "bg-[#ff3366]", delay: "1.2s" },
  ];

  return (
    <div className="flex items-center justify-center gap-3 sm:gap-4 mt-8" aria-label="AI agent status indicators" role="status">
      {agents.map((agent) => (
        <div key={agent.name} className="flex flex-col items-center gap-1.5">
          <div className="relative">
            <div
              className={`w-3 h-3 sm:w-4 sm:h-4 rounded-full ${agent.color} animate-live-dot`}
              style={{ animationDelay: agent.delay }}
            />
            <div
              className={`absolute inset-0 rounded-full ${agent.color} opacity-30 animate-ping`}
              style={{ animationDelay: agent.delay, animationDuration: "2s" }}
            />
          </div>
          <span className="text-[9px] sm:text-[10px] text-[var(--u2-text-muted)] font-bold uppercase tracking-widest font-display">
            {agent.name}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Animated Mock Trading Chart — decorative SVG candlestick chart      */
/* ------------------------------------------------------------------ */

function AnimatedTradingChart() {
  const candles = [
    { x: 40,  open: 120, close: 80,  high: 70,  low: 130, green: true },
    { x: 100, open: 85,  close: 110, high: 65,  low: 120, green: false },
    { x: 160, open: 105, close: 70,  high: 55,  low: 115, green: true },
    { x: 220, open: 75,  close: 95,  high: 50,  low: 105, green: false },
    { x: 280, open: 90,  close: 55,  high: 40,  low: 100, green: true },
    { x: 340, open: 60,  close: 45,  high: 30,  low: 70,  green: true },
    { x: 400, open: 50,  close: 35,  high: 20,  low: 60,  green: true },
  ];

  const maLine = candles.map((c) => {
    const mid = (c.open + c.close) / 2;
    return `${c.x},${mid}`;
  }).join(" ");

  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden" aria-hidden="true">
      <svg
        viewBox="0 0 440 180"
        className="w-full max-w-2xl h-auto opacity-[0.12]"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id="maGlow" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#00f0ff" stopOpacity="0" />
            <stop offset="20%" stopColor="#00f0ff" stopOpacity="1" />
            <stop offset="80%" stopColor="#00f0ff" stopOpacity="1" />
            <stop offset="100%" stopColor="#00f0ff" stopOpacity="0" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Candlesticks */}
        {candles.map((c, i) => {
          const bodyTop = Math.min(c.open, c.close);
          const bodyHeight = Math.abs(c.open - c.close);
          const color = c.green ? "#00f0ff" : "#ff3366";
          return (
            <g key={i} className="animate-fade-in-up" style={{ animationDelay: `${i * 0.15}s`, animationFillMode: "both" }}>
              {/* Wick */}
              <line
                x1={c.x} y1={c.high} x2={c.x} y2={c.low}
                stroke={color} strokeWidth="1.5" opacity="0.6"
              />
              {/* Body */}
              <rect
                x={c.x - 12} y={bodyTop} width="24" height={Math.max(bodyHeight, 2)}
                fill={c.green ? color : "transparent"}
                stroke={color} strokeWidth="1.5"
                rx="1"
              />
            </g>
          );
        })}

        {/* Glowing moving average line */}
        <polyline
          points={maLine}
          fill="none"
          stroke="url(#maGlow)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          filter="url(#glow)"
          className="animate-draw-line"
          style={{
            strokeDasharray: 600,
            strokeDashoffset: 600,
            animation: "drawLine 2s ease-out 0.5s forwards",
          }}
        />
      </svg>

      {/* Inline keyframes for the draw-line animation */}
      <style>{`
        @keyframes drawLine {
          to { stroke-dashoffset: 0; }
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in-up {
          animation: fadeInUp 0.6s ease-out;
        }
      `}</style>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Landing Page                                                        */
/* ------------------------------------------------------------------ */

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
    { icon: "🤖", title: t("land_feat_swarm"), desc: t("land_feat_swarm_desc"), color: "from-[#00f0ff]/20 to-blue-500/20" },
    { icon: "📊", title: t("land_feat_smc"), desc: t("land_feat_smc_desc"), color: "from-purple-500/20 to-purple-600/20" },
    { icon: "🌊", title: t("land_feat_elliott"), desc: t("land_feat_elliott_desc"), color: "from-[#00ff88]/20 to-teal-500/20" },
    { icon: "🎯", title: t("land_feat_backtest"), desc: t("land_feat_backtest_desc"), color: "from-[#ffaa00]/20 to-orange-500/20" },
    { icon: "🎓", title: t("land_feat_edu"), desc: t("land_feat_edu_desc"), color: "from-pink-500/20 to-[#ff3366]/20" },
    { icon: "⚡", title: t("land_feat_chat"), desc: t("land_feat_chat_desc"), color: "from-red-500/20 to-orange-500/20" },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--u2-surface-base)] bot-grid-bg">
      <Navbar />

      {/* Hero */}
      <section ref={heroRef} className="relative flex flex-col items-center justify-center px-4 pt-20 pb-16 sm:pt-28 sm:pb-24 overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[300px] h-[300px] sm:w-[600px] sm:h-[600px] bg-[#00f0ff]/10 rounded-full blur-[80px] sm:blur-[120px] pointer-events-none" />
        <div className="absolute top-20 right-1/4 w-[200px] h-[200px] sm:w-[300px] sm:h-[300px] bg-purple-500/8 rounded-full blur-[60px] sm:blur-[100px] pointer-events-none" />

        {/* Animated mock trading chart background */}
        <AnimatedTradingChart />

        <div className="relative z-10 text-center max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-sm border border-[#00f0ff]/20 bg-[#00f0ff]/[0.05] text-[#00f0ff] text-[10px] font-bold mb-6 uppercase tracking-widest font-display">
            <span className="w-2 h-2 rounded-full bg-[#00f0ff] animate-live-dot" />
            {t("land_badge")}
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold font-display leading-tight">
            <span className="text-[var(--u2-text-primary)]">{t("land_hero_1")}</span>
            <br />
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-[#00f0ff] via-blue-500 to-purple-500">
              {t("land_hero_2")}
            </span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-[var(--u2-text-muted)] max-w-2xl mx-auto leading-relaxed">
            {t("land_subtitle")}
          </p>

          <AgentPulse />

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/auth">
              <button className="px-8 py-3.5 bg-[#00f0ff] hover:bg-[#00d4e0] text-black font-bold rounded-lg transition-all text-sm font-display hover:scale-105">
                {t("land_cta_start")}
              </button>
            </Link>
            <Link href="/indicators">
              <Button variant="secondary" size="lg">
                {t("land_cta_demo")}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-12 border-y border-[var(--u2-border-subtle)]" style={{ backgroundColor: "color-mix(in srgb, var(--u2-surface-raised) 50%, transparent)" }}>
        <div className="max-w-5xl mx-auto px-4 grid grid-cols-2 sm:grid-cols-4 gap-8">
          <AnimatedStat value="5" label={t("land_stat_agents")} />
          <AnimatedStat value="50+" label={t("land_stat_indicators")} />
          <AnimatedStat value="24/7" label={t("land_stat_analysis")} />
          <AnimatedStat value="6" label={t("land_stat_languages")} />
        </div>
      </section>

      {/* Features */}
      <section aria-label="Features" className="py-20 px-4">
        <FadeInSection>
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-14">
              <h2 className="text-3xl sm:text-4xl font-bold font-display text-[var(--u2-text-primary)]">
                {t("land_features_title")}
              </h2>
              <p className="mt-4 text-[var(--u2-text-muted)] max-w-2xl mx-auto text-sm">
                {t("land_features_sub")}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {features.map((f, i) => (
                <FeatureCard key={i} {...f} />
              ))}
            </div>
          </div>
        </FadeInSection>
      </section>

      {/* Trusted By */}
      <section aria-label="Trusted by" className="py-8 border-y border-[var(--u2-border-subtle)]">
        <div className="max-w-5xl mx-auto px-4 flex items-center justify-center">
          <p className="text-xs sm:text-sm text-[var(--u2-text-secondary)] font-display tracking-wide text-center">
            <span className="text-[var(--u2-text-muted)]">Built for</span>{" "}
            <span className="font-bold text-[#F0B90B]">Binance</span>
            <span className="mx-3 text-[var(--u2-border-subtle)]">&bull;</span>
            <span className="text-[var(--u2-text-muted)]">Powered by</span>{" "}
            <span className="font-bold text-[#00f0ff]">Claude AI</span>
            <span className="mx-3 text-[var(--u2-border-subtle)]">&bull;</span>
            <span className="font-bold text-[#00ff88]">Real-time Analysis</span>
          </p>
        </div>
      </section>

      {/* How It Works */}
      <section aria-label="How it works" className="py-20 px-4 border-y border-[var(--u2-border-subtle)]" style={{ backgroundColor: "color-mix(in srgb, var(--u2-surface-raised) 50%, transparent)" }}>
        <FadeInSection>
          <div className="max-w-5xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-bold font-display text-[var(--u2-text-primary)] text-center mb-14">
              {t("land_how_title")}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 relative">
              <div className="hidden sm:block absolute top-10 left-[20%] right-[20%] h-0.5 bg-gradient-to-r from-[#00f0ff]/30 via-blue-500/30 to-purple-500/30" aria-hidden="true" />
              {[
                { step: "01", icon: "📝", title: t("land_how_1"), desc: t("land_how_1_desc") },
                { step: "02", icon: "🤖", title: t("land_how_2"), desc: t("land_how_2_desc") },
                { step: "03", icon: "🎯", title: t("land_how_3"), desc: t("land_how_3_desc") },
              ].map((s, i) => (
                <div key={i} className="text-center relative">
                  <div className="text-5xl mb-4 relative z-10">{s.icon}</div>
                  <div className="text-[10px] text-[#00f0ff] font-bold mb-2 tracking-widest uppercase font-display">{t("land_step")} {s.step}</div>
                  <h3 className="text-base font-bold text-[var(--u2-text-primary)] mb-2 font-display">{s.title}</h3>
                  <p className="text-xs text-[var(--u2-text-muted)]">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </FadeInSection>
      </section>

      {/* Social Proof / Trust */}
      <section aria-label="Social proof" className="py-20 px-4">
        <FadeInSection>
          <div className="max-w-5xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-bold font-display text-[var(--u2-text-primary)] text-center mb-4">
              {t("land_trust_title")}
            </h2>
            <p className="text-[var(--u2-text-muted)] text-center mb-14 max-w-2xl mx-auto text-sm">
              {t("land_trust_sub")}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-14">
              {[
                { icon: "🔒", label: t("land_trust_secure"), desc: t("land_trust_secure_desc") },
                { icon: "⚡", label: t("land_trust_realtime"), desc: t("land_trust_realtime_desc") },
                { icon: "🌍", label: t("land_trust_global"), desc: t("land_trust_global_desc") },
                { icon: "🛡️", label: t("land_trust_risk"), desc: t("land_trust_risk_desc") },
              ].map((b, i) => (
                <div key={i} className="rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] p-4 sm:p-5 text-center hover:border-[#00f0ff]/20 transition-all duration-300">
                  <div className="text-2xl sm:text-3xl mb-2 sm:mb-3">{b.icon}</div>
                  <div className="text-xs font-bold text-[var(--u2-text-primary)] mb-1 font-display">{b.label}</div>
                  <div className="text-[10px] text-[var(--u2-text-muted)]">{b.desc}</div>
                </div>
              ))}
            </div>

            <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4 md:grid md:grid-cols-3 md:overflow-visible md:snap-none md:pb-0 scrollbar-hide">
              {[
                { quote: t("land_testimonial_1"), name: "Alex K.", role: t("land_testimonial_1_role"), color: "from-[#00f0ff] to-blue-500" },
                { quote: t("land_testimonial_2"), name: "Mehmet Y.", role: t("land_testimonial_2_role"), color: "from-purple-500 to-purple-600" },
                { quote: t("land_testimonial_3"), name: "Sarah L.", role: t("land_testimonial_3_role"), color: "from-[#00ff88] to-teal-500" },
              ].map((review, i) => (
                <div key={i} className="snap-center min-w-[85vw] sm:min-w-[70vw] md:min-w-0 rounded-lg border border-[var(--u2-border-subtle)] bg-[var(--u2-surface-raised)] p-6 hover:border-[var(--u2-text-primary)]/[0.1] transition-all duration-300">
                  <div className="flex gap-1 mb-4">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <svg key={j} className="w-4 h-4 text-[#ffaa00]" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                    ))}
                  </div>
                  <p className="text-xs text-[var(--u2-text-secondary)] leading-relaxed mb-4">&ldquo;{review.quote}&rdquo;</p>
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${review.color} flex items-center justify-center text-xs font-bold text-black`}>
                      {review.name[0]}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[var(--u2-text-primary)] font-display">{review.name}</div>
                      <div className="text-[10px] text-[var(--u2-text-muted)]">{review.role}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </FadeInSection>
      </section>

      {/* CTA */}
      <section aria-label="Call to action" className="py-20 px-4 border-t border-[var(--u2-border-subtle)]">
        <FadeInSection>
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-3xl sm:text-4xl font-bold font-display text-[var(--u2-text-primary)] mb-6">
              {t("land_cta_title")}
            </h2>
            <p className="text-[var(--u2-text-muted)] mb-10 text-base">
              {t("land_cta_sub")}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/auth">
                <button className="px-8 py-3.5 bg-[#00f0ff] hover:bg-[#00d4e0] text-black font-bold rounded-lg transition-all text-sm font-display hover:scale-105">
                  {t("land_cta_start")}
                </button>
              </Link>
              <Link href="/pricing">
                <Button variant="secondary" size="lg" className="text-base">
                  {t("land_cta_pricing")}
                </Button>
              </Link>
            </div>
          </div>
        </FadeInSection>
      </section>

      <Footer />

      {pastHero && (
        <div
          className="fixed bottom-0 left-0 right-0 sm:hidden z-40 backdrop-blur-xl border-t border-[var(--u2-border-subtle)] px-4 py-3"
          style={{ backgroundColor: "color-mix(in srgb, var(--u2-surface-base) 90%, transparent)", paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <Link href="/auth" className="block">
            <button className="w-full px-6 py-3 bg-[#00f0ff] hover:bg-[#00d4e0] text-black font-bold rounded-lg transition-all text-sm font-display">
              {t("land_cta_start")}
            </button>
          </Link>
        </div>
      )}
    </div>
  );
}
