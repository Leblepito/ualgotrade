"use client";

import Link from "next/link";
import { useUser } from "@/hooks/useUser";
import { useI18n } from "@/lib/i18n/context";
import { Zap } from "lucide-react";

export function FreeTierBanner() {
  const { isLoggedIn, planCode } = useUser();
  const { t } = useI18n();

  if (!isLoggedIn || planCode !== "free") return null;

  return (
    <div className="mx-auto max-w-6xl px-4 mb-4">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-[#00f0ff]/10 bg-[#00f0ff]/[0.03] px-4 py-2.5">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Zap className="w-4 h-4 text-[#00f0ff]/70 shrink-0" />
          <span>{t("free_tier_info")}</span>
        </div>
        <Link
          href="/pricing"
          className="shrink-0 rounded-lg bg-gradient-to-r from-[#00f0ff] to-[#0080ff] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition"
        >
          {t("free_tier_upgrade")}
        </Link>
      </div>
    </div>
  );
}
