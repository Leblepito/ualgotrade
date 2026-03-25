"use client";

import { useEffect, useRef, useState } from "react";
import { Users, BarChart3, Target, Server } from "lucide-react";
import { ScrollReveal } from "@/components/shared/ScrollReveal";

/* ─── Stat definitions ───────────────────────────────── */
interface StatItem {
  icon: typeof Users;
  label: string;
  value: number;
  decimals: number;
  prefix: string;
  suffix: string;
  accentColor: string;
  glowColor: string;
}

const STATS: StatItem[] = [
  {
    icon: Users,
    label: "Active Traders",
    value: 12847,
    decimals: 0,
    prefix: "",
    suffix: "+",
    accentColor: "text-[#00f0ff]",
    glowColor: "rgba(0, 240, 255, 0.15)",
  },
  {
    icon: BarChart3,
    label: "Total Volume",
    value: 2.4,
    decimals: 1,
    prefix: "$",
    suffix: "B+",
    accentColor: "text-[#00ff88]",
    glowColor: "rgba(0, 255, 136, 0.15)",
  },
  {
    icon: Target,
    label: "Win Rate",
    value: 73.2,
    decimals: 1,
    prefix: "",
    suffix: "%",
    accentColor: "text-[#ffaa00]",
    glowColor: "rgba(255, 170, 0, 0.15)",
  },
  {
    icon: Server,
    label: "Uptime",
    value: 99.97,
    decimals: 2,
    prefix: "",
    suffix: "%",
    accentColor: "text-[#00f0ff]",
    glowColor: "rgba(0, 240, 255, 0.15)",
  },
];

/* ─── Animated counter with decimal support ──────────── */
function StatCounter({
  value,
  decimals,
  prefix,
  suffix,
  className,
  duration = 2200,
}: {
  value: number;
  decimals: number;
  prefix: string;
  suffix: string;
  className?: string;
  duration?: number;
}) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated.current) {
          hasAnimated.current = true;
          const startTime = performance.now();

          const animate = (currentTime: number) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            /* Cubic ease-out for natural deceleration */
            const eased = 1 - Math.pow(1 - progress, 3);
            setCount(eased * value);

            if (progress < 1) {
              requestAnimationFrame(animate);
            } else {
              setCount(value);
            }
          };

          requestAnimationFrame(animate);
          observer.unobserve(el);
        }
      },
      { threshold: 0.5 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [value, duration]);

  /* Format: integers get toLocaleString, decimals get toFixed */
  const formatted =
    decimals === 0
      ? Math.floor(count).toLocaleString()
      : count.toFixed(decimals);

  return (
    <span ref={ref} className={`font-mono-nums ${className ?? ""}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

/* ─── Individual stat card ───────────────────────────── */
function StatCard({ stat, delay }: { stat: StatItem; delay: number }) {
  const Icon = stat.icon;

  return (
    <ScrollReveal delay={delay}>
      <div className="group relative flex flex-col items-center gap-3 px-6 py-6 sm:py-8 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:border-white/[0.12] transition-all duration-300">
        {/* Glow on hover */}
        <div
          className="absolute top-4 left-1/2 -translate-x-1/2 w-16 h-16 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-2xl pointer-events-none"
          style={{ background: stat.glowColor }}
          aria-hidden="true"
        />

        {/* Icon container */}
        <div
          className={`relative flex items-center justify-center w-10 h-10 rounded-lg bg-white/[0.04] border border-white/[0.06] ${stat.accentColor}`}
        >
          <Icon className="w-5 h-5" strokeWidth={1.5} />
        </div>

        {/* Animated number */}
        <StatCounter
          value={stat.value}
          decimals={stat.decimals}
          prefix={stat.prefix}
          suffix={stat.suffix}
          duration={2200}
          className={`text-2xl sm:text-3xl font-bold ${stat.accentColor}`}
        />

        {/* Label */}
        <span className="text-xs sm:text-sm text-slate-400 font-medium tracking-wide">
          {stat.label}
        </span>
      </div>
    </ScrollReveal>
  );
}

/* ═══════════════════════════════════════════════════════
   LiveStatsBanner — animated platform statistics strip
   ═══════════════════════════════════════════════════════ */
export function LiveStatsBanner() {
  return (
    <section className="relative py-12 sm:py-16 px-4 overflow-hidden">
      {/* Top gradient separator */}
      <div
        className="absolute top-0 left-0 right-0 h-px"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, rgba(0,240,255,0.1) 30%, rgba(0,128,255,0.1) 70%, transparent 100%)",
        }}
        aria-hidden="true"
      />

      {/* Bottom gradient separator */}
      <div
        className="absolute bottom-0 left-0 right-0 h-px"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, rgba(0,240,255,0.2) 30%, rgba(0,128,255,0.2) 70%, transparent 100%)",
        }}
        aria-hidden="true"
      />

      <div className="mx-auto max-w-5xl">
        {/* Responsive grid: 2x2 mobile, 4-col desktop */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {STATS.map((stat, i) => (
            <StatCard key={stat.label} stat={stat} delay={i * 120} />
          ))}
        </div>
      </div>
    </section>
  );
}
