"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { ScrollReveal } from "@/components/shared/ScrollReveal";
import {
  TrendingUp,
  BarChart3,
  Target,
  Zap,
  Globe,
  Users,
  Play,
  ArrowRight,
} from "lucide-react";
import { SHOWCASE_VIDEOS } from "@/lib/config/video-content";

/* ═══════════════════════════════════════════════════════════
   Constants
   ═══════════════════════════════════════════════════════════ */

const KPI_DATA = [
  { label: "Active Users", value: "12.4K", icon: Users, color: "text-[#00f0ff]" },
  { label: "Total Volume", value: "$1.2B", icon: BarChart3, color: "text-[#00ff88]" },
  { label: "Signals/Day", value: "850+", icon: Zap, color: "text-[#ffaa00]" },
  { label: "Avg. Win Rate", value: "68.4%", icon: Target, color: "text-purple-400" },
] as const;

const STRATEGIES = [
  {
    name: "Elliott Wave Pro",
    winRate: 72,
    pnl: "+184%",
    description: "Advanced trend-following using fractal geometry.",
    sparkline: [10, 18, 14, 22, 28, 24, 35, 32, 40, 38, 45, 52],
  },
  {
    name: "SMC Liquidity",
    winRate: 68,
    pnl: "+156%",
    description: "Finding institutional zones and liquidity gaps.",
    sparkline: [8, 12, 10, 16, 14, 20, 18, 25, 22, 30, 28, 35],
  },
  {
    name: "Swarm Scalper",
    winRate: 75,
    pnl: "+210%",
    description: "Multi-agent consensus for fast intraday moves.",
    sparkline: [5, 9, 7, 13, 11, 15, 18, 16, 22, 20, 26, 30],
  },
] as const;

const GROWTH_CHART_DATA = [
  { month: "Jan", value: 10 },
  { month: "Feb", value: 12 },
  { month: "Mar", value: 11 },
  { month: "Apr", value: 15 },
  { month: "May", value: 18 },
  { month: "Jun", value: 16 },
  { month: "Jul", value: 22 },
  { month: "Aug", value: 28 },
  { month: "Sep", value: 24 },
  { month: "Oct", value: 35 },
  { month: "Nov", value: 42 },
  { month: "Dec", value: 58 },
] as const;

/* Equity curve data points — 12 months */
const EQUITY_POINTS = [
  10000, 11200, 12100, 11700, 13500, 16400, 15600, 18400, 21600, 24000, 32800,
  44200,
];

/* ═══════════════════════════════════════════════════════════
   Hook: useCountUp
   ═══════════════════════════════════════════════════════════ */
function useCountUp(end: number, duration: number = 2000) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let startTime: number | null = null;
    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      setCount(Math.floor(progress * end));
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [end, duration]);
  return count;
}

/* ═══════════════════════════════════════════════════════════
   Sub-components
   ═══════════════════════════════════════════════════════════ */

/* ─── Mini Sparkline ─── */
function Sparkline({ data, color, index }: { data: readonly number[]; color: string; index: number }) {
  const w = 120;
  const h = 40;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;

  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - ((v - min) / range) * (h - 6) - 3;
      return `${x},${y}`;
    })
    .join(" ");

  const gradientId = `spark-${index}-${color.replace("#", "")}`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-10">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.3} />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polygon
        points={`0,${h} ${pts} ${w},${h}`}
        fill={`url(#${gradientId})`}
      />
    </svg>
  );
}

/* ─── Video Card ─── */
function VideoCard({ video }: { video: any }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="group relative overflow-hidden rounded-2xl bg-white/[0.03] border border-white/[0.06] backdrop-blur-md transition-all duration-500 hover:border-white/[0.12]">
      <div className="relative w-full" style={{ paddingBottom: "56.25%" }}>
        {!loaded && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80">
            <button
              onClick={() => setLoaded(true)}
              className="flex items-center justify-center w-16 h-16 rounded-full bg-white/[0.08] border border-white/[0.12] hover:bg-white/[0.15] transition-all duration-300 hover:scale-110"
            >
              <Play className="w-7 h-7 text-[#00f0ff] ml-1" />
            </button>
          </div>
        )}
        {loaded && (
          <iframe
            className="absolute inset-0 w-full h-full"
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        )}
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-mono text-[#00f0ff] uppercase tracking-widest bg-[#00f0ff]/10 px-2 py-0.5 rounded border border-[#00f0ff]/20">
            {video.tag || "Live Trading"}
          </span>
        </div>
        <h3 className="font-display text-sm font-semibold text-white group-hover:text-[#00f0ff] transition-colors">
          {video.title}
        </h3>
      </div>
    </div>
  );
}

/* ─── Big Equity Chart ─── */
function MainEquityChart() {
  const points = EQUITY_POINTS.map((v, i) => {
    const x = (i / (EQUITY_POINTS.length - 1)) * 100;
    const y = 100 - ((v - 10000) / (44200 - 10000)) * 100;
    return `${x},${y}`;
  }).join(" ");

  return (
    <div className="relative w-full h-64 bg-slate-900/40 rounded-xl border border-white/5 p-4 overflow-hidden">
      <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <linearGradient id="mainCurveGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#00f0ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`M 0,100 ${points} L 100,100 Z`} fill="url(#mainCurveGrad)" />
        <polyline points={points} fill="none" stroke="#00f0ff" strokeWidth="0.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {/* Grid lines */}
      <div className="absolute inset-0 grid grid-cols-4 grid-rows-4 opacity-10 pointer-events-none">
        {Array.from({ length: 16 }).map((_, i) => <div key={i} className="border-t border-l border-white" />)}
      </div>
    </div>
  );
}

/* ================================================================== */
/*  Main Component                                                     */
/* ================================================================== */
export default function ShowcaseClient() {
  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#00f0ff]/20 selection:text-[#00f0ff]">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden pt-32 pb-20 lg:pt-48 lg:pb-32">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-[#00f0ff]/10 blur-[120px] rounded-full pointer-events-none opacity-50" />
        <div className="max-w-6xl mx-auto px-4 relative">
          <ScrollReveal>
            <div className="text-center">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-white/10 bg-white/5 backdrop-blur-md mb-8">
                <Globe className="w-4 h-4 text-[#00f0ff]" />
                <span className="text-xs font-mono font-medium text-slate-300 uppercase tracking-widest">Platform Performance</span>
              </div>
              <h1 className="font-display text-5xl md:text-7xl font-black tracking-tighter mb-6 bg-gradient-to-b from-white to-slate-400 bg-clip-text text-transparent leading-[1.1]">
                Real Results.<br />Real Data.
              </h1>
              <p className="text-slate-400 text-lg md:text-xl max-w-2xl mx-auto mb-12">
                Transparency is our core value. Explore the historical performance of u2Algo's 
                AI strategies and the community swarm consensus.
              </p>
            </div>
          </ScrollReveal>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-8">
            {KPI_DATA.map((kpi, i) => (
              <ScrollReveal key={kpi.label} delay={i * 100}>
                <div className="bg-white/[0.03] border border-white/[0.06] backdrop-blur-md p-6 rounded-2xl">
                  <div className="flex items-center gap-3 mb-2">
                    <kpi.icon className={`w-4 h-4 ${kpi.color}`} />
                    <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">{kpi.label}</span>
                  </div>
                  <div className="text-3xl font-black text-white tracking-tight">{kpi.value}</div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 2. EQUITY GROWTH SECTION */}
      <section className="px-4 py-24 bg-slate-900/20">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <ScrollReveal>
              <div>
                <h2 className="font-display text-3xl md:text-4xl font-bold text-white mb-6">Historical Equity Growth</h2>
                <p className="text-slate-400 mb-8 leading-relaxed">
                  Composite performance of all verified u2Algo strategies from January 2025. 
                  Calculated with 1% risk per trade and automatic fee deduction.
                </p>
                <div className="space-y-4">
                  {[
                    { label: "Net Profit", value: "+342.00%", color: "text-[#00ff88]" },
                    { label: "Max Drawdown", value: "-8.4%", color: "text-[#ff3366]" },
                    { label: "Profit Factor", value: "2.41", color: "text-[#00f0ff]" }
                  ].map(stat => (
                    <div key={stat.label} className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/5">
                      <span className="text-sm font-medium text-slate-300">{stat.label}</span>
                      <span className={`text-lg font-black font-mono-nums ${stat.color}`}>{stat.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </ScrollReveal>
            
            <ScrollReveal delay={200}>
              <MainEquityChart />
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* 3. STRATEGY SHOWCASE */}
      <section className="px-4 py-24">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="font-display text-3xl md:text-4xl font-bold text-white">Verified Strategies</h2>
            <p className="text-slate-400 mt-4">Top performing AI configurations this quarter.</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {STRATEGIES.map((strategy, index) => {
              const color = index === 0 ? "#00f0ff" : index === 1 ? "#ffaa00" : "#a855f7";
              return (
                <ScrollReveal key={strategy.name} delay={index * 150}>
                  <div className="bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:border-white/20 transition-all group">
                    <h3 className="font-display text-xl font-bold mb-2">{strategy.name}</h3>
                    <p className="text-sm text-slate-500 mb-6">{strategy.description}</p>
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <div className="text-xs text-slate-500 font-bold uppercase tracking-widest mb-1">Win Rate</div>
                        <div className="text-2xl font-black text-[#00ff88]">{strategy.winRate}%</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-slate-500 font-bold uppercase tracking-widest mb-1">PNL</div>
                        <div className="text-2xl font-black text-[#00f0ff]">{strategy.pnl}</div>
                      </div>
                    </div>
                    <div className="pt-4 border-t border-white/5">
                      <Sparkline data={strategy.sparkline} color={color} index={index} />
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. VIDEO SECTION */}
      {SHOWCASE_VIDEOS.length > 0 && (
        <section className="px-4 py-24 bg-slate-900/20">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="font-display text-3xl md:text-4xl font-bold text-white">See the AI in Action</h2>
              <p className="text-slate-400 mt-4">Live recording sessions and strategy walkthroughs.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {SHOWCASE_VIDEOS.map((v, i) => (
                <ScrollReveal key={i} delay={i * 150}>
                  <VideoCard video={v} />
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. CTA */}
      <section className="px-4 py-32 text-center relative overflow-hidden">
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[#00ff88]/5 blur-[100px] rounded-full pointer-events-none" />
        <ScrollReveal>
          <div className="max-w-3xl mx-auto relative">
            <h2 className="font-display text-4xl md:text-6xl font-black tracking-tighter mb-8 italic italic-glow">
              Your Performance, <br />
              <span className="bg-gradient-to-r from-[#00f0ff] to-[#00ff88] bg-clip-text text-transparent">Amplified.</span>
            </h2>
            <Link 
              href="/auth"
              className="group inline-flex items-center gap-3 bg-white text-black px-10 py-4 rounded-2xl font-bold text-lg hover:bg-[#00f0ff] hover:text-black transition-all shadow-[0_0_40px_rgba(255,255,255,0.1)] hover:shadow-[#00f0ff]/40"
            >
              Start Your Demo Account
              <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
            </Link>
            <p className="mt-8 text-xs text-slate-500 uppercase tracking-widest font-bold">No Credit Card Required</p>
          </div>
        </ScrollReveal>
      </section>
    </div>
  );
}
