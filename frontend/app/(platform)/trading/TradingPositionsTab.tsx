"use client";

import { useCallback } from "react";
import useSWR from "swr";
import { Wallet, RefreshCw } from "lucide-react";
import { useTradingHub } from "@/contexts/TradingHubContext";
import { fmtUsd, pnlColor, pnlBg } from "@/lib/trading-constants";
import { fetchWallet, fetchOpenOrders } from "@/app/(platform)/bot/bot-types";
import type { WalletData, PositionOrders } from "@/lib/trading-types";

async function loadPositionData(): Promise<{ wallet: WalletData | null; orders: PositionOrders[] }> {
  const [w, o] = await Promise.all([fetchWallet(), fetchOpenOrders()]);
  return { wallet: w, orders: o };
}

/* ── Positions Tab ── */
export default function TradingPositionsTab() {
  const hub = useTradingHub();
  const { data, isLoading: loading, mutate } = useSWR("trading-positions", loadPositionData, {
    refreshInterval: 10_000,
    revalidateOnFocus: false,
  });
  const wallet = data?.wallet ?? null;
  const openOrders = data?.orders ?? [];

  const refresh = useCallback(() => { mutate(); }, [mutate]);

  const positions = hub.activePositions;
  const totalPnl = positions.reduce((sum, p) => sum + p.unrealized_pnl, 0);

  return (
    <div className="space-y-6">
      {/* ── Wallet Summary ── */}
      {wallet && (
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#00f0ff]" />
              <span className="text-sm font-semibold text-white">Wallet</span>
            </div>
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-[10px] text-slate-500 uppercase">Balance</p>
              <p className="text-sm font-bold text-white tabular-nums">
                ${fmtUsd(wallet.total_wallet_balance)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500 uppercase">Available</p>
              <p className="text-sm font-bold text-white tabular-nums">
                ${fmtUsd(wallet.available_balance)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500 uppercase">Unrealized PnL</p>
              <p className={`text-sm font-bold tabular-nums ${pnlColor(totalPnl)}`}>
                {totalPnl >= 0 ? "+" : ""}${fmtUsd(Math.abs(totalPnl))}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500 uppercase">Positions</p>
              <p className="text-sm font-bold text-white tabular-nums">
                {positions.length}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Positions Table ── */}
      <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
        <div className="px-4 py-3 border-b border-white/[0.06]">
          <span className="text-sm font-semibold text-white">Open Positions</span>
        </div>

        {positions.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-500">No open positions</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  <th className="text-left px-4 py-2.5 text-[10px] uppercase tracking-wider text-slate-500 font-medium">Symbol</th>
                  <th className="text-left px-4 py-2.5 text-[10px] uppercase tracking-wider text-slate-500 font-medium">Side</th>
                  <th className="text-right px-4 py-2.5 text-[10px] uppercase tracking-wider text-slate-500 font-medium">Size</th>
                  <th className="text-right px-4 py-2.5 text-[10px] uppercase tracking-wider text-slate-500 font-medium">Entry</th>
                  <th className="text-right px-4 py-2.5 text-[10px] uppercase tracking-wider text-slate-500 font-medium">Mark</th>
                  <th className="text-right px-4 py-2.5 text-[10px] uppercase tracking-wider text-slate-500 font-medium">PnL</th>
                  <th className="text-right px-4 py-2.5 text-[10px] uppercase tracking-wider text-slate-500 font-medium">ROE%</th>
                  <th className="text-right px-4 py-2.5 text-[10px] uppercase tracking-wider text-slate-500 font-medium">Lev</th>
                </tr>
              </thead>
              <tbody>
                {positions.map((p) => (
                  <tr key={`${p.symbol}-${p.side}`} className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.02]">
                    <td className="px-4 py-2.5 font-semibold text-white">{p.symbol}</td>
                    <td className="px-4 py-2.5">
                      <span className={`text-xs font-bold ${p.side === "LONG" || p.side === "BUY" ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                        {p.side}
                      </span>
                    </td>
                    <td className="text-right px-4 py-2.5 tabular-nums text-slate-300">{Math.abs(p.position_amt).toFixed(4)}</td>
                    <td className="text-right px-4 py-2.5 tabular-nums text-slate-300">${fmtUsd(p.entry_price)}</td>
                    <td className="text-right px-4 py-2.5 tabular-nums text-slate-300">${fmtUsd(p.mark_price)}</td>
                    <td className={`text-right px-4 py-2.5 tabular-nums font-bold ${pnlColor(p.unrealized_pnl)}`}>
                      {p.unrealized_pnl >= 0 ? "+" : ""}${fmtUsd(Math.abs(p.unrealized_pnl))}
                    </td>
                    <td className="text-right px-4 py-2.5">
                      <span className={`text-xs px-1.5 py-0.5 rounded ${pnlBg(p.roe_pct)} ${pnlColor(p.roe_pct)} font-bold tabular-nums`}>
                        {p.roe_pct >= 0 ? "+" : ""}{p.roe_pct.toFixed(2)}%
                      </span>
                    </td>
                    <td className="text-right px-4 py-2.5 tabular-nums text-slate-400">{p.leverage}x</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Open Orders ── */}
      {openOrders.length > 0 && (
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.06]">
            <span className="text-sm font-semibold text-white">Open Orders</span>
            <span className="ml-2 text-xs text-slate-400">
              {openOrders.reduce((sum, po) => sum + po.exchange_order_count, 0)} orders
            </span>
          </div>
          <div className="divide-y divide-white/[0.04]">
            {openOrders.map((po) => (
              <div key={`${po.symbol}-${po.position_side}`} className="px-4 py-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">{po.symbol}</span>
                    <span className={`text-xs font-bold ${po.direction === "LONG" ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                      {po.direction}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500">{po.exchange_order_count} orders</span>
                </div>
                <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
                  <span className="text-slate-400">SL: <span className="text-[#ff3366] font-mono">${fmtUsd(po.stop_loss)}</span></span>
                  <span className="text-slate-400">TP1: <span className="text-[#00ff88] font-mono">${fmtUsd(po.take_profit_1)}</span></span>
                  {po.take_profit_2 > 0 && (
                    <span className="text-slate-400">TP2: <span className="text-[#00ff88] font-mono">${fmtUsd(po.take_profit_2)}</span></span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
