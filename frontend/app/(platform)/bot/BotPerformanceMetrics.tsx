"use client";

import type { BotStatus } from "./bot-types";

/* ================================================================== */
/*  Sub-components                                                      */
/* ================================================================== */

function GradeBar({
  distribution,
}: {
  distribution: { A: number; B: number; C: number; rejected: number };
}) {
  const total =
    distribution.A + distribution.B + distribution.C + distribution.rejected;
  if (total === 0)
    return <p className="text-xs text-slate-600">No data yet</p>;

  const grades = [
    { label: "A", count: distribution.A, color: "#00ff88" },
    { label: "B", count: distribution.B, color: "#00f0ff" },
    { label: "C", count: distribution.C, color: "#ffaa00" },
    { label: "Rejected", count: distribution.rejected, color: "#ff3366" },
  ];

  return (
    <div>
      {/* Stacked bar */}
      <div className="h-4 rounded-full overflow-hidden flex">
        {grades
          .filter((g) => g.count > 0)
          .map((g) => (
            <div
              key={g.label}
              style={{
                width: `${(g.count / total) * 100}%`,
                backgroundColor: g.color,
              }}
              className="h-full transition-all duration-500"
              title={`${g.label}: ${g.count}`}
            />
          ))}
      </div>
      {/* Legend */}
      <div className="flex gap-3 mt-2">
        {grades.map((g) => (
          <span
            key={g.label}
            className="flex items-center gap-1 text-[10px] text-slate-400"
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: g.color }}
            />
            {g.label}: {g.count}
          </span>
        ))}
      </div>
    </div>
  );
}

function RejectionReasons({ reasons }: { reasons: Record<string, number> }) {
  const entries = Object.entries(reasons).sort(([, a], [, b]) => b - a);
  const total = entries.reduce((s, [, v]) => s + v, 0);

  const LABELS: Record<string, string> = {
    low_confidence: "Low Confidence (<65%)",
    low_rr: "Low Risk/Reward (<1.5)",
    cooldown: "Cooldown Active",
    max_positions: "Max Positions Reached",
    kill_switch: "Kill Switch Active",
    duplicate: "Duplicate Setup",
    max_daily: "Daily Trade Limit",
  };

  return (
    <div className="space-y-2">
      {entries.map(([key, count]) => {
        const pct = total > 0 ? (count / total) * 100 : 0;
        return (
          <div key={key}>
            <div className="flex justify-between text-[10px] mb-1">
              <span className="text-slate-400">{LABELS[key] ?? key}</span>
              <span className="text-slate-500 font-mono-nums">
                {count} ({pct.toFixed(0)}%)
              </span>
            </div>
            <div className="h-1.5 bg-white/[0.04] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-[#ff3366]/60 transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
      {entries.length === 0 && (
        <p className="text-xs text-slate-600">No rejections recorded</p>
      )}
    </div>
  );
}

function MetricGauge({
  label,
  value,
  max,
  unit,
  color,
}: {
  label: string;
  value: number;
  max: number;
  unit: string;
  color: string;
}) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <div className="text-center">
      <div className="relative w-20 h-20 mx-auto">
        <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
          <circle
            cx="18"
            cy="18"
            r="15.5"
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="3"
          />
          <circle
            cx="18"
            cy="18"
            r="15.5"
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${pct} ${100 - pct}`}
            className="transition-all duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            className="text-sm font-bold font-mono-nums"
            style={{ color }}
          >
            {value.toFixed(1)}
            {unit}
          </span>
        </div>
      </div>
      <p className="text-[10px] text-slate-500 mt-1">{label}</p>
    </div>
  );
}

/* ================================================================== */
/*  Main Component                                                      */
/* ================================================================== */

interface Props {
  status: BotStatus | null;
}

export default function BotPerformanceMetrics({ status }: Props) {
  const grades = status?.setup_grade_distribution;
  const rejections = status?.rejection_reasons;
  const avgConf = status?.avg_confidence_24h;
  const avgRR = status?.avg_risk_reward_24h;

  // Don't render if no data at all
  if (!grades && !rejections && avgConf == null && avgRR == null) return null;

  return (
    <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-5 space-y-5">
      <h2 className="text-sm font-bold font-display">Setup Quality Metrics</h2>

      {/* Gauges row */}
      {(avgConf != null || avgRR != null) && (
        <div className="flex items-center justify-center gap-8">
          {avgConf != null && (
            <MetricGauge
              label="Avg Confidence (24h)"
              value={avgConf}
              max={100}
              unit="%"
              color="#00f0ff"
            />
          )}
          {avgRR != null && (
            <MetricGauge
              label="Avg R:R (24h)"
              value={avgRR}
              max={5}
              unit=""
              color="#00ff88"
            />
          )}
        </div>
      )}

      {/* Grade distribution */}
      {grades && (
        <div>
          <h3 className="text-xs text-slate-500 uppercase tracking-wider mb-2">
            Setup Grade Distribution
          </h3>
          <GradeBar distribution={grades} />
        </div>
      )}

      {/* Rejection reasons */}
      {rejections && Object.keys(rejections).length > 0 && (
        <div>
          <h3 className="text-xs text-slate-500 uppercase tracking-wider mb-2">
            Rejection Reasons
          </h3>
          <RejectionReasons reasons={rejections} />
        </div>
      )}
    </div>
  );
}
