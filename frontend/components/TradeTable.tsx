"use client";

import { useState, useMemo } from "react";
import type { TradeRecord } from "@/types/backtest";
import { formatCurrency, formatPercent, formatDate } from "@/types/backtest";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ClipboardList } from "lucide-react";

interface TradeTableProps {
  trades: TradeRecord[];
}

type SortField = "id" | "entryDate" | "pnL" | "pnLPercent";
type SortDirection = "asc" | "desc";

function SortIcon({ field, activeField, direction }: { field: SortField; activeField: SortField; direction: SortDirection }) {
  if (activeField !== field) {
    return <span className="text-slate-400 ml-1">{"\u2195"}</span>;
  }
  return <span className="text-[#00f0ff] ml-1">{direction === "asc" ? "\u2191" : "\u2193"}</span>;
}

export function TradeTable({ trades }: TradeTableProps) {
  const [sortField, setSortField] = useState<SortField>("id");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [filter, setFilter] = useState<"all" | "wins" | "losses">("all");

  const sortedTrades = useMemo(() => {
    let filtered = [...trades];

    if (filter === "wins") {
      filtered = filtered.filter((t) => t.pnL > 0);
    } else if (filter === "losses") {
      filtered = filtered.filter((t) => t.pnL <= 0);
    }

    filtered.sort((a, b) => {
      let aVal: number | string;
      let bVal: number | string;

      switch (sortField) {
        case "id":
          aVal = a.id;
          bVal = b.id;
          break;
        case "entryDate":
          aVal = new Date(a.entryDate).getTime();
          bVal = new Date(b.entryDate).getTime();
          break;
        case "pnL":
          aVal = a.pnL;
          bVal = b.pnL;
          break;
        case "pnLPercent":
          aVal = a.pnLPercent;
          bVal = b.pnLPercent;
          break;
        default:
          return 0;
      }

      if (sortDirection === "asc") {
        return aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
      } else {
        return aVal > bVal ? -1 : aVal < bVal ? 1 : 0;
      }
    });

    return filtered;
  }, [trades, sortField, sortDirection, filter]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  if (trades.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList className="w-6 h-6 text-[var(--u2-text-muted)]" />}
        title="No trades executed"
        description="No trades were executed during this backtest"
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="text-xs text-slate-400 font-display">Filter:</span>
        {(["all", "wins", "losses"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              filter === f
                ? "bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30"
                : "bg-white/[0.02] text-slate-400 border border-white/[0.06] hover:border-[#00f0ff]/20"
            }`}
          >
            {f === "all" ? "All" : f === "wins" ? "Winners" : "Losers"}
            <span className="ml-1.5 opacity-70 font-mono-nums">
              ({f === "all" ? trades.length : f === "wins" ? trades.filter((t) => t.pnL > 0).length : trades.filter((t) => t.pnL <= 0).length})
            </span>
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border border-white/[0.06]">
        <table className="w-full text-sm" role="table" aria-label="Backtest trades" aria-rowcount={sortedTrades.length}>
          <thead>
            <tr className="bg-white/[0.02] border-b border-white/[0.06]">
              <th
                className="px-3 py-2.5 text-left font-medium text-slate-400 cursor-pointer hover:text-white transition-colors"
                onClick={() => handleSort("id")}
              >
                # <SortIcon field="id" activeField={sortField} direction={sortDirection} />
              </th>
              <th className="px-3 py-2.5 text-left font-medium text-slate-400">Dir</th>
              <th
                className="px-3 py-2.5 text-left font-medium text-slate-400 cursor-pointer hover:text-white transition-colors"
                onClick={() => handleSort("entryDate")}
              >
                Entry <SortIcon field="entryDate" activeField={sortField} direction={sortDirection} />
              </th>
              <th className="px-3 py-2.5 text-right font-medium text-slate-400">Entry Price</th>
              <th className="px-3 py-2.5 text-right font-medium text-slate-400">Exit Price</th>
              <th className="px-3 py-2.5 text-center font-medium text-slate-400">Exit</th>
              <th
                className="px-3 py-2.5 text-right font-medium text-slate-400 cursor-pointer hover:text-white transition-colors"
                onClick={() => handleSort("pnL")}
              >
                P&L <SortIcon field="pnL" activeField={sortField} direction={sortDirection} />
              </th>
              <th
                className="px-3 py-2.5 text-right font-medium text-slate-400 cursor-pointer hover:text-white transition-colors"
                onClick={() => handleSort("pnLPercent")}
              >
                P&L % <SortIcon field="pnLPercent" activeField={sortField} direction={sortDirection} />
              </th>
              <th className="px-3 py-2.5 text-left font-medium text-slate-400 hidden lg:table-cell">Signal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {sortedTrades.map((trade) => {
              const isProfit = trade.pnL > 0;
              return (
                <tr key={trade.id} className="hover:bg-[#00f0ff]/[0.02] transition-colors">
                  <td className="px-3 py-2.5 text-slate-400 font-mono-nums">{trade.id}</td>
                  <td className="px-3 py-2.5">
                    <Badge variant={trade.direction === "LONG" ? "default" : "destructive"}>
                      {trade.direction}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-slate-400 whitespace-nowrap font-mono-nums">
                    {formatDate(trade.entryDate)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-slate-400 font-mono-nums">
                    {(trade.entryPrice ?? 0).toFixed(2)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-slate-400 font-mono-nums">
                    {(trade.exitPrice ?? 0).toFixed(2)}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <ExitReasonBadge reason={trade.exitReason} />
                  </td>
                  <td className={`px-3 py-2.5 text-right font-medium font-mono-nums ${isProfit ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                    {formatCurrency(trade.pnL)}
                  </td>
                  <td className={`px-3 py-2.5 text-right font-medium font-mono-nums ${isProfit ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                    {formatPercent(trade.pnLPercent)}
                  </td>
                  <td className="px-3 py-2.5 text-slate-400 text-xs hidden lg:table-cell max-w-[200px] truncate">
                    {trade.signalSource}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="font-mono-nums">
          Showing {sortedTrades.length} of {trades.length} trades
        </span>
        <span className="font-mono-nums">
          Total Fees: {formatCurrency(trades.reduce((sum, t) => sum + t.fees, 0))}
        </span>
      </div>
    </div>
  );
}

function ExitReasonBadge({ reason }: { reason: string }) {
  const config: Record<string, { variant: "default" | "destructive" | "secondary" | "outline"; label: string }> = {
    TP: { variant: "default", label: "TP" },
    SL: { variant: "destructive", label: "SL" },
    Signal: { variant: "secondary", label: "Signal" },
    EndOfData: { variant: "outline", label: "End" },
  };

  const { variant, label } = config[reason] || config.EndOfData;

  return (
    <Badge variant={variant}>
      {label}
    </Badge>
  );
}
