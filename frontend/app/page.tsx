"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/Button";

/* ------------------------------------------------------------------ */
/*  FadeInSection — Intersection Observer fade+slide on scroll          */
/* ------------------------------------------------------------------ */

function FadeInSection({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Respect reduced-motion preference
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } },
      { threshold: 0.1 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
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
    if (!numericMatch) return; // non-numeric values like "24/7" show immediately

    const target = parseInt(numericMatch[1], 10);
    const suffix = value.slice(numericMatch[0].length); // captures "+" etc.

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated.current) {
          hasAnimated.current = true;
          const duration = 1200;
          const start = performance.now();

          const tick = (now: number) => {
            const elapsed = now - start;
            const progress = Math.min(elapsed / duration, 1);
            // ease-out cubic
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
      <div className="text-3xl sm:text-4xl font-bold text-white font-space">{display}</div>
      <div className="text-xs sm:text-sm text-slate-400 mt-1">{label}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Feature card with hover glow                                        */
/* ------------------------------------------------------------------ */

function FeatureCard({ icon, title, desc, color }: { icon: string; title: string; desc: string; color: string }) {
  return (
    <div className="group relative rounded-2xl border border-white/5 bg-slate-900/60 backdrop-blur-xl p-6 hover:border-cyan-500/20 hover:bg-slate-800/60 transition-all duration-300 hover:scale-[1.02]">
      {/* Hover glow effect */}
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-cyan-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
      <div className="relative">
        <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center text-2xl mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
          {icon}
        </div>
        <h3 className="text-lg font-bold text-white mb-2">{title}</h3>
        <p className="text-sm text-slate-400 leading-relaxed">{desc}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Hero Agent Pulse — 5 nodes showing live analysis                    */
/* ------------------------------------------------------------------ */

function AgentPulse() {
  const agents = [
    { name: "Trend", color: "bg-cyan-500", delay: "0s" },
    { name: "SMC", color: "bg-violet-500", delay: "0.3s" },
    { name: "Elliott", color: "bg-emerald-500", delay: "0.6s" },
    { name: "Risk", color: "bg-amber-500", delay: "0.9s" },
    { name: "Signal", color: "bg-rose-500", delay: "1.2s" },
  ];

  return (
    <div className="flex items-center justify-center gap-3 sm:gap-4 mt-8">
      {agents.map((agent) => (
        <div key={agent.name} className="flex flex-col items-center gap-1.5">
          <div className="relative">
            <div
              className={`w-3 h-3 sm:w-4 sm:h-4 rounded-full ${agent.color} animate-pulse`}
              style={{ animationDelay: agent.delay }}
            />
            <div
              className={`absolute inset-0 rounded-full ${agent.color} opacity-30 animate-ping`}
              style={{ animationDelay: agent.delay, animationDuration: "2s" }}
            />
          </div>
          <span className="text-[9px] sm:text-[10px] text-slate-500 font-medium uppercase tracking-wider">
            {agent.name}
          </span>
        </div>
      ))}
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

  // Show sticky mobile CTA once user scrolls past hero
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
    {
      icon: "🤖",
      title: t("land_feat_swarm"),
      desc: t("land_feat_swarm_desc"),
      color: "from-cyan-500/20 to-blue-500/20",
    },
    {
      icon: "📊",
      title: t("land_feat_smc"),
      desc: t("land_feat_smc_desc"),
      color: "from-violet-500/20 to-purple-500/20",
    },
    {
      icon: "🌊",
      title: t("land_feat_elliott"),
      desc: t("land_feat_elliott_desc"),
      color: "from-emerald-500/20 to-teal-500/20",
    },
    {
      icon: "🎯",
      title: t("land_feat_backtest"),
      desc: t("land_feat_backtest_desc"),
      color: "from-amber-500/20 to-orange-500/20",
    },
    {
      icon: "🎓",
      title: t("land_feat_edu"),
      desc: t("land_feat_edu_desc"),
      color: "from-pink-500/20 to-rose-500/20",
    },
    {
      icon: "⚡",
      title: t("land_feat_chat"),
      desc: t("land_feat_chat_desc"),
      color: "from-red-500/20 to-orange-500/20",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      {/* Hero */}
      <section ref={heroRef} className="relative flex flex-col items-center justify-center px-4 pt-20 pb-16 sm:pt-28 sm:pb-24 overflow-hidden">
        {/* Glow bg */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[300px] h-[300px] sm:w-[600px] sm:h-[600px] bg-cyan-500/10 rounded-full blur-[80px] sm:blur-[120px] pointer-events-none" />
        <div className="absolute top-20 right-1/4 w-[200px] h-[200px] sm:w-[300px] sm:h-[300px] bg-violet-500/8 rounded-full blur-[60px] sm:blur-[100px] pointer-events-none" />

        <div className="relative z-10 text-center max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-cyan-500/20 bg-cyan-500/5 text-cyan-400 text-xs font-semibold mb-6">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            {t("land_badge")}
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold font-space leading-tight">
            <span className="text-white">{t("land_hero_1")}</span>
            <br />
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500">
              {t("land_hero_2")}
            </span>
          </h1>

          <p className="mt-6 text-lg sm:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed">
            {t("land_subtitle")}
          </p>

          {/* Agent pulse animation */}
          <AgentPulse />

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/auth">
              <Button variant="primary" size="lg" className="hover:scale-105 transition-transform">
                {t("land_cta_start")}
              </Button>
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
      <section className="py-12 border-y border-white/5 bg-slate-900/30">
        <div className="max-w-5xl mx-auto px-4 grid grid-cols-2 sm:grid-cols-4 gap-8">
          <AnimatedStat value="5" label={t("land_stat_agents")} />
          <AnimatedStat value="15+" label={t("land_stat_indicators")} />
          <AnimatedStat value="24/7" label={t("land_stat_analysis")} />
          <AnimatedStat value="6" label={t("land_stat_languages")} />
        </div>
      </section>

      {/* Features */}
      <section aria-label="Features" className="py-20 px-4">
        <FadeInSection>
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-14">
              <h2 className="text-3xl sm:text-4xl font-bold font-space text-white">
                {t("land_features_title")}
              </h2>
              <p className="mt-4 text-slate-400 max-w-2xl mx-auto">
                {t("land_features_sub")}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {features.map((f, i) => (
                <FeatureCard key={i} {...f} />
              ))}
            </div>
          </div>
        </FadeInSection>
      </section>

      {/* How It Works */}
      <section aria-label="How it works" className="py-20 px-4 bg-slate-900/30 border-y border-white/5">
        <FadeInSection>
          <div className="max-w-5xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-bold font-space text-white text-center mb-14">
              {t("land_how_title")}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 relative">
              {/* Connector line (desktop only) */}
              <div className="hidden sm:block absolute top-10 left-[20%] right-[20%] h-0.5 bg-gradient-to-r from-cyan-500/30 via-blue-500/30 to-violet-500/30" aria-hidden="true" />
              {[
                { step: "01", icon: "📝", title: t("land_how_1"), desc: t("land_how_1_desc") },
                { step: "02", icon: "🤖", title: t("land_how_2"), desc: t("land_how_2_desc") },
                { step: "03", icon: "🎯", title: t("land_how_3"), desc: t("land_how_3_desc") },
              ].map((s, i) => (
                <div key={i} className="text-center relative">
                  <div className="text-5xl mb-4 relative z-10">{s.icon}</div>
                  <div className="text-xs text-cyan-400 font-bold mb-2 tracking-wider">{t("land_step")} {s.step}</div>
                  <h3 className="text-lg font-bold text-white mb-2">{s.title}</h3>
                  <p className="text-sm text-slate-400">{s.desc}</p>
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
            <h2 className="text-3xl sm:text-4xl font-bold font-space text-white text-center mb-4">
              {t("land_trust_title")}
            </h2>
            <p className="text-slate-400 text-center mb-14 max-w-2xl mx-auto">
              {t("land_trust_sub")}
            </p>

            {/* Trust badges */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-14">
              {[
                { icon: "🔒", label: t("land_trust_secure"), desc: t("land_trust_secure_desc") },
                { icon: "⚡", label: t("land_trust_realtime"), desc: t("land_trust_realtime_desc") },
                { icon: "🌍", label: t("land_trust_global"), desc: t("land_trust_global_desc") },
                { icon: "🛡️", label: t("land_trust_risk"), desc: t("land_trust_risk_desc") },
              ].map((b, i) => (
                <div key={i} className="rounded-xl border border-white/5 bg-slate-900/60 backdrop-blur-xl p-4 sm:p-5 text-center hover:border-cyan-500/20 transition-all duration-300">
                  <div className="text-2xl sm:text-3xl mb-2 sm:mb-3">{b.icon}</div>
                  <div className="text-xs sm:text-sm font-bold text-white mb-1">{b.label}</div>
                  <div className="text-[10px] sm:text-xs text-slate-500">{b.desc}</div>
                </div>
              ))}
            </div>

            {/* Testimonials — horizontal scroll on mobile, grid on md+ */}
            <div className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-4 md:grid md:grid-cols-3 md:overflow-visible md:snap-none md:pb-0 scrollbar-hide">
              {[
                {
                  quote: t("land_testimonial_1"),
                  name: "Alex K.",
                  role: t("land_testimonial_1_role"),
                  color: "from-cyan-500 to-blue-500",
                },
                {
                  quote: t("land_testimonial_2"),
                  name: "Mehmet Y.",
                  role: t("land_testimonial_2_role"),
                  color: "from-violet-500 to-purple-500",
                },
                {
                  quote: t("land_testimonial_3"),
                  name: "Sarah L.",
                  role: t("land_testimonial_3_role"),
                  color: "from-emerald-500 to-teal-500",
                },
              ].map((review, i) => (
                <div key={i} className="snap-center min-w-[85vw] sm:min-w-[70vw] md:min-w-0 rounded-2xl border border-white/5 bg-slate-900/60 backdrop-blur-xl p-6 hover:border-white/10 transition-all duration-300">
                  <div className="flex gap-1 mb-4">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <svg key={j} className="w-4 h-4 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                    ))}
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed mb-4">&ldquo;{review.quote}&rdquo;</p>
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${review.color} flex items-center justify-center text-xs font-bold text-white`}>
                      {review.name[0]}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">{review.name}</div>
                      <div className="text-xs text-slate-500">{review.role}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </FadeInSection>
      </section>

      {/* CTA */}
      <section aria-label="Call to action" className="py-20 px-4 border-t border-white/5">
        <FadeInSection>
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-3xl sm:text-4xl font-bold font-space text-white mb-6">
              {t("land_cta_title")}
            </h2>
            <p className="text-slate-400 mb-10 text-lg">
              {t("land_cta_sub")}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/auth">
                <Button variant="primary" size="lg" className="hover:scale-105 transition-transform text-base">
                  {t("land_cta_start")}
                </Button>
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

      {/* Sticky mobile CTA — visible after scrolling past hero */}
      {pastHero && (
        <div className="fixed bottom-0 left-0 right-0 sm:hidden z-40 bg-slate-900/80 backdrop-blur-xl border-t border-white/10 px-4 py-3" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
          <Link href="/auth" className="block">
            <Button variant="primary" size="lg" className="w-full">
              {t("land_cta_start")}
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}
