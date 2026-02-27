"use client";

import type { TradingSignal } from "@/types/swarm";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Radio } from "lucide-react";

const directionBadge: Record<string, BadgeVariant> = {
  LONG: "success",
  SHORT: "danger",
  NEUTRAL: "neutral",
};

const statusBadge: Record<string, BadgeVariant> = {
  approved: "success",
  rejected: "danger",
  pending: "warning",
  executed: "info",
  expired: "neutral",
};

export function SignalFeed({ signals }: { signals: TradingSignal[] }) {
  if (!signals.length) {
    return (
      <EmptyState
        icon={<Radio className="w-6 h-6 text-[var(--u2-text-muted)]" />}
        title="No signals yet"
        description="Run a scan to generate signals."
      />
    );
  }

  return (
    <div className="space-y-2" aria-live="polite" aria-label="Trading signals feed">
      {signals.map((signal) => (
        <div
          key={signal.id}
          className="bg-slate-800/50 border border-white/5 rounded-lg p-3 flex items-center gap-4 hover:border-white/10 transition-colors"
        >
          <Badge variant={directionBadge[signal.direction] || "neutral"} size="sm">
            {signal.direction}
          </Badge>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">{signal.symbol}</span>
              <span className="text-xs text-slate-500">{signal.timeframe}</span>
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              {signal.entry_price ? `Entry: ${signal.entry_price.toFixed(2)}` : ""}
              {signal.stop_loss ? ` | SL: ${signal.stop_loss.toFixed(2)}` : ""}
              {signal.take_profit ? ` | TP: ${signal.take_profit.toFixed(2)}` : ""}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-xs font-medium text-slate-300">
              {(signal.confidence * 100).toFixed(0)}%
            </div>
            <Badge variant={statusBadge[signal.status] || "neutral"} size="sm">
              {signal.status}
            </Badge>
          </div>
          <div className="text-xs text-slate-600 shrink-0">
            {new Date(signal.created_at).toLocaleTimeString()}
          </div>
        </div>
      ))}
    </div>
  );
}
