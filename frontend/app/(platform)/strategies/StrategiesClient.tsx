"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import StrategyCard, { type StrategyMeta } from "@/components/strategy/StrategyCard";
import { useUser } from "@/hooks/useUser";

export default function StrategiesClient() {
  const { user, isLoading: userLoading } = useUser();
  const [strategies, setStrategies] = useState<StrategyMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userLoading) return;

    async function fetchStrategies() {
      try {
        setLoading(true);
        const userId = user?.userId || "anonymous";
        const res = await fetch(`/api/strategies?user_id=${encodeURIComponent(userId)}`);
        if (!res.ok) {
          // If backend is not ready yet, show empty state
          if (res.status === 503) {
            setStrategies([]);
            return;
          }
          throw new Error(`Failed to fetch strategies: ${res.status}`);
        }
        const data = await res.json();
        setStrategies(Array.isArray(data) ? data : data.strategies || []);
      } catch (e) {
        setError(String(e));
        setStrategies([]);
      } finally {
        setLoading(false);
      }
    }

    fetchStrategies();
  }, [user, userLoading]);

  return (
    <>
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-white font-display text-2xl sm:text-3xl font-bold">AI Strategies</h1>
            <p className="text-slate-400 text-sm mt-1">
              Create and manage your AI-powered trading strategies
            </p>
          </div>
          <Link
            href="/strategies/new"
            className="px-5 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
          >
            Create New Strategy
          </Link>
        </div>

        {/* Content */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-5 animate-pulse"
              >
                <div className="h-5 bg-white/[0.06] rounded w-2/3 mb-3" />
                <div className="h-3 bg-white/[0.04] rounded w-full mb-2" />
                <div className="h-3 bg-white/[0.04] rounded w-4/5" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-8 text-center">
            <p className="text-[#ff3366] text-sm mb-2">Failed to load strategies</p>
            <p className="text-slate-500 text-xs">{error}</p>
          </div>
        ) : strategies.length === 0 ? (
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-12 text-center">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#00f0ff]/10 flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-[#00f0ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z" />
              </svg>
            </div>
            <p className="text-white font-display font-bold text-lg mb-2">No strategies yet</p>
            <p className="text-slate-400 text-sm mb-6">
              Create your first AI trading strategy!
            </p>
            <Link
              href="/strategies/new"
              className="inline-block px-6 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
            >
              Create New Strategy
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {strategies.map((s) => (
              <StrategyCard key={s.id} strategy={s} />
            ))}
          </div>
        )}
      </main>
    </>
  );
}
