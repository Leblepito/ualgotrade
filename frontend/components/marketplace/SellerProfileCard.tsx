"use client";

import Link from "next/link";
import { Star, ShoppingBag, BarChart3, Calendar, ExternalLink } from "lucide-react";

interface SellerProfileCardProps {
  name: string;
  avatar: string;
  memberSince: string;
  totalSales: number;
  avgRating: number;
  totalReviews: number;
  activeStrategies: number;
  bio?: string;
  profileHref: string;
  verified?: boolean;
  topSeller?: boolean;
}

const MOCK_SELLER: SellerProfileCardProps = {
  name: "AlgoMaster_TR",
  avatar: "🧠",
  memberSince: "2024-06-15",
  totalSales: 1247,
  avgRating: 4.8,
  totalReviews: 342,
  activeStrategies: 8,
  bio: "Professional quant trader specializing in Elliott Wave + SMC confluence strategies. 5+ years experience in crypto markets.",
  profileHref: "/marketplace/seller/algomaster-tr",
  verified: true,
  topSeller: true,
};

function StatItem({ icon: Icon, label, value, color }: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div className="text-center">
      <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center mx-auto mb-1.5">
        <Icon className={`w-4 h-4 ${color || "text-slate-400"}`} />
      </div>
      <div className="text-sm font-bold text-white tabular-nums">{value}</div>
      <div className="text-[9px] text-slate-500 uppercase tracking-wider mt-0.5">{label}</div>
    </div>
  );
}

export function SellerProfileCard(props: SellerProfileCardProps) {
  const {
    name, avatar, memberSince, totalSales, avgRating, totalReviews,
    activeStrategies, bio, profileHref, verified, topSeller,
  } = props;

  const memberDate = new Date(memberSince).toLocaleDateString("en-US", { month: "short", year: "numeric" });

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] overflow-hidden">
      {/* Gradient header */}
      <div className="h-16 relative" style={{ background: "linear-gradient(135deg, #00f0ff15, #0080ff15, #a855f715)" }}>
        {topSeller && (
          <div className="absolute top-2 right-2 text-[9px] font-bold text-[#FFD700] bg-[#FFD700]/10 border border-[#FFD700]/20 px-2 py-0.5 rounded-full">
            TOP SELLER
          </div>
        )}
      </div>

      <div className="px-5 pb-5">
        {/* Avatar */}
        <div className="flex items-end gap-3 -mt-7">
          <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[#00f0ff]/20 to-[#0080ff]/20 border-2 border-white/[0.1] flex items-center justify-center text-2xl shadow-lg">
            {avatar}
          </div>
          <div className="pb-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">{name}</span>
              {verified && (
                <span className="text-[9px] font-bold text-[#00f0ff] bg-[#00f0ff]/10 border border-[#00f0ff]/20 px-1.5 py-0.5 rounded-full">
                  VERIFIED
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Calendar className="w-3 h-3 text-slate-600" />
              <span className="text-[10px] text-slate-500">Member since {memberDate}</span>
            </div>
          </div>
        </div>

        {/* Bio */}
        {bio && (
          <p className="text-[12px] text-slate-400 leading-relaxed mt-3">{bio}</p>
        )}

        {/* Rating */}
        <div className="flex items-center gap-2 mt-3">
          <div className="flex items-center gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                className="w-3 h-3"
                fill={i < Math.round(avgRating) ? "#ffaa00" : "transparent"}
                stroke={i < Math.round(avgRating) ? "#ffaa00" : "rgba(255,255,255,0.15)"}
                strokeWidth={1.5}
              />
            ))}
          </div>
          <span className="text-xs font-bold text-white tabular-nums">{avgRating.toFixed(1)}</span>
          <span className="text-[10px] text-slate-500">({totalReviews} reviews)</span>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-white/[0.06]">
          <StatItem icon={ShoppingBag} label="Sales" value={totalSales.toLocaleString()} color="text-[#00ff88]/70" />
          <StatItem icon={Star} label="Rating" value={avgRating.toFixed(1)} color="text-[#ffaa00]/70" />
          <StatItem icon={BarChart3} label="Strategies" value={String(activeStrategies)} color="text-[#00f0ff]/70" />
        </div>

        {/* CTA */}
        <Link href={profileHref} className="mt-4 flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-white/[0.08] text-slate-400 hover:text-white hover:bg-white/[0.04] hover:border-white/[0.14] transition-all text-xs font-semibold">
          View Profile
          <ExternalLink className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}

export function MockSellerProfileCard() {
  return <SellerProfileCard {...MOCK_SELLER} />;
}
