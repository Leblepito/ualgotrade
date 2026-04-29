"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { WizardProgress } from "./WizardProgress";

export interface WizardStep {
  key: string;
  label: string;
  Component: ComponentType;
  validate?: () => boolean;
}

export interface WizardShellProps {
  steps?: WizardStep[];
  initialStep?: number;
  onFinish?: () => void;
  onExit?: () => void;
  headerLeft?: ReactNode;
  brandSlot?: ReactNode;
}

export function WizardShell({
  steps = [], initialStep = 0,
  onFinish, onExit, headerLeft, brandSlot,
}: WizardShellProps) {
  const [step, setStep] = useState<number>(initialStep);
  const cur = steps[step];
  const canAdvance = cur?.validate ? cur.validate() : true;

  const advance = () => {
    if (step < steps.length - 1) setStep(step + 1);
    else onFinish?.();
  };
  const back = () => {
    if (step > 0) setStep(step - 1);
    else onExit?.();
  };

  const Cur = cur?.Component;

  return (
    <div style={{
      minHeight: "100vh", background: "#000", color: "#f8fafc", position: "relative",
    }}>
      <div style={{
        padding: "24px 48px",
        borderBottom: "1px solid rgba(255,255,255,0.05)",
        display: "flex", alignItems: "center", gap: 20,
        position: "relative", zIndex: 2,
      }}>
        {brandSlot}
        <div style={{ flex: 1, maxWidth: 600, marginLeft: 32 }}>
          <WizardProgress step={step} total={steps.length} labels={steps.map((s) => s.label)} />
        </div>
        {headerLeft}
      </div>
      <div style={{ padding: "64px 48px 120px", position: "relative", zIndex: 2 }}>
        <div style={{ maxWidth: 900, margin: "0 auto" }}>
          {Cur && <Cur />}
        </div>
      </div>
      <div style={{
        position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 20,
        padding: "18px 48px",
        background: "rgba(5,5,14,0.85)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        borderTop: "1px solid rgba(255,255,255,0.06)",
        display: "flex", alignItems: "center", gap: 14,
      }}>
        <button
          type="button"
          onClick={back}
          style={{
            padding: "10px 18px", border: 0, background: "transparent", color: "#94a3b8",
            fontSize: 13, cursor: "pointer",
            display: "flex", alignItems: "center", gap: 6,
            fontFamily: "var(--u2-font-sans)",
          }}
        >
          <Icon name="ArrowLeft" size={14} />
          {step > 0 ? "Back" : "Exit"}
        </button>
        <div style={{ flex: 1 }} />
        <span style={{
          color: "#64748b", fontSize: 12,
          fontFamily: "var(--u2-font-mono)",
        }}>
          {step + 1} / {steps.length}
        </span>
        <Button
          variant="primary"
          size="md"
          trailing={step === steps.length - 1 ? "CheckCircle2" : "ArrowRight"}
          onClick={advance}
          disabled={!canAdvance}
        >
          {step === steps.length - 1 ? "Finish" : "Continue"}
        </Button>
      </div>
    </div>
  );
}
