"use client";

import { useTradingContext } from "@/contexts/TradingContext";

export function PortfolioSummaryBar() {
  const { botStatus, activePositions } = useTradingContext();
  if (!botStatus) return null;

  const wallet = botStatus.wallet;
  const totalBalance = wallet?.total_wallet_balance ?? 0;
  const unrealizedPnl = wallet?.total_unrealized_pnl ?? 0;
  const pnlPct = totalBalance > 0 ? (unrealizedPnl / totalBalance) * 100 : 0;
  const isRunning = botStatus.is_running;

  return (
    <div className="flex items-center gap-4 px-4 py-2 bg-white/[0.02] border-b border-white/5 text-xs font-mono text-slate-400">
      <span>Portfolio: <span className="text-white">${totalBalance.toLocaleString(undefined, {maximumFractionDigits: 2})}</span></span>
      <span>Open: <span className="text-white">{activePositions.length}</span></span>
      <span>
        P&L:{" "}
        <span className={unrealizedPnl >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}>
          {unrealizedPnl >= 0 ? "+" : ""}${unrealizedPnl.toLocaleString(undefined, {maximumFractionDigits: 2})}
          {" "}({pnlPct >= 0 ? "+" : ""}{pnlPct.toFixed(2)}%)
        </span>
      </span>
      <span className="ml-auto">
        Bot: {isRunning
          ? <span className="text-[#00ff88]">Running</span>
          : <span className="text-slate-500">Stopped</span>
        }
      </span>
    </div>
  );
}
