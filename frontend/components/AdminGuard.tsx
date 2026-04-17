"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/hooks/useUser";
import { Navbar } from "@/components/layout/Navbar";
import { useI18n } from "@/lib/i18n/context";

interface AdminGuardProps {
  children: React.ReactNode;
}

export function AdminGuard({ children }: AdminGuardProps) {
  const { isLoggedIn, isLoading, isAdmin } = useUser();
  const router = useRouter();
  const { t } = useI18n();

  useEffect(() => {
    if (!isLoading && !isLoggedIn) {
      router.push("/auth");
    }
  }, [isLoading, isLoggedIn, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] text-white">
        <Navbar />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="w-6 h-6 border-2 border-[#00f0ff] border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return null;
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] text-white">
        <Navbar />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="max-w-md text-center px-6">
            <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-[#ff3366]/10 border border-[#ff3366]/20 flex items-center justify-center">
              <svg className="w-8 h-8 text-[#ff3366]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold font-display mb-2">{t("admin_access_denied_title")}</h2>
            <p className="text-sm text-slate-400 mb-6">{t("admin_access_denied_desc")}</p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-white/[0.04] border border-white/[0.06] text-sm font-medium text-slate-300 rounded-lg hover:bg-white/[0.08] transition-colors"
            >
              {t("admin_go_home")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
