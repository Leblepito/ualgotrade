"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import StrategyCard, { type StrategyMeta } from "@/components/strategy/StrategyCard";
import { useUser } from "@/hooks/useUser";
import { fetcher, ApiError } from "@/lib/fetcher";
import { useI18n } from "@/lib/i18n/useI18n";

export default function StrategiesClient() {
  const { t } = useI18n();
  const { user, isLoading: userLoading } = useUser();
  const [strategies, setStrategies] = useState<StrategyMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "draft" | "backtested" | "live">("all");

  useEffect(() => {
    if (userLoading) return;

    async function fetchStrategies() {
      try {
        setLoading(true);
        const userId = user?.userId || "anonymous";
        const data = await fetcher<StrategyMeta[] | { strategies: StrategyMeta[] }>(
          `/api/strategies?user_id=${encodeURIComponent(userId)}`,
        );
        setStrategies(Array.isArray(data) ? data : data.strategies || []);
      } catch (e) {
        // If backend is not ready yet, show empty state
        if (e instanceof ApiError && e.status === 503) {
          setStrategies([]);
          return;
        }
        setError(String(e));
        setStrategies([]);
      } finally {
        setLoading(false);
      }
    }

    fetchStrategies();
  }, [user, userLoading]);

  const filtered = filter === "all"
    ? strategies
    : strategies.filter((s) => s.status.toLowerCase() === filter);

  const FILTERS = [
    { id: "all" as const, label: t("strategies.filterAll") },
    { id: "draft" as const, label: t("strategies.filterDraft") },
    { id: "backtested" as const, label: t("strategies.filterBacktested") },
    { id: "live" as const, label: t("strategies.filterLive") },
  ];

  return (
    <>
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00f0ff]/20 bg-[#00f0ff]/[0.03] px-3 py-1 text-[11px] font-semibold text-[#00f0ff] mb-3">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00f0ff] animate-pulse" />
              {t("strategies.badge")}
            </div>
            <div className="flex items-center gap-3">
              <h1 className="text-white font-display text-2xl sm:text-3xl font-bold">
                {t("strategies.title")}
              </h1>
              {strategies.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[10px] font-bold text-[#00f0ff] tabular-nums">
                  {t("strategies.totalCount", { count: strategies.length })}
                </span>
              )}
            </div>
            <p className="text-slate-400 text-sm mt-1">
              {t("strategies.subtitle")}
            </p>
          </div>
          <Link
            href="/strategies/new"
            className="px-5 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all inline-flex items-center gap-2 shrink-0"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            {t("strategies.createNew")}
          </Link>
        </div>

        {/* Filters */}
        {strategies.length > 0 && (
          <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-1 p-2 rounded-xl bg-white/[0.02] backdrop-blur-sm border border-white/[0.04]">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap border transition-all ${
                  filter === f.id
                    ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                    : "bg-white/[0.02] border-white/[0.06] text-slate-400 hover:text-white hover:border-white/[0.12]"
                }`}
              >
                {f.label}
                {f.id !== "all" && (
                  <span className="ml-1.5 text-[10px] opacity-60">
                    {strategies.filter((s) => s.status.toLowerCase() === f.id).length}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden animate-pulse"
              >
                <div className="h-0.5 bg-white/[0.06]" />
                <div className="p-5">
                  <div className="flex justify-between mb-3">
                    <div className="h-5 bg-white/[0.06] rounded w-2/3" />
                    <div className="h-5 bg-white/[0.04] rounded-full w-16" />
                  </div>
                  <div className="h-4 bg-white/[0.04] rounded w-20 mb-3" />
                  <div className="h-3 bg-white/[0.03] rounded w-full mb-2" />
                  <div className="h-3 bg-white/[0.03] rounded w-4/5" />
                  <div className="mt-4 pt-3 border-t border-white/[0.04]">
                    <div className="h-8 bg-white/[0.03] rounded" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-8 text-center">
            <div className="w-12 h-12 mx-auto rounded-xl bg-[#ff3366]/10 flex items-center justify-center mb-4">
              <svg className="w-6 h-6 text-[#ff3366]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>
            <p className="text-[#ff3366] text-sm font-bold mb-2">{t("strategies.loadFailed")}</p>
            <p className="text-slate-500 text-xs">{error}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-12 text-center">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#00f0ff]/10 flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-[#00f0ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z" />
              </svg>
            </div>
            <p className="text-white font-display font-bold text-lg mb-2">
              {filter !== "all" ? t("strategies.noFiltered", { filter }) : t("strategies.noYet")}
            </p>
            <p className="text-slate-400 text-sm mb-6">
              {filter !== "all"
                ? t("strategies.noFilteredDesc")
                : t("strategies.noYetDesc")}
            </p>
            <Link
              href="/strategies/new"
              className="inline-block px-6 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
            >
              {t("strategies.createNew")}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((s, i) => (
              <div
                key={s.id}
                className="animate-fade-in"
                style={{ animationDelay: `${Math.min(i * 60, 360)}ms`, animationFillMode: "backwards" }}
              >
                <StrategyCard strategy={s} />
              </div>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
