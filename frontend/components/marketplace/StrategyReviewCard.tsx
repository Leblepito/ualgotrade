"use client";

import { Star, ShieldCheck, ThumbsUp } from "lucide-react";

interface StrategyReviewCardProps {
  author: string;
  avatar: string;
  rating: number;
  review: string;
  date: string;
  verified: boolean;
  helpful: number;
  strategyName?: string;
}

const MOCK_REVIEWS: StrategyReviewCardProps[] = [
  {
    author: "CryptoWolf",
    avatar: "🐺",
    rating: 5,
    review: "Been running this strategy for 3 months. Consistent results with low drawdown. The EW+SMC combination is excellent for catching reversals. Worth every penny.",
    date: "2026-03-20",
    verified: true,
    helpful: 24,
    strategyName: "EW-SMC Alpha",
  },
  {
    author: "MoonTrader",
    avatar: "🌙",
    rating: 4,
    review: "Good strategy overall. Win rate is as advertised. Only downside is it doesn't perform well in ranging markets. Works best during trending conditions.",
    date: "2026-03-18",
    verified: true,
    helpful: 12,
  },
  {
    author: "AlgoNinja",
    avatar: "🥷",
    rating: 5,
    review: "The backtest results match live performance closely. Great risk management built in. The auto SL/TP adjustment is a game changer.",
    date: "2026-03-15",
    verified: false,
    helpful: 8,
  },
];

function StarRating({ rating, max = 5 }: { rating: number; max?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: max }).map((_, i) => (
        <Star
          key={i}
          className="w-3.5 h-3.5"
          fill={i < rating ? "#ffaa00" : "transparent"}
          stroke={i < rating ? "#ffaa00" : "rgba(255,255,255,0.15)"}
          strokeWidth={1.5}
        />
      ))}
    </div>
  );
}

export function StrategyReviewCard({
  author, avatar, rating, review, date, verified, helpful, strategyName,
}: StrategyReviewCardProps) {
  const formattedDate = new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-4 space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-white/[0.06] border border-white/[0.08] flex items-center justify-center text-lg">
            {avatar}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">{author}</span>
              {verified && (
                <span className="flex items-center gap-1 text-[9px] font-bold text-[#00ff88] bg-[#00ff88]/10 border border-[#00ff88]/20 px-1.5 py-0.5 rounded-full">
                  <ShieldCheck className="w-2.5 h-2.5" />
                  Verified
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <StarRating rating={rating} />
              <span className="text-[10px] text-slate-400">{formattedDate}</span>
            </div>
          </div>
        </div>
        {strategyName && (
          <span className="text-[10px] text-slate-500 bg-white/[0.04] border border-white/[0.06] px-2 py-0.5 rounded">{strategyName}</span>
        )}
      </div>

      {/* Review text */}
      <p className="text-[13px] text-slate-300 leading-relaxed">{review}</p>

      {/* Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-white/[0.04]">
        <button className="flex items-center gap-1.5 text-[11px] text-slate-500 hover:text-slate-300 transition-colors">
          <ThumbsUp className="w-3 h-3" />
          Helpful ({helpful})
        </button>
        <span className="text-[10px] text-slate-400">Report</span>
      </div>
    </div>
  );
}

export function MockStrategyReviews() {
  return (
    <div className="space-y-3">
      {MOCK_REVIEWS.map((r, i) => (
        <StrategyReviewCard key={i} {...r} />
      ))}
    </div>
  );
}
