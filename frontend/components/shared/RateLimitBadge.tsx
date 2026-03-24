"use client";

import Link from "next/link";
import { useUser } from "@/hooks/useUser";
import { useI18n } from "@/lib/i18n/context";

interface RateLimitBadgeProps {
  used: number;
  total: number;
  action: string;
}

export default function RateLimitBadge({ used, total, action: _action }: RateLimitBadgeProps) {
  const { planCode } = useUser();
  const { t } = useI18n();
  const isFree = planCode === "free";

  if (!isFree) return null;

  const remaining = Math.max(0, total - used);
  const isLimited = remaining === 0;

  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium ${
        isLimited
          ? "bg-[#ff3366]/10 border-[#ff3366]/20 text-[#ff3366]"
          : "bg-white/[0.03] border-white/[0.06] text-slate-400"
      }`}
    >
      <span>
        {t("rate_limit_remaining").replace("{remaining}", String(remaining)).replace("{total}", String(total))}
      </span>
      {isLimited && (
        <Link
          href="/pricing"
          className="text-[#00f0ff] hover:underline font-bold"
        >
          {t("rate_limit_upgrade")}
        </Link>
      )}
    </div>
  );
}
