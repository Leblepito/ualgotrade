"use client";

import { useMemo } from "react";
import { TrendingUp, TrendingDown, Minus, Zap } from "lucide-react";

interface Setup {
  direction: string;
  confidence: number;
  risk_reward: number;
  setup_type: string;
  confluence_count?: number;
}

interface TfResult {
  setups: Setup[];
  error: string | null;
  loading: boolean;
}

interface ConfluencePanelProps {
  timeframes: readonly string[];
  results: Record<string, TfResult>;
  symbol: string;
}

export function ConfluencePanel({ timeframes, results, symbol }: ConfluencePanelProps) {
  const analysis = useMemo(() => {
    let bullish = 0;
    let bearish = 0;
    let neutral = 0;
    let totalConfidence = 0;
    let bestSetup: { tf: string; setup: Setup } | null = null;
    const tfDirections: { tf: string; direction: "LONG" | "SHORT" | "NEUTRAL"; confidence: number; rr: number }[] = [];

    for (const tf of timeframes) {
      const r = results[tf];
      if (!r || r.loading) continue;
      const top = r.setups[0];
      if (top) {
        const dir = top.direction === "LONG" ? "LONG" : top.direction === "SHORT" ? "SHORT" : "NEUTRAL";
        if (dir === "LONG") bullish++;
        else if (dir === "SHORT") bearish++;
        else neutral++;
        totalConfidence += top.confidence ?? 0;
        tfDirections.push({ tf, direction: dir, confidence: top.confidence ?? 0, rr: top.risk_reward ?? 0 });
        if (!bestSetup || (top.confidence ?? 0) > (bestSetup.setup.confidence ?? 0)) {
          bestSetup = { tf, setup: top };
        }
      } else {
        neutral++;
        tfDirections.push({ tf, direction: "NEUTRAL", confidence: 0, rr: 0 });
      }
    }

    const total = bullish + bearish + neutral;
    const avgConfidence = total > 0 ? totalConfidence / (bullish + bearish) : 0;
    const bias: "BULLISH" | "BEARISH" | "MIXED" =
      bullish > bearish && bullish >= 2 ? "BULLISH" :
      bearish > bullish && bearish >= 2 ? "BEARISH" : "MIXED";
    const strength = Math.max(bullish, bearish);
    const confluenceScore = total > 0 ? Math.round((strength / total) * 100) : 0;

    return { bullish, bearish, neutral, bias, confluenceScore, avgConfidence, bestSetup, tfDirections, total };
  }, [timeframes, results]);

  const allLoading = Object.values(results).every((r) => r.loading);
  if (allLoading || analysis.total === 0) return null;

  const biasColor = analysis.bias === "BULLISH" ? "#00ff88" : analysis.bias === "BEARISH" ? "#ff3366" : "#ffaa00";
  const BiasIcon = analysis.bias === "BULLISH" ? TrendingUp : analysis.bias === "BEARISH" ? TrendingDown : Minus;

  return (
    <div
      className="mb-5 rounded-xl border p-4 animate-fade-in"
      style={{ borderColor: `${biasColor}20`, background: `${biasColor}05` }}
    >
      {/* Top row: Bias + Score */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center"
            style={{ background: `${biasColor}15`, border: `1px solid ${biasColor}30` }}
          >
            <BiasIcon className="w-5 h-5" style={{ color: biasColor }} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold font-display" style={{ color: biasColor }}>
                {analysis.bias}
              </span>
              <span className="text-[10px] text-slate-400 font-mono-nums">
                {symbol.replace("USDT", "")}/USDT
              </span>
            </div>
            <p className="text-[10px] text-slate-500">
              {analysis.bullish} bullish · {analysis.bearish} bearish · {analysis.neutral} neutral
            </p>
          </div>
        </div>

        <div className="text-right">
          <div className="flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" style={{ color: biasColor }} />
            <span className="text-lg font-bold font-mono-nums" style={{ color: biasColor }}>
              {analysis.confluenceScore}%
            </span>
          </div>
          <p className="text-[9px] text-slate-500 uppercase tracking-wider">Confluence</p>
        </div>
      </div>

      {/* Timeframe alignment bars */}
      <div className="flex gap-1.5">
        {analysis.tfDirections.map(({ tf, direction, confidence }) => {
          const barColor = direction === "LONG" ? "#00ff88" : direction === "SHORT" ? "#ff3366" : "rgba(255,255,255,0.1)";
          const barHeight = direction === "NEUTRAL" ? 20 : Math.max(20, confidence * 60);
          return (
            <div key={tf} className="flex-1 flex flex-col items-center gap-1">
              <div
                className="w-full rounded-sm transition-all duration-500"
                style={{
                  height: `${barHeight}px`,
                  background: direction === "NEUTRAL" ? barColor : `${barColor}40`,
                  border: direction !== "NEUTRAL" ? `1px solid ${barColor}60` : undefined,
                }}
              />
              <span className="text-[9px] font-bold font-display text-slate-400">{tf}</span>
              <span
                className="text-[8px] font-bold font-mono-nums"
                style={{ color: direction === "NEUTRAL" ? "rgb(100,116,139)" : barColor }}
              >
                {direction === "NEUTRAL" ? "—" : `${(confidence * 100).toFixed(0)}%`}
              </span>
            </div>
          );
        })}
      </div>

      {/* Best setup callout */}
      {analysis.bestSetup && (
        <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center gap-3">
          <span className="text-[9px] text-slate-500 uppercase tracking-wider font-display">Best Setup</span>
          <span className="text-[10px] font-bold font-display" style={{ color: biasColor }}>
            {analysis.bestSetup.tf} — {analysis.bestSetup.setup.setup_type.replace(/_/g, " ")}
          </span>
          <span className="text-[10px] font-mono-nums text-slate-400">
            R:R {analysis.bestSetup.setup.risk_reward?.toFixed(1)}x · Conf {((analysis.bestSetup.setup.confidence ?? 0) * 100).toFixed(0)}%
          </span>
        </div>
      )}
    </div>
  );
}
