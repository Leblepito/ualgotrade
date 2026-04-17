"use client";

interface RiskGaugeProps {
  killSwitchActive: boolean;
  activePositions: number;
  maxPositions?: number;
}

export function RiskGauge({ killSwitchActive, activePositions, maxPositions = 5 }: RiskGaugeProps) {
  const exposurePct = (activePositions / maxPositions) * 100;

  let riskLevel: string;
  let riskColor: string;
  if (killSwitchActive) {
    riskLevel = "KILL SWITCH";
    riskColor = "text-[#ff3366]";
  } else if (exposurePct >= 80) {
    riskLevel = "HIGH";
    riskColor = "text-[#ff3366]";
  } else if (exposurePct >= 50) {
    riskLevel = "MODERATE";
    riskColor = "text-[#ffaa00]";
  } else {
    riskLevel = "LOW";
    riskColor = "text-[#00ff88]";
  }

  return (
    <div className="bg-[#0d1117] border border-white/[0.06] rounded-lg p-4 max-w-[200px] mx-auto sm:max-w-none" aria-label="Risk level">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-white font-display">Risk Level</h3>
        <span className={`text-sm font-bold font-mono-nums ${riskColor}`} aria-live="polite">{riskLevel}</span>
      </div>

      {/* Gauge bar */}
      <div
        className="w-full h-2 bg-[#0a0a0f] rounded-full overflow-hidden mb-3"
        role="meter"
        aria-valuenow={Math.min(Math.round(exposurePct), 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Exposure: ${exposurePct.toFixed(0)}%`}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            killSwitchActive
              ? "bg-[#ff3366] w-full"
              : exposurePct >= 80
              ? "bg-[#ff3366]"
              : exposurePct >= 50
              ? "bg-[#ffaa00]"
              : "bg-[#00ff88]"
          }`}
          style={{ width: killSwitchActive ? "100%" : `${Math.min(exposurePct, 100)}%` }}
        />
      </div>

      <div className="flex justify-between text-xs text-slate-400 font-mono-nums">
        <span>Positions: {activePositions}/{maxPositions}</span>
        <span>Exposure: {exposurePct.toFixed(0)}%</span>
      </div>

      {killSwitchActive && (
        <div className="mt-3 px-3 py-2 bg-[#ff3366]/10 border border-[#ff3366]/20 rounded-lg">
          <p className="text-xs text-[#ff3366] font-medium">
            Kill switch is active. All new trades are halted.
          </p>
        </div>
      )}
    </div>
  );
}
