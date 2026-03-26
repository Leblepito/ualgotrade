"use client";

import { Users, UserCheck, Crown, Gem } from "lucide-react";

interface FunnelStage {
  label: string;
  count: number;
  color: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}

interface UserFunnelChartProps {
  stages?: FunnelStage[];
  title?: string;
}

const MOCK_STAGES: FunnelStage[] = [
  { label: "Signups", count: 28450, color: "#00f0ff", icon: Users },
  { label: "Free Users", count: 12847, color: "#0080ff", icon: UserCheck },
  { label: "Pro Plan", count: 2156, color: "#a855f7", icon: Crown },
  { label: "Premium Plan", count: 487, color: "#FFD700", icon: Gem },
];

export function UserFunnelChart({ stages, title = "User Conversion Funnel" }: UserFunnelChartProps) {
  const data = stages && stages.length > 0 ? stages : MOCK_STAGES;
  const maxCount = data[0].count;

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#00f0ff]/60" />
          <h3 className="text-sm font-bold text-white">{title}</h3>
        </div>
        <div className="text-[11px] text-slate-500">
          Overall: <span className="text-white font-bold tabular-nums">{((data[data.length - 1].count / maxCount) * 100).toFixed(1)}%</span>
        </div>
      </div>

      <div className="p-5 space-y-3">
        {data.map((stage, i) => {
          const widthPct = Math.max(8, (stage.count / maxCount) * 100);
          const conversionPct = i > 0 ? ((stage.count / data[i - 1].count) * 100).toFixed(1) : "100";
          const Icon = stage.icon;

          return (
            <div key={i}>
              {/* Conversion arrow between stages */}
              {i > 0 && (
                <div className="flex items-center justify-center py-1">
                  <div className="flex items-center gap-2">
                    <div className="w-px h-3 bg-white/[0.08]" />
                    <span className="text-[9px] text-slate-600 tabular-nums">{conversionPct}% converted</span>
                    <div className="w-px h-3 bg-white/[0.08]" />
                  </div>
                </div>
              )}

              {/* Stage row */}
              <div className="flex items-center gap-3">
                {/* Icon */}
                <div className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center" style={{ backgroundColor: `${stage.color}12`, border: `1px solid ${stage.color}20` }}>
                  <Icon className="w-4 h-4" style={{ color: stage.color }} />
                </div>

                {/* Bar + info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-semibold text-slate-300">{stage.label}</span>
                    <span className="text-xs font-bold text-white tabular-nums">{stage.count.toLocaleString()}</span>
                  </div>
                  <div className="h-6 w-full rounded-lg bg-white/[0.04] overflow-hidden relative">
                    <div
                      className="h-full rounded-lg transition-all duration-700 ease-out flex items-center justify-end pr-2"
                      style={{
                        width: `${widthPct}%`,
                        background: `linear-gradient(90deg, ${stage.color}30, ${stage.color}50)`,
                        borderRight: `2px solid ${stage.color}`,
                      }}
                    >
                      <span className="text-[9px] font-bold tabular-nums" style={{ color: stage.color }}>
                        {((stage.count / maxCount) * 100).toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Summary */}
        <div className="flex items-center justify-between pt-3 mt-2 border-t border-white/[0.06] text-[10px]">
          <span className="text-slate-500">Signup → Premium conversion</span>
          <span className="font-bold tabular-nums" style={{ color: data[data.length - 1].color }}>
            {((data[data.length - 1].count / maxCount) * 100).toFixed(2)}%
          </span>
        </div>
      </div>
    </div>
  );
}

export function MockUserFunnelChart() {
  return <UserFunnelChart stages={MOCK_STAGES} />;
}
