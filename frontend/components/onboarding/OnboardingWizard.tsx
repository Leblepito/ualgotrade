"use client";

import { useState, useEffect, useCallback } from "react";
import { ChevronRight, ChevronLeft, ArrowRight } from "lucide-react";

import type { OnboardingData, StyleOption, StrategyOption } from "./onboarding-types";
import { ProgressBar } from "./ProgressBar";
import { StyleStep } from "./steps/StyleStep";
import { ExchangeStep } from "./steps/ExchangeStep";
import { StrategyStep } from "./steps/StrategyStep";
import { LaunchStep } from "./steps/LaunchStep";

export type { OnboardingData };

interface OnboardingWizardProps {
  onComplete?: (data: OnboardingData) => void;
}

function FadeIn({ show, children }: { show: boolean; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (show) {
      const t = setTimeout(() => setMounted(true), 20);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setMounted(false), 0);
    return () => clearTimeout(t);
  }, [show]);

  if (!show) return null;

  return (
    <div
      className="transition-all duration-500 ease-out"
      style={{ opacity: mounted ? 1 : 0, transform: mounted ? "translateY(0)" : "translateY(12px)" }}
    >
      {children}
    </div>
  );
}

export function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  const [step, setStep] = useState(1);
  const [style, setStyle] = useState<StyleOption>(null);
  const [exchange, setExchange] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [strategy, setStrategy] = useState<StrategyOption>(null);
  const [visibleStep, setVisibleStep] = useState(1);

  const goNext = useCallback(() => {
    setVisibleStep(0);
    setTimeout(() => {
      setStep((s) => Math.min(s + 1, 4));
      setVisibleStep((s) => s + 1);
    }, 150);
  }, []);

  const goBack = useCallback(() => {
    setVisibleStep(0);
    setTimeout(() => {
      setStep((s) => Math.max(s - 1, 1));
      setVisibleStep((s) => s - 1);
    }, 150);
  }, []);

  useEffect(() => { setVisibleStep(step); }, [step]);

  const handleComplete = useCallback(
    (mode: "live" | "paper") => {
      if (!style || !strategy) return;
      onComplete?.({ style, exchange: exchange ?? "demo", apiKey, apiSecret, strategy, deployMode: mode });
    },
    [style, exchange, apiKey, apiSecret, strategy, onComplete],
  );

  const canAdvance: Record<number, boolean> = {
    1: style !== null,
    2: exchange !== null,
    3: strategy !== null,
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <ProgressBar step={step} />

      <FadeIn show={visibleStep === 1 && step === 1}>
        <StyleStep style={style} onSelect={setStyle} />
      </FadeIn>
      <FadeIn show={visibleStep === 2 && step === 2}>
        <ExchangeStep
          exchange={exchange}
          apiKey={apiKey}
          apiSecret={apiSecret}
          onExchangeSelect={setExchange}
          onApiKeyChange={setApiKey}
          onApiSecretChange={setApiSecret}
        />
      </FadeIn>
      <FadeIn show={visibleStep === 3 && step === 3}>
        <StrategyStep strategy={strategy} onSelect={setStrategy} />
      </FadeIn>
      <FadeIn show={visibleStep === 4 && step === 4}>
        <LaunchStep style={style} exchange={exchange} strategy={strategy} onComplete={handleComplete} />
      </FadeIn>

      <div className="mt-8 flex items-center justify-between">
        <div>
          {step > 1 && (
            <button type="button" onClick={goBack} className="flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-slate-300 transition-all hover:bg-white/[0.1]">
              <ChevronLeft className="h-4 w-4" /> Back
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onComplete?.({ style: style ?? "passive", exchange: exchange ?? "demo", apiKey: "", apiSecret: "", strategy: strategy ?? "balanced", deployMode: "paper" })}
          className="flex items-center gap-1 text-xs text-slate-500 transition-colors hover:text-slate-300"
        >
          Skip to Dashboard <ArrowRight className="h-3 w-3" />
        </button>

        <div>
          {step < 4 && (
            <button
              type="button"
              disabled={!canAdvance[step]}
              onClick={goNext}
              className={`flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all ${
                canAdvance[step]
                  ? "bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-white shadow-lg shadow-[#00f0ff]/20 hover:shadow-[#00f0ff]/30"
                  : "cursor-not-allowed bg-white/[0.05] text-slate-500"
              }`}
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default OnboardingWizard;
