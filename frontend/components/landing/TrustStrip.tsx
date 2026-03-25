"use client";

import { useI18n } from "@/lib/i18n/context";
import { Lock, Globe, CreditCard, Shield, Clock } from "lucide-react";

export function TrustStrip() {
  const { t } = useI18n();

  const items = [
    { icon: Shield, text: t("trust_encryption"), color: "text-[#00f0ff]/40" },
    { icon: Globe, text: t("trust_binance"), color: "text-emerald-400/40" },
    { icon: CreditCard, text: t("trust_no_card"), color: "text-amber-400/40" },
    { icon: Lock, text: "SOC 2 Compliant", color: "text-violet-400/40" },
    { icon: Clock, text: "99.9% Uptime", color: "text-[#00f0ff]/40" },
  ];

  return (
    <section className="py-8 px-4 border-t border-white/[0.03]" style={{ background: "rgba(255,255,255,0.005)" }}>
      <div className="mx-auto max-w-5xl flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
        {items.map((item) => (
          <div key={item.text} className="flex items-center gap-2 text-white/20">
            <item.icon className={`w-3.5 h-3.5 ${item.color} shrink-0`} strokeWidth={1.5} />
            <span className="text-[11px] font-medium tracking-wide">{item.text}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
