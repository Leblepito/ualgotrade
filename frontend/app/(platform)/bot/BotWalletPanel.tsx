"use client";

import { useState } from "react";
import type { BotStatus, WalletPosition, WalletData, PositionOrders } from "./bot-types";
import { fmtUsd, pnlColor } from "./bot-types";

interface BotWalletPanelProps {
  status: BotStatus | null;
  positions: WalletPosition[];
  wallet: WalletData | null;
  openOrders: PositionOrders[];
  closingSymbol: string | null;
  orderResult: string | null;
  onSetCloseConfirm: (v: { symbol: string; side: string } | null) => void;
  onClosePartial: (symbol: string, side: string, pct: number) => void;
  onSubmitManualOrder: (order: { symbol: string; direction: "LONG" | "SHORT"; amount: string; entry: string; sl: string; tp: string }) => void;
  orderSubmitting: boolean;
  onViewChart?: (symbol: string) => void;
}

export default function BotWalletPanel({
  status,
  positions,
  wallet,
  openOrders,
  closingSymbol,
  orderResult,
  onSetCloseConfirm,
  onClosePartial,
  onSubmitManualOrder,
  orderSubmitting,
  onViewChart,
}: BotWalletPanelProps) {
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [orderSymbol, setOrderSymbol] = useState("BTCUSDT");
  const [orderDirection, setOrderDirection] = useState<"LONG" | "SHORT">("LONG");
  const [orderAmount, setOrderAmount] = useState("");
  const [orderEntry, setOrderEntry] = useState("");
  const [orderSL, setOrderSL] = useState("");
  const [orderTP, setOrderTP] = useState("");

  const submitManualOrder = () => {
    onSubmitManualOrder({
      symbol: orderSymbol,
      direction: orderDirection,
      amount: orderAmount,
      entry: orderEntry,
      sl: orderSL,
      tp: orderTP,
    });
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* New Order Form */}
      <div className="bg-[#0d1117] rounded-xl border border-[#00f0ff]/15 overflow-hidden">
        <button
          aria-label="Toggle new order form"
          aria-expanded={showOrderForm}
          onClick={() => setShowOrderForm(!showOrderForm)}
          className="w-full px-4 py-3 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
        >
          <h2 className="text-sm font-bold text-[#00f0ff] font-display">New Order</h2>
          <span className="text-[10px] text-slate-500">{showOrderForm ? "\u25BC" : "\u25B6"}</span>
        </button>

        {showOrderForm && (
          <div className="px-4 pb-4 space-y-3 border-t border-white/[0.04]">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
              {/* Symbol */}
              <div>
                <label className="text-[9px] text-slate-400 uppercase tracking-widest">Symbol</label>
                <select
                  value={orderSymbol}
                  onChange={(e) => setOrderSymbol(e.target.value)}
                  className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-xs font-mono-nums text-white"
                >
                  {(status?.symbols || ["BTCUSDT", "ETHUSDT", "SOLUSDT"]).map((s) => (
                    <option key={s} value={s}>{s.replace("USDT", "")}</option>
                  ))}
                </select>
              </div>

              {/* Direction */}
              <div>
                <label className="text-[9px] text-slate-400 uppercase tracking-widest">Direction</label>
                <div className="flex gap-1 mt-1">
                  <button
                    onClick={() => setOrderDirection("LONG")}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors ${
                      orderDirection === "LONG" ? "bg-[#00ff88]/20 text-[#00ff88] border border-[#00ff88]/30" : "bg-white/[0.04] text-slate-500 border border-white/[0.08]"
                    }`}
                  >LONG</button>
                  <button
                    onClick={() => setOrderDirection("SHORT")}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors ${
                      orderDirection === "SHORT" ? "bg-[#ff3366]/20 text-[#ff3366] border border-[#ff3366]/30" : "bg-white/[0.04] text-slate-500 border border-white/[0.08]"
                    }`}
                  >SHORT</button>
                </div>
              </div>

              {/* Amount USDT */}
              <div>
                <label className="text-[9px] text-slate-400 uppercase tracking-widest">Amount (USDT)</label>
                <input
                  type="number" value={orderAmount} onChange={(e) => setOrderAmount(e.target.value)}
                  placeholder="500" min="10"
                  className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-base sm:text-xs min-h-[44px] font-mono-nums text-white placeholder:text-slate-500"
                />
              </div>

              {/* Entry Price */}
              <div>
                <label className="text-[9px] text-slate-400 uppercase tracking-widest">Entry Price</label>
                <input
                  type="number" value={orderEntry} onChange={(e) => setOrderEntry(e.target.value)}
                  placeholder="Market Price"
                  className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-base sm:text-xs min-h-[44px] font-mono-nums text-white placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {/* Stop Loss */}
              <div>
                <label className="text-[9px] text-slate-400 uppercase tracking-widest">Stop Loss</label>
                <input
                  type="number" value={orderSL} onChange={(e) => setOrderSL(e.target.value)}
                  placeholder="Auto (bot)"
                  className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-base sm:text-xs min-h-[44px] font-mono-nums text-white placeholder:text-slate-500"
                />
              </div>

              {/* Take Profit */}
              <div>
                <label className="text-[9px] text-slate-400 uppercase tracking-widest">Take Profit</label>
                <input
                  type="number" value={orderTP} onChange={(e) => setOrderTP(e.target.value)}
                  placeholder="Auto (bot)"
                  className="w-full mt-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-base sm:text-xs min-h-[44px] font-mono-nums text-white placeholder:text-slate-500"
                />
              </div>

              {/* Submit */}
              <div className="flex items-end">
                <button
                  onClick={submitManualOrder}
                  disabled={orderSubmitting || !orderAmount}
                  className={`w-full py-2 rounded-lg text-xs font-bold transition-all ${
                    orderDirection === "LONG"
                      ? "bg-[#00ff88]/20 text-[#00ff88] hover:bg-[#00ff88]/30 border border-[#00ff88]/30"
                      : "bg-[#ff3366]/20 text-[#ff3366] hover:bg-[#ff3366]/30 border border-[#ff3366]/30"
                  } disabled:opacity-30`}
                >
                  {orderSubmitting ? "Placing..." : `Open ${orderDirection}`}
                </button>
              </div>
            </div>

            {orderResult && (
              <div className={`text-xs px-3 py-2 rounded-lg ${orderResult.startsWith("Order filled") || orderResult.startsWith("Closed") ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>
                {orderResult}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Asset Balances */}
      {wallet?.balances && wallet.balances.length > 0 && (
        <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-4">
          <p className="text-[10px] uppercase tracking-widest text-slate-400 font-medium mb-3">Asset Balances</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
            {wallet.balances.slice(0, 12).map((b) => (
              <div key={b.asset} className="bg-white/[0.02] rounded-lg px-3 py-2 border border-white/[0.04]">
                <p className="text-[10px] text-slate-500 font-medium">{b.asset}</p>
                <p className="text-sm font-bold font-mono-nums">{b.total.toLocaleString(undefined, { maximumFractionDigits: 4 })}</p>
                {b.locked > 0 && <p className="text-[9px] text-slate-400 font-mono-nums">Locked: {b.locked.toLocaleString()}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Shared Wallet Info — cooperative mode */}
      {status?.cooperative_mode && status?.combined && (
        <div className="flex gap-3">
          <div className="flex-1 bg-zinc-800/50 rounded-lg p-3 border border-zinc-700/50">
            <p className="text-[10px] text-slate-500 uppercase tracking-widest">Allocated</p>
            <p className="text-lg font-semibold font-mono-nums text-white">
              ${(status.combined.shared_wallet_allocated ?? 0).toFixed(2)}
            </p>
          </div>
          <div className="flex-1 bg-zinc-800/50 rounded-lg p-3 border border-zinc-700/50">
            <p className="text-[10px] text-slate-500 uppercase tracking-widest">Available</p>
            <p className="text-lg font-semibold font-mono-nums text-[#00ff88]">
              ${(status.combined.shared_wallet_available ?? 0).toFixed(2)}
            </p>
          </div>
        </div>
      )}

      {/* Full Positions Table */}
      {positions.length > 0 ? (
        <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.04]">
            <h2 className="text-sm font-bold font-display flex items-center gap-2">
              All Positions
              <span className="text-[10px] font-mono-nums bg-[#00f0ff]/10 text-[#00f0ff] px-1.5 py-0.5 rounded">{positions.length}</span>
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-[9px] text-slate-400 uppercase tracking-widest">
                  <th className="px-4 py-2.5">Symbol</th>
                  <th className="px-4 py-2.5">Side</th>
                  <th className="px-4 py-2.5 text-right">Size</th>
                  <th className="px-4 py-2.5 text-right">Entry</th>
                  <th className="px-4 py-2.5 text-right">Mark</th>
                  <th className="px-4 py-2.5 text-right">PnL</th>
                  <th className="px-4 py-2.5 text-right">ROE%</th>
                  <th className="px-4 py-2.5 text-center">Lev</th>
                  <th className="px-4 py-2.5 text-right">Liq. Price</th>
                  <th className="px-4 py-2.5 text-right">Source</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {positions.map((p) => (
                  <tr key={p.symbol + p.side} className="border-t border-white/[0.03] hover:bg-[#00f0ff]/[0.02] transition-colors">
                    <td className="px-4 py-2.5 text-sm font-bold font-mono-nums">{p.symbol.replace("USDT", "")}</td>
                    <td className="px-4 py-2.5">
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm ${p.side === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>{p.side}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="text-xs font-mono-nums text-slate-300">{Math.abs(p.position_amt)} <span className="text-[9px] text-slate-400">{p.symbol.replace("USDT", "")}</span></div>
                      <div className="text-[10px] font-mono-nums text-slate-500">${fmtUsd(Math.abs(p.notional))} USDT</div>
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs font-mono-nums">${fmtUsd(p.entry_price)}</td>
                    <td className="px-4 py-2.5 text-right text-xs font-mono-nums">${fmtUsd(p.mark_price)}</td>
                    <td className={`px-4 py-2.5 text-right text-xs font-bold font-mono-nums ${pnlColor(p.unrealized_pnl)}`}>
                      <div>{p.unrealized_pnl >= 0 ? "+" : ""}${fmtUsd(p.unrealized_pnl)}</div>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <div className="w-12 h-1 bg-white/[0.04] rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${(p.roe_pct ?? 0) >= 0 ? "bg-[#00ff88]" : "bg-[#ff3366]"}`} style={{ width: `${Math.min(100, Math.abs(p.roe_pct ?? 0))}%` }} />
                        </div>
                        <span className={`text-[10px] font-bold font-mono-nums ${pnlColor(p.roe_pct)}`}>
                          {(p.roe_pct ?? 0) >= 0 ? "+" : ""}{(p.roe_pct ?? 0).toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span className="text-[10px] font-bold text-[#ffaa00] bg-[#ffaa00]/10 px-1.5 py-0.5 rounded-sm font-mono-nums">{p.leverage}x</span>
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs font-mono-nums text-[#ff3366]/60">${fmtUsd(p.liquidation_price)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                        (p as WalletPosition & { source?: string }).source === "hedge"
                          ? "bg-orange-500/20 text-orange-400"
                          : "bg-blue-500/20 text-blue-400"
                      }`}>
                        {(p as WalletPosition & { source?: string }).source === "hedge" ? "Hedge" : "EW-SMC"}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {onViewChart && (
                          <button
                            onClick={() => onViewChart(p.symbol)}
                            className="text-[9px] font-bold px-2 py-1 rounded bg-[#00f0ff]/10 text-cyan-400 hover:text-cyan-300 hover:bg-[#00f0ff]/20 transition-colors"
                          >
                            Chart
                          </button>
                        )}
                        <button
                          onClick={() => onSetCloseConfirm({ symbol: p.symbol, side: p.side })}
                          disabled={closingSymbol === p.symbol}
                          className="text-[9px] font-bold px-2 py-1 rounded bg-[#ff3366]/10 text-[#ff3366] hover:bg-[#ff3366]/20 transition-colors disabled:opacity-30"
                        >
                          {closingSymbol === p.symbol ? "..." : "Close"}
                        </button>
                        <div className="relative group">
                          <button aria-label="More position actions" className="text-[9px] text-slate-500 hover:text-white px-1 py-1">{"\u22EF"}</button>
                          <div className="hidden group-hover:block absolute right-0 top-full z-10 bg-[#1a1f2e] border border-white/[0.08] rounded-lg shadow-xl py-1 min-w-[100px]">
                            {[25, 50, 75].map((pct) => (
                              <button key={pct} onClick={() => onClosePartial(p.symbol, p.side, pct)}
                                className="block w-full text-left px-3 py-1.5 text-[10px] text-slate-400 hover:text-white hover:bg-white/[0.04]">
                                Close {pct}%
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-12 text-center">
          <p className="text-slate-400 text-sm">No open positions</p>
          <p className="text-[10px] text-slate-500 mt-1">Start the bot to begin trading</p>
        </div>
      )}

      {/* Open Orders (Exchange-Verified) */}
      {openOrders.length > 0 && (
        <div className="bg-[#0d1117] rounded-xl border border-[#ffaa00]/15 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#ffaa00]/10 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#ffaa00] font-display flex items-center gap-2">
              Open Orders (Exchange)
              <span className="text-[10px] font-mono-nums bg-[#ffaa00]/10 text-[#ffaa00] px-1.5 py-0.5 rounded">
                {openOrders.reduce((s, o) => s + o.exchange_order_count, 0)}
              </span>
            </h2>
          </div>
          <div className="divide-y divide-white/[0.03]">
            {openOrders.map((pos) => (
              <div key={pos.symbol + pos.position_side} className="px-4 py-3">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-sm font-bold font-mono-nums">{pos.symbol.replace("USDT", "")}</span>
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm ${pos.direction === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>
                    {pos.direction}
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono-nums">qty: {pos.quantity}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {pos.exchange_orders.map((o) => (
                    <div
                      key={o.order_id}
                      className={`rounded-lg px-3 py-2 border ${o.type === "SL" ? "bg-[#ff3366]/5 border-[#ff3366]/20" : "bg-[#00ff88]/5 border-[#00ff88]/20"}`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[9px] font-bold ${o.type === "SL" ? "text-[#ff3366]" : "text-[#00ff88]"}`}>
                          {o.type === "SL" ? "SL" : "TP"}
                        </span>
                        <span className="text-[9px] text-slate-400">{o.status}</span>
                      </div>
                      <p className="text-xs font-mono-nums mt-1">${fmtUsd(o.trigger_price)}</p>
                      <p className="text-[10px] text-slate-500 font-mono-nums">qty: {o.quantity}</p>
                    </div>
                  ))}
                  {pos.exchange_order_count === 0 && (
                    <div className="col-span-4 text-[10px] text-[#ff3366]/60">No orders on exchange — verify loop will fix</div>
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
