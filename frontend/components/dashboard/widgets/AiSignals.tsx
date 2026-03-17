"use client";

import useSWR from "swr";
import { getJson } from "@/lib/auth";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/Badge";
import { CheckCircle, XCircle, Brain } from "lucide-react";

type SignalStatus = "approved" | "rejected" | "pending";

interface AiSignal {
  id: string;
  symbol: string;
  direction: "LONG" | "SHORT";
  status: SignalStatus;
  confidence: number;
  createdAt: string;
}

function SignalIcon({ status }: { status: SignalStatus }) {
  if (status === "approved")
    return <CheckCircle className="w-4 h-4 text-[hsl(var(--success))] shrink-0" />;
  if (status === "rejected")
    return <XCircle className="w-4 h-4 text-destructive shrink-0" />;
  return <Brain className="w-4 h-4 text-muted-foreground shrink-0" />;
}

export default function AiSignals() {
  const { data, isLoading } = useSWR<AiSignal[]>(
    "/api/signals/recent",
    getJson,
    { refreshInterval: 30000 }
  );

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2 p-1">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-2">
            <Skeleton className="w-4 h-4 rounded-full" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-4 w-10 ml-auto" />
          </div>
        ))}
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center gap-2 py-6 text-muted-foreground">
        <Brain className="w-5 h-5 opacity-40" />
        <span className="text-sm">No recent signals</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1 p-1">
      {data.map((signal) => (
        <div
          key={signal.id}
          className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-muted/40 transition-colors"
        >
          <SignalIcon status={signal.status} />
          <span className="font-mono text-xs font-semibold w-24 truncate">{signal.symbol}</span>
          <Badge
            variant={signal.direction === "LONG" ? "default" : "destructive"}
            className={`w-fit text-[10px] px-1.5 h-4 shrink-0 ${
              signal.direction === "LONG"
                ? "bg-[hsl(var(--success))]/15 text-[hsl(var(--success))] border-[hsl(var(--success))]/30"
                : ""
            }`}
          >
            {signal.direction}
          </Badge>
          <span className="ml-auto font-mono text-xs text-muted-foreground">
            {signal.confidence.toFixed(0)}% conf
          </span>
        </div>
      ))}
    </div>
  );
}
