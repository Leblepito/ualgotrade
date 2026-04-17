"use client";

import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";
import { useEffect, useState } from "react";

interface ActivityEvent {
  id: string;
  type: string;
  message: string;
  timestamp: Date;
  severity: "info" | "warn" | "error" | "success";
}

export function ActivityFeed() {
  const { signals, wsStatus } = useSwarmContext();
  const [events, setEvents] = useState<ActivityEvent[]>([]);

  // Convert incoming signals to activity events
  useEffect(() => {
    if (!signals.length) return;
    const latest = signals[0];
    const event: ActivityEvent = {
      id: `sig-${latest.id}`,
      type: latest.status === "approved" ? "signal.approved" : "signal.rejected",
      message: `${latest.symbol} ${latest.direction} — ${latest.status} (${((latest.confidence ?? 0) * 100).toFixed(0)}%)`,
      timestamp: new Date(latest.created_at || Date.now()),
      severity: latest.status === "approved" ? "success" : "info",
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- updating derived state from external signal stream
    setEvents(prev => [event, ...prev].slice(0, 50));
  }, [signals]);

  const severityColors = {
    info: "text-slate-400",
    warn: "text-amber-400",
    error: "text-[#ff3366]",
    success: "text-[#00ff88]",
  };

  return (
    <div className="space-y-1 max-h-[400px] overflow-y-auto">
      {wsStatus !== "connected" && (
        <div className="text-xs text-amber-400 px-2 py-1 bg-amber-500/10 rounded">
          WebSocket: {wsStatus} — using cached data
        </div>
      )}
      {events.length === 0 && (
        <div className="text-xs text-slate-500 p-4 text-center">No activity yet</div>
      )}
      {events.map(e => (
        <div key={e.id} className="flex items-start gap-2 px-2 py-1.5 text-xs hover:bg-white/[0.02] rounded">
          <span className="text-slate-400 shrink-0">{e.timestamp.toLocaleTimeString()}</span>
          <span className={severityColors[e.severity]}>{e.message}</span>
        </div>
      ))}
    </div>
  );
}
