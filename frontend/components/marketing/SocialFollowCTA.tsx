"use client";

import { useState } from "react";
import { Twitter, Instagram, Facebook, TrendingUp } from "lucide-react";

const SOCIAL_LINKS = {
  twitter: process.env.NEXT_PUBLIC_SOCIAL_TWITTER || "https://x.com/u2algo",
  instagram: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM || "https://instagram.com/u2algo",
  facebook: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK || "https://facebook.com/u2algo",
};

interface Platform {
  key: keyof typeof SOCIAL_LINKS;
  label: string;
  handle: string;
  icon: React.ReactNode;
  color: string;
  hoverBg: string;
  hoverBorder: string;
  hoverText: string;
  desc: string;
}

const PLATFORMS: Platform[] = [
  {
    key: "twitter",
    label: "X (Twitter)",
    handle: "@u2algo",
    icon: <Twitter className="w-4 h-4" />,
    color: "#00f0ff",
    hoverBg: "hover:bg-sky-400/10",
    hoverBorder: "hover:border-sky-400/40",
    hoverText: "hover:text-sky-400",
    desc: "Daily signals & market analysis",
  },
  {
    key: "instagram",
    label: "Instagram",
    handle: "@u2algo",
    icon: <Instagram className="w-4 h-4" />,
    color: "#ec4899",
    hoverBg: "hover:bg-pink-500/10",
    hoverBorder: "hover:border-pink-500/40",
    hoverText: "hover:text-pink-400",
    desc: "Chart setups & trade ideas",
  },
  {
    key: "facebook",
    label: "Facebook",
    handle: "u2Algo",
    icon: <Facebook className="w-4 h-4" />,
    color: "#6366f1",
    hoverBg: "hover:bg-indigo-500/10",
    hoverBorder: "hover:border-indigo-500/40",
    hoverText: "hover:text-indigo-400",
    desc: "Community & education",
  },
];

export function SocialFollowCTA() {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  return (
    <div
      className="rounded-2xl border mb-10 p-5 sm:p-6"
      style={{
        borderColor: "rgba(255,255,255,0.07)",
        background: "linear-gradient(135deg, rgba(14,165,233,0.04), rgba(99,102,241,0.03))",
      }}
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
        {/* Left: copy */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-6 h-6 rounded-lg bg-sky-500/15 flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
            </div>
            <p className="text-sm font-bold text-white/80">
              Get daily trading insights
            </p>
          </div>
          <p className="text-xs text-white/35 leading-relaxed">
            Follow u2Algo for Elliott Wave analysis, SMC setups, and live AI signal alerts.
          </p>
        </div>

        {/* Right: social buttons */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {PLATFORMS.map((p) => (
            <a
              key={p.key}
              href={SOCIAL_LINKS[p.key]}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Follow on ${p.label}`}
              title={p.desc}
              onMouseEnter={() => setHoveredKey(p.key)}
              onMouseLeave={() => setHoveredKey(null)}
              className={`group relative flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-white/[0.07] text-white/40 transition-all duration-250 ${p.hoverBg} ${p.hoverBorder} ${p.hoverText}`}
            >
              <span className="transition-transform duration-200 group-hover:scale-110">{p.icon}</span>
              <span>{p.label}</span>

              {/* Tooltip on hover */}
              {hoveredKey === p.key && (
                <span
                  className="absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] px-2 py-1 rounded-lg pointer-events-none z-10 font-normal"
                  style={{ background: "rgba(0,0,0,0.75)", color: p.color }}
                >
                  {p.desc}
                </span>
              )}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
