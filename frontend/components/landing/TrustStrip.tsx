"use client";

import { useI18n } from "@/lib/i18n/context";
import { Lock, Globe, CreditCard } from "lucide-react";

export function TrustStrip() {
  const { t } = useI18n();

  const items = [
    { icon: Lock, text: t("trust_encryption") },
    { icon: Globe, text: t("trust_binance") },
    { icon: CreditCard, text: t("trust_no_card") },
  ];

  return (
    <section className="py-8 px-4 border-t border-white/[0.04]">
      <div className="mx-auto max-w-4xl grid grid-cols-1 sm:grid-cols-3 gap-4">
        {items.map((item) => (
          <div key={item.text} className="flex items-center justify-center gap-2.5 text-white/30">
            <item.icon className="w-4 h-4 text-[#00f0ff]/50 shrink-0" strokeWidth={1.5} />
            <span className="text-xs font-medium">{item.text}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
