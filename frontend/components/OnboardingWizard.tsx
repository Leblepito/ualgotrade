"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

/* ------------------------------------------------------------------ */
/*  Onboarding Wizard — shows once for new users                        */
/* ------------------------------------------------------------------ */

const ONBOARDING_KEY = "u2algo_onboarding_done";

interface Step {
  emoji: string;
  title: string;
  desc: string;
  action?: { label: string; href: string };
}

const STEPS: Step[] = [
  {
    emoji: "👋",
    title: "Welcome to U2Algo!",
    desc: "AI-powered trading platform with Smart Money Concepts, Elliott Wave analysis, and multi-agent signal intelligence.",
  },
  {
    emoji: "📊",
    title: "Explore Indicators",
    desc: "Start with the Indicators page — live charts with Support/Resistance, Order Blocks, and Elliott Wave auto-detection.",
    action: { label: "Open Indicators", href: "/indicators" },
  },
  {
    emoji: "✍️",
    title: "Create Your Strategy",
    desc: "Write a trading prompt and let AI generate the code. Pick from popular templates or create your own.",
    action: { label: "Strategy Builder", href: "/strategies/new" },
  },
  {
    emoji: "🤖",
    title: "Deploy a Trading Bot",
    desc: "Configure your EW+SMC bot with risk management, hedge mode, and multi-symbol scanning.",
    action: { label: "Bot Dashboard", href: "/bot" },
  },
  {
    emoji: "📡",
    title: "AI Signal Intelligence",
    desc: "5 AI agents analyze markets 24/7. View consensus signals with confidence scores and risk/reward ratios.",
    action: { label: "View Signals", href: "/signals" },
  },
  {
    emoji: "🚀",
    title: "You're All Set!",
    desc: "Explore freely. Upgrade to Pro for unlimited backtesting and real-time signals. Happy trading!",
    action: { label: "View Plans", href: "/pricing" },
  },
];

export function OnboardingWizard() {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    // Show only if not completed before
    const done = localStorage.getItem(ONBOARDING_KEY);
    if (!done) {
      // Small delay so page renders first
      const timer = setTimeout(() => setVisible(true), 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const dismiss = useCallback(() => {
    setVisible(false);
    localStorage.setItem(ONBOARDING_KEY, "1");
  }, []);

  const next = useCallback(() => {
    if (step < STEPS.length - 1) {
      setStep((s) => s + 1);
    } else {
      dismiss();
    }
  }, [step, dismiss]);

  const prev = useCallback(() => {
    if (step > 0) setStep((s) => s - 1);
  }, [step]);

  if (!visible) return null;

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;
  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm animate-fade-in"
        onClick={dismiss}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-[101] flex items-center justify-center p-4 pointer-events-none">
        <div
          className="pointer-events-auto w-full max-w-md rounded-2xl border border-white/[0.06] bg-[#0d1117] shadow-2xl shadow-[#00f0ff]/10 animate-slide-up overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Progress bar */}
          <div className="h-1 bg-white/[0.02]">
            <div
              className="h-full bg-gradient-to-r from-[#00f0ff] to-blue-500 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>

          {/* Content */}
          <div className="px-6 py-8 text-center">
            <div className="text-5xl mb-4">{current.emoji}</div>
            <h3 className="text-xl font-bold text-white mb-3 font-display">{current.title}</h3>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm mx-auto">
              {current.desc}
            </p>

            {current.action && (
              <Link
                href={current.action.href}
                onClick={dismiss}
                className="inline-block mt-4 px-5 py-2 rounded-lg border border-[#00f0ff]/30 bg-[#00f0ff]/10 text-[#00f0ff] text-sm font-medium hover:bg-[#00f0ff]/20 transition-colors"
              >
                {current.action.label} →
              </Link>
            )}
          </div>

          {/* Step indicator */}
          <div className="flex items-center justify-center gap-1.5 pb-4">
            {STEPS.map((_, i) => (
              <div
                key={i}
                className={`w-2 h-2 rounded-full transition-all ${
                  i === step ? "bg-[#00f0ff] w-6" : i < step ? "bg-[#00f0ff]/40" : "bg-white/[0.04]"
                }`}
              />
            ))}
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-between px-6 py-4 border-t border-white/[0.06]">
            <button
              onClick={dismiss}
              className="text-xs text-slate-400 hover:text-slate-400 transition-colors"
            >
              Skip tour
            </button>
            <div className="flex gap-2">
              {step > 0 && (
                <button
                  onClick={prev}
                  className="px-4 py-2 text-sm text-slate-400 hover:text-white rounded-lg hover:bg-white/[0.02] transition-colors"
                >
                  Back
                </button>
              )}
              <button
                onClick={next}
                className="px-5 py-2 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-[#00f0ff] to-blue-600 hover:from-[#00f0ff]/80 hover:to-blue-500 transition-all"
              >
                {isLast ? "Get Started" : "Next"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
