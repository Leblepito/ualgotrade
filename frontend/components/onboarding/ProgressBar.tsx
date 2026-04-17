"use client";

import { Check } from "lucide-react";
import { STEP_LABELS } from "./onboarding-types";

export function ProgressBar({ step }: { step: number }) {
  return (
    <div className="mb-10">
      <div className="flex items-center justify-center gap-0">
        {STEP_LABELS.map((label, i) => {
          const stepNum = i + 1;
          const isCompleted = step > stepNum;
          const isActive = step === stepNum;
          const isFuture = step < stepNum;

          return (
            <div key={label} className="flex items-center">
              <div className="flex flex-col items-center">
                <div className="relative">
                  <div
                    className={`
                      flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-all duration-300
                      ${isCompleted ? "border-[#00ff88] bg-[#00ff88]/20 text-[#00ff88]" : ""}
                      ${isActive ? "border-[#00f0ff] bg-[#00f0ff]/20 text-[#00f0ff]" : ""}
                      ${isFuture ? "border-white/20 bg-white/[0.03] text-slate-500" : ""}
                    `}
                  >
                    {isCompleted ? <Check className="h-4 w-4" /> : stepNum}
                  </div>
                  {isActive && (
                    <div className="absolute inset-0 animate-ping rounded-full border-2 border-[#00f0ff] opacity-30" />
                  )}
                </div>
                <span
                  className={`mt-2 text-[11px] font-medium tracking-wide ${
                    isCompleted
                      ? "text-[#00ff88]"
                      : isActive
                        ? "text-[#00f0ff]"
                        : "text-slate-500"
                  }`}
                >
                  {label}
                </span>
              </div>

              {i < STEP_LABELS.length - 1 && (
                <div
                  className={`mx-2 h-0.5 w-10 rounded-full transition-colors duration-300 sm:w-16 md:w-24 ${
                    step > stepNum ? "bg-[#00ff88]" : "bg-white/10"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
