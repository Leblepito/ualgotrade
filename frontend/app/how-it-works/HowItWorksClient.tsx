"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/layout/Navbar";
import { ScrollReveal } from "@/components/shared/ScrollReveal";
import { MeshGradient } from "@/components/shared/MeshGradient";
import {
  UserPlus,
  Link as LinkIcon,
  BrainCircuit,
  BarChart3,
  Rocket,
  ArrowRight,
  Check,
  Minus,
} from "lucide-react";

const Footer = dynamic(
  () => import("@/components/Footer").then((m) => m.Footer),
  { ssr: true },
);

/* ------------------------------------------------------------------ */
/*  Step Data                                                          */
/* ------------------------------------------------------------------ */

const STEPS = [
  {
    number: 1,
    title: "Sign Up",
    icon: UserPlus,
    color: "#00f0ff",
    gradient: "from-[#00f0ff] to-[#0080ff]",
    description:
      "Create your free account in 30 seconds. No credit card required. Start with $10,000 demo balance to practice risk-free.",
  },
  {
    number: 2,
    title: "Connect Exchange",
    icon: LinkIcon,
    color: "#00ff88",
    gradient: "from-[#00ff88] to-[#00c068]",
    description:
      "Link your Binance, OKX, or Bybit with read-only API keys. We never access your funds — trade-only permissions keep your assets safe.",
  },
  {
    number: 3,
    title: "Choose Strategy",
    icon: BrainCircuit,
    color: "#a855f7",
    gradient: "from-[#a855f7] to-[#7c3aed]",
    description:
      "Pick a proven strategy from the marketplace, or describe your idea in plain English and let AI generate one. No coding required.",
  },
  {
    number: 4,
    title: "Backtest",
    icon: BarChart3,
    color: "#ffaa00",
    gradient: "from-[#ffaa00] to-[#ff8800]",
    description:
      "See exactly how your strategy would have performed historically. Walk-forward validation with realistic slippage and commission modeling.",
  },
  {
    number: 5,
    title: "Deploy",
    icon: Rocket,
    color: "#ff3366",
    gradient: "from-[#ff3366] to-[#ff0044]",
    description:
      "Go live with paper trading or real funds. AI monitors your positions 24/7 with automatic risk management and kill-switch protection.",
  },
];

/* ------------------------------------------------------------------ */
/*  Comparison Data                                                    */
/* ------------------------------------------------------------------ */

const COMPARISON_ROWS = [
  {
    label: "Analysis Time",
    manual: "2-4 hours/day",
    u2algo: "Automated",
  },
  {
    label: "Signal Accuracy",
    manual: "Varies",
    u2algo: "5-agent consensus",
  },
  {
    label: "Risk Management",
    manual: "Inconsistent",
    u2algo: "Built-in kill switch",
  },
  {
    label: "Emotional Trading",
    manual: "High risk",
    u2algo: "Zero emotion",
  },
  {
    label: "24/7 Coverage",
    manual: "Impossible",
    u2algo: "Always on",
  },
  {
    label: "Backtesting",
    manual: "Complex setup",
    u2algo: "One-click",
  },
  {
    label: "Education",
    manual: "Self-taught",
    u2algo: "Interactive academy",
  },
  {
    label: "Cost",
    manual: "Free but risky",
    u2algo: "Free tier available",
  },
];

/* ------------------------------------------------------------------ */
/*  Screenshot Placeholder                                             */
/* ------------------------------------------------------------------ */

function ScreenshotPlaceholder({ color }: { color: string }) {
  return (
    <div
      className="relative w-full h-[200px] rounded-xl overflow-hidden border border-white/[0.06]"
      style={{
        background: `linear-gradient(135deg, ${color}08, ${color}03)`,
      }}
    >
      {/* Subtle grid */}
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />
      {/* Center glow */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full opacity-[0.08]"
        style={{
          background: `radial-gradient(circle, ${color}, transparent 70%)`,
        }}
      />
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-[11px] font-mono text-white/15 tracking-wider uppercase">
          Screenshot Preview
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function HowItWorksClient() {
  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "var(--u2-hero-gradient-start, #050510)" }}
    >
      <Navbar />

      {/* ═══════ HERO ═══════ */}
      <section className="relative py-24 sm:py-32 text-center overflow-hidden">
        <MeshGradient />
        <div className="relative z-10 container mx-auto px-4 max-w-4xl">
          <ScrollReveal>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[11px] font-semibold mb-8 border bg-[#00f0ff]/[0.04] border-[#00f0ff]/15 text-[#00f0ff]/70">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00f0ff] animate-pulse" />
              5 Simple Steps
            </div>
          </ScrollReveal>

          <ScrollReveal delay={80}>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-bold mb-6 leading-tight text-white tracking-tight">
              How{" "}
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-[#00f0ff] to-[#0080ff]">
                u2Algo
              </span>{" "}
              Works
            </h1>
          </ScrollReveal>

          <ScrollReveal delay={160}>
            <p className="text-base sm:text-lg max-w-2xl mx-auto leading-relaxed text-white/35">
              From signup to profit in 5 minutes. No coding skills required
              &mdash; our AI handles the complexity while you stay in control.
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══════ 5-STEP TIMELINE ═══════ */}
      <section className="container mx-auto px-4 max-w-4xl py-8 sm:py-16">
        <div className="relative">
          {STEPS.map((step, i) => (
            <ScrollReveal key={step.number} delay={i * 100}>
              <div className="flex gap-6 sm:gap-10 mb-12 last:mb-0">
                {/* Left: number circle + connecting line */}
                <div className="flex flex-col items-center shrink-0">
                  {/* Number circle */}
                  <div
                    className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br ${step.gradient} p-[1.5px] shrink-0`}
                  >
                    <div className="w-full h-full rounded-2xl bg-[#0a0a1a] flex items-center justify-center">
                      <span
                        className="text-lg sm:text-xl font-display font-bold"
                        style={{ color: step.color }}
                      >
                        {step.number}
                      </span>
                    </div>
                  </div>
                  {/* Connecting line */}
                  {i < STEPS.length - 1 && (
                    <div
                      className="w-px flex-1 mt-3 min-h-[60px]"
                      style={{
                        background: `linear-gradient(to bottom, ${step.color}30, ${STEPS[i + 1].color}30)`,
                      }}
                    />
                  )}
                </div>

                {/* Right: content */}
                <div className="flex-1 pb-4">
                  {/* Icon + title */}
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center"
                      style={{
                        background: `${step.color}10`,
                        border: `1px solid ${step.color}20`,
                      }}
                    >
                      <step.icon
                        className="w-5 h-5"
                        style={{ color: step.color }}
                        strokeWidth={1.5}
                      />
                    </div>
                    <h3 className="text-xl sm:text-2xl font-display font-bold text-white/90">
                      {step.title}
                    </h3>
                  </div>

                  {/* Description */}
                  <p className="text-sm sm:text-base leading-relaxed text-white/40 mb-5 max-w-lg">
                    {step.description}
                  </p>

                  {/* Mock screenshot */}
                  <ScreenshotPlaceholder color={step.color} />
                </div>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* ═══════ COMPARISON: Manual vs u2Algo ═══════ */}
      <section className="container mx-auto px-4 max-w-4xl py-16 sm:py-24">
        <ScrollReveal>
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-4 uppercase tracking-[0.2em]">
              Comparison
            </div>
            <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight">
              Manual Trading vs{" "}
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-[#00f0ff] to-[#0080ff]">
                u2Algo
              </span>
            </h2>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={100}>
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] overflow-hidden">
            {/* Header row */}
            <div className="grid grid-cols-3 border-b border-white/[0.06]">
              <div className="px-5 py-4 text-xs font-bold uppercase tracking-[0.15em] text-white/30">
                Feature
              </div>
              <div className="px-5 py-4 text-xs font-bold uppercase tracking-[0.15em] text-[#ffaa00]/70 text-center border-l border-white/[0.06]">
                Manual Trading
              </div>
              <div className="px-5 py-4 text-xs font-bold uppercase tracking-[0.15em] text-[#00f0ff]/70 text-center border-l border-white/[0.06]">
                u2Algo
              </div>
            </div>

            {/* Data rows */}
            {COMPARISON_ROWS.map((row, i) => (
              <div
                key={row.label}
                className={`grid grid-cols-3 ${i < COMPARISON_ROWS.length - 1 ? "border-b border-white/[0.04]" : ""} hover:bg-white/[0.01] transition-colors`}
              >
                <div className="px-5 py-4 text-sm font-medium text-white/60">
                  {row.label}
                </div>
                <div className="px-5 py-4 text-sm text-center border-l border-white/[0.04] flex items-center justify-center gap-2">
                  <Minus className="w-3.5 h-3.5 text-[#ffaa00]/50 shrink-0" />
                  <span className="text-white/35">{row.manual}</span>
                </div>
                <div className="px-5 py-4 text-sm text-center border-l border-white/[0.04] flex items-center justify-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#00ff88] shrink-0" />
                  <span className="text-[#00ff88]/80">{row.u2algo}</span>
                </div>
              </div>
            ))}
          </div>
        </ScrollReveal>
      </section>

      {/* ═══════ BOTTOM CTA ═══════ */}
      <section className="container mx-auto px-4 max-w-4xl py-16 sm:py-24">
        <ScrollReveal>
          <div className="relative rounded-2xl border border-white/[0.06] bg-white/[0.02] p-10 sm:p-16 text-center overflow-hidden">
            {/* Glow */}
            <div
              className="absolute top-0 left-1/2 -translate-x-1/2 w-80 h-40 rounded-full opacity-[0.06] pointer-events-none"
              style={{
                background:
                  "radial-gradient(circle, #00f0ff, transparent 60%)",
              }}
              aria-hidden="true"
            />

            <div className="relative z-10">
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 mb-4 tracking-tight">
                Start Your Free Trial
              </h2>
              <p className="text-sm sm:text-base mb-8 max-w-md mx-auto leading-relaxed text-white/35">
                Join thousands of traders using AI to make smarter decisions.
                No credit card required.
              </p>
              <Link
                href="/auth/register"
                className="group inline-flex items-center gap-2 px-8 py-4 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white transition-all hover:scale-[1.02] shadow-xl shadow-[#00f0ff]/15 hover:shadow-2xl hover:shadow-[#00f0ff]/20"
              >
                Start Your Free Trial
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <p className="text-xs text-white/20 mt-4">
                No credit card required
              </p>
            </div>
          </div>
        </ScrollReveal>
      </section>

      <Footer />
    </div>
  );
}
