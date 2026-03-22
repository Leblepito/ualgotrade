"use client";
import { useI18n } from "@/lib/i18n/context";

export function RiskDisclaimer() {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-6xl px-4 py-4">
      <div className="bg-[#ffaa00]/5 border border-[#ffaa00]/10 rounded-lg p-4 flex items-start gap-3">
        <span className="text-[#ffaa00] text-lg shrink-0" aria-hidden="true">&#x26A0;&#xFE0F;</span>
        <p className="text-slate-500 text-xs leading-relaxed">
          {t("risk_disclaimer")}
        </p>
      </div>
    </div>
  );
}
