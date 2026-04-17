"use client";

import { useState, useMemo } from "react";
import type { BotStatus, Trade, SetupResult, WalletPosition, BinanceBalance, WalletData, PositionOrders } from "./bot-types";
import { fmtUsd, pnlColor } from "./bot-types";
import { GlassCard, ConfluenceMeter, WaveTimeline } from "./components/VisualExtensions";


/* ── Sub-components ── */

function KpiCard({
  label, value, sub, accent = "cyan", delay = 0,
}: {
  label: string; value: string | number; sub?: string;
  accent?: "cyan" | "green" | "red" | "amber" | "purple"; delay?: number;
}) {
  const accentMap = {
    cyan: "border-t-[#00f0ff]/60",
    green: "border-t-[#00ff88]/60",
    red: "border-t-[#ff3366]/60",
    amber: "border-t-[#ffaa00]/60",
    purple: "border-t-purple-500/60",
  };
  const textMap = {
    cyan: "text-[#00f0ff]",
    green: "text-[#00ff88]",
    red: "text-[#ff3366]",
    amber: "text-[#ffaa00]",
    purple: "text-purple-400",
  };
  return (
    <div
      className={`bg-[#0d1117] border border-white/[0.06] border-t-2 ${accentMap[accent]} rounded-lg p-3 animate-stagger-in`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <p className="text-[10px] uppercase tracking-wider text-slate-500 font-medium">{label}</p>
      <p className={`text-lg font-bold font-mono-nums mt-0.5 ${textMap[accent]}`}>{value}</p>
      {sub && <p className="text-[10px] text-slate-500 mt-0.5">{sub}</p>}
    </div>
  );
}

function TradeRow({ trade }: { trade: Trade }) {
  const isWin = trade.pnl_usdt >= 0;
  const [expanded, setExpanded] = useState(false);
  const setupNames: Record<string, string> = {
    wave3_ob_entry: "Wave 3 + OB",
    wave5_reversal: "Wave 5 Rev",
    corrective_fvg: "Corrective FVG",
    breaker_wave: "Breaker Wave",
    external_sync: "External",
  };
  const setupLabel = setupNames[trade.setup_type] || trade.setup_type.replace(/_/g, " ");
  const entryDate = new Date(trade.entry_time * 1000).toLocaleString("en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const slPct = trade.entry_price > 0 ? Math.abs(trade.stop_loss - trade.entry_price) / trade.entry_price * 100 : 0;
  const tpPct = trade.entry_price > 0 ? Math.abs(trade.take_profit_1 - trade.entry_price) / trade.entry_price * 100 : 0;
  const rr = slPct > 0 ? (tpPct / slPct) : 0;

  return (
    <>
      <tr
        role="button"
        aria-expanded={expanded}
        className="border-b border-white/[0.04] hover:bg-[#00f0ff]/[0.02] transition-colors cursor-pointer group"
        onClick={() => setExpanded(!expanded)}
      >
        <td className="px-3 py-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold font-mono-nums">{trade.symbol.replace("USDT", "")}</span>
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm ${trade.direction === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>
              {trade.direction}
            </span>
          </div>
          <div className="text-[9px] text-slate-400 mt-0.5">{entryDate}</div>
        </td>
        <td className="px-3 py-3">
          <div className="text-[10px] text-[#00f0ff] font-medium">{setupLabel}</div>
          <div className="text-[9px] text-slate-400">{((trade.confidence ?? 0) * 100).toFixed(0)}% | {(rr ?? 0).toFixed(1)}R</div>
        </td>
        <td className="px-3 py-3 text-right">
          <div className="text-xs font-mono-nums">${fmtUsd(trade.entry_price)}</div>
          <div className="text-[9px] text-slate-400">{trade.quantity} | ${trade.position_size_usdt?.toFixed(0) || "—"}</div>
        </td>
        <td className="px-3 py-3 text-right">
          <div className="text-[9px] text-[#ff3366]">SL ${fmtUsd(trade.stop_loss)} ({(slPct ?? 0).toFixed(1)}%)</div>
          <div className="text-[9px] text-[#00ff88]">TP ${fmtUsd(trade.take_profit_1)} ({(tpPct ?? 0).toFixed(1)}%)</div>
        </td>
        <td className={`px-3 py-3 text-right text-sm font-bold font-mono-nums ${isWin ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
          {trade.pnl_usdt !== 0 ? `${isWin ? "+" : ""}$${fmtUsd(trade.pnl_usdt)}` : "—"}
        </td>
        <td className="px-3 py-3 text-right">
          <span className={`text-[10px] px-2 py-0.5 rounded-sm font-medium ${
            trade.status === "open" ? "bg-[#00f0ff]/10 text-[#00f0ff]" :
            trade.status === "stopped" ? "bg-[#ff3366]/10 text-[#ff3366]" :
            "bg-[#00ff88]/10 text-[#00ff88]"
          }`}>
            {trade.status}
          </span>
          <div className="text-[9px] text-slate-500 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity">{expanded ? "COLLAPSE" : "EXPAND"}</div>
        </td>
        <td className="px-3 py-3 text-right">
          <span className={`text-[10px] px-1.5 py-0.5 rounded ${
            (trade as Trade & { source?: string }).source === "hedge"
              ? "bg-orange-500/20 text-orange-400"
              : "bg-blue-500/20 text-blue-400"
          }`}>
            {(trade as Trade & { source?: string }).source === "hedge" ? "Hedge" : "EW-SMC"}
          </span>
        </td>
      </tr>
      {expanded && (
        <tr className="border-b border-white/[0.04] bg-[#080c14]">
          <td colSpan={6} className="px-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-[10px] text-slate-400 uppercase tracking-widest mb-2 font-display">Algorithm Analysis</div>
                <div className="space-y-1.5">
                  {trade.reasoning?.length > 0 ? trade.reasoning.map((r, i) => (
                    <div key={i} className="text-[11px] text-slate-400 flex items-start gap-1.5">
                      <span className="text-[#00f0ff] mt-0.5 text-[8px]">&#9656;</span>
                      <span>{r}</span>
                    </div>
                  )) : (
                    <div className="text-[11px] text-slate-400">No reasoning data</div>
                  )}
                </div>
                <div className="mt-3 flex gap-2 flex-wrap">
                  <span className="text-[9px] bg-purple-500/10 text-purple-400 px-2 py-0.5 rounded-sm font-mono-nums">Score: {(trade.score ?? 0).toFixed(0)}</span>
                  <span className="text-[9px] bg-[#ffaa00]/10 text-[#ffaa00] px-2 py-0.5 rounded-sm font-mono-nums">SL #{trade.sl_order_id || "—"}</span>
                  <span className="text-[9px] bg-[#ffaa00]/10 text-[#ffaa00] px-2 py-0.5 rounded-sm font-mono-nums">TP #{trade.tp1_order_id || "—"}</span>
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 uppercase tracking-widest mb-2 font-display">Entries ({trade.entries?.length || 1})</div>
                {trade.entries?.length > 0 ? (
                  <div className="space-y-2">
                    {trade.entries.map((e, i) => (
                      <div key={i} className="bg-[#0d1117] rounded-md p-2.5 border border-white/[0.04]">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[10px] font-bold text-[#00f0ff] font-display">Entry #{i + 1} · {e.timeframe}</span>
                          <span className="text-[10px] text-slate-500 font-mono-nums">{e.quantity}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-[9px] font-mono-nums">
                          <div><span className="text-slate-400">Entry</span> <span className="text-slate-300">${fmtUsd(e.entry_price)}</span></div>
                          <div><span className="text-[#ff3366]">SL</span> <span className="text-slate-400">${fmtUsd(e.stop_loss)}</span></div>
                          <div><span className="text-[#00ff88]">TP</span> <span className="text-slate-400">${fmtUsd(e.take_profit)}</span></div>
                        </div>
                        <div className="flex gap-3 mt-1.5">
                          {e.sl_order_id ? <span className="text-[8px] text-[#00ff88]">SL #{e.sl_order_id}</span> : <span className="text-[8px] text-[#ff3366]">NO SL</span>}
                          {e.tp_order_id ? <span className="text-[8px] text-[#00ff88]">TP #{e.tp_order_id}</span> : <span className="text-[8px] text-[#ff3366]">NO TP</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-400">Single entry (legacy)</div>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function SetupCard({ setup }: { setup: SetupResult }) {
  return (
    <GlassCard glowColor={setup.direction === "LONG" ? "green" : "red"} className="p-4 overflow-hidden group">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <ConfluenceMeter score={setup.score ?? 0} size={44} />
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                setup.direction === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20" : "bg-[#ff3366]/10 text-[#ff3366] border border-[#ff3366]/20"
              }`}>{setup.direction}</span>
              <span className="text-xs font-bold text-slate-200 tracking-tight">{setup.setup_type.replace(/_/g, " ")}</span>
            </div>
            <div className="text-[9px] text-slate-500 font-mono-nums font-bold tracking-widest uppercase">Precision Entry</div>
          </div>
        </div>
        <div className="text-right">
          <span className="text-2xl font-black text-white font-mono-nums tracking-tighter">{(setup.score ?? 0).toFixed(0)}</span>
          <div className="text-[8px] text-slate-500 font-bold uppercase -mt-1">Quality</div>
        </div>
      </div>
      
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs font-mono-nums mb-4 bg-white/[0.03] p-2.5 rounded-xl border border-white/[0.05]">
        <div className="flex justify-between border-b border-white/[0.05] pb-1"><span className="text-slate-500">Entry</span><span className="text-white font-bold">${fmtUsd(setup.entry_price)}</span></div>
        <div className="flex justify-between border-b border-white/[0.05] pb-1"><span className="text-slate-500">SL</span><span className="text-[#ff3366] font-bold">${fmtUsd(setup.stop_loss)}</span></div>
        <div className="flex justify-between"><span className="text-slate-500">TP1</span><span className="text-[#00ff88] font-bold">${fmtUsd(setup.take_profit_1)}</span></div>
        <div className="flex justify-between"><span className="text-slate-500">R:R</span><span className="text-[#ffaa00] font-bold">{(setup.risk_reward ?? 0).toFixed(1)}x</span></div>
      </div>

      {setup.reasoning.length > 0 && (
        <div className="space-y-1.5 border-t border-white/[0.06] pt-3">
          {setup.reasoning.slice(0, 3).map((r, i) => (
            <div key={i} className="flex items-start gap-2 group/reason">
              <div className={`w-1 h-1 rounded-full mt-1.5 shrink-0 ${setup.direction === "LONG" ? "bg-[#00ff88]" : "bg-[#ff3366]"}`} />
              <p className="text-[10px] text-slate-400 leading-relaxed group-hover/reason:text-slate-200 transition-colors">{r}</p>
            </div>
          ))}
        </div>
      )}
    </GlassCard>
  );
}

/* ================================================================== */
/*  BotStatusPanel — Overview tab content                               */
/* ================================================================== */

interface BotStatusPanelProps {
  status: BotStatus | null;
  positions: WalletPosition[];
  balance: BinanceBalance | null;
  wallet: WalletData | null;
  trades: Trade[];
  openOrders?: PositionOrders[];
  closingSymbol: string | null;
  onSetCloseConfirm: (v: { symbol: string; side: string } | null) => void;
  onClosePartial: (symbol: string, side: string, pct: number) => void;
  onSetTab: (tab: "positions") => void;
}

export { KpiCard, TradeRow, SetupCard };

export default function BotStatusPanel({
  status,
  positions,
  balance,
  wallet,
  openOrders,
  closingSymbol,
  onSetCloseConfirm,
  onClosePartial,
  onSetTab,
}: BotStatusPanelProps) {
  // O(1) lookup map for position orders
  const ordersByKey = useMemo(() => {
    const map = new Map<string, PositionOrders>();
    for (const o of openOrders ?? []) map.set(`${o.symbol}-${o.position_side}`, o);
    return map;
  }, [openOrders]);

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Wave Context Bar */}
      {(status?.active_trades ?? 0) > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <WaveTimeline 
              currentWave={3} // Static mock for visual preview, should come from status.wave_context
              trend={positions[0]?.side === "LONG" ? "bullish" : "bearish"} 
            />
          </div>
          <GlassCard glowColor="purple" className="p-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-500 tracking-widest">Bot Health</p>
              <p className="text-sm font-black text-[#00ff88]">OPTIMAL</p>
            </div>
            <div className="flex gap-1">
              {[1, 2, 3].map(i => <div key={i} className="w-1.5 h-4 bg-[#00ff88] rounded-full animate-pulse" style={{ animationDelay: `${i * 200}ms` }} />)}
            </div>
          </GlassCard>
        </div>
      )}

      {/* PnL Summary Cards */}
      {status && (
        <>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <KpiCard
            label="Daily P&L"
            value={`${(status.daily_pnl || 0) >= 0 ? "+" : ""}${(status.daily_pnl || 0).toFixed(2)}`}
            accent={(status.daily_pnl || 0) >= 0 ? "green" : "red"}
          />
          <KpiCard
            label={status.cooperative_mode ? "Combined PnL" : "Total P&L"}
            value={`${((status.cooperative_mode ? status.combined?.total_pnl : status.total_pnl) || 0) >= 0 ? "+" : ""}$${((status.cooperative_mode ? status.combined?.total_pnl : status.total_pnl) || 0).toFixed(2)}`}
            accent={((status.cooperative_mode ? status.combined?.total_pnl : status.total_pnl) || 0) >= 0 ? "green" : "red"}
            sub={status.cooperative_mode ? "EW-SMC + Hedge" : undefined}
          />
          <KpiCard
            label="Win Rate"
            value={`${(status.win_rate || 0).toFixed(1)}%`}
            sub={`${status.win_count || 0}W / ${status.loss_count || 0}L`}
            accent={(status.win_rate || 0) >= 50 ? "green" : "amber"}
          />
          <KpiCard
            label="Profit Factor"
            value={`${(status.profit_factor || 0).toFixed(2)}x`}
            accent={(status.profit_factor || 0) >= 1.5 ? "green" : "red"}
          />
        </div>

          {/* Cooperative Mode — additional KPIs */}
          {status.cooperative_mode && status.hedge && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <KpiCard
                label="Market Regime"
                value={status.hedge.market_regime}
                accent={
                  status.hedge.market_regime === "RANGING" ? "green" :
                  status.hedge.market_regime === "TRENDING" ? "red" : "amber"
                }
              />
              <KpiCard
                label="Hedge PnL"
                value={`$${(status.hedge.hedge_pnl ?? 0).toFixed(2)}`}
                accent={(status.hedge.hedge_pnl ?? 0) >= 0 ? "green" : "red"}
              />
              <KpiCard
                label="Hedge Positions"
                value={String(status.hedge.active_hedges ?? 0)}
                accent="cyan"
              />
              <KpiCard
                label="Wallet Available"
                value={status.combined?.shared_wallet_available != null ? `$${status.combined.shared_wallet_available.toFixed(0)}` : "—"}
                accent="purple"
              />
            </div>
          )}
        </>
      )}

      {/* Unprotected Position Warning */}
      {(() => {
        const unprotected = positions.filter(p => {
          const orders = ordersByKey.get(`${p.symbol}-${p.side}`);
          return !orders || orders.exchange_order_count === 0;
        });
        return unprotected.length > 0 ? (
          <div className="mb-3 rounded-lg border border-[#ff3366]/25 bg-[#ff3366]/[0.04] px-4 py-2.5 flex items-start gap-3">
            <span className="mt-0.5 shrink-0 flex h-5 w-5 items-center justify-center rounded-full bg-[#ff3366]/20">
              <span className="h-2 w-2 rounded-full bg-[#ff3366] animate-pulse" />
            </span>
            <div>
              <p className="text-xs font-bold text-[#ff3366] font-display">Koruma emri yok — SL/TP bekleniyor</p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {unprotected.map(p => p.symbol.replace("USDT", "")).join(", ")} pozisyonları SL/TP emri olmadan açık.
                Reconciler yakında koruma emirlerini yerleştirecek.
              </p>
            </div>
          </div>
        ) : null;
      })()}

      {/* Positions Summary */}
      {positions.length > 0 && (
        <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.04] flex items-center justify-between">
            <h2 className="text-sm font-bold font-display flex items-center gap-2">
              Open Positions
              <span className="text-[10px] font-mono-nums bg-[#00f0ff]/10 text-[#00f0ff] px-1.5 py-0.5 rounded">{positions.length}</span>
            </h2>
            <button onClick={() => onSetTab("positions")} className="text-[10px] text-[#00f0ff] hover:text-[#00d4e0] font-medium transition-colors">View All &#8594;</button>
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
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {positions.slice(0, 5).map((p) => {
                  const orders = ordersByKey.get(`${p.symbol}-${p.side}`);
                  const slOrder = orders?.exchange_orders?.find((o) => o.type === "STOP_MARKET" || o.type === "STOP");
                  const tpOrders = orders?.exchange_orders?.filter((o) => o.type === "TAKE_PROFIT_MARKET" || o.type === "TAKE_PROFIT") ?? [];
                  const hasSealed = !!orders && orders.exchange_order_count > 0;
                  const missingProtection = !slOrder && !tpOrders.length;
                  return (
                  <tr key={p.symbol + p.side} className={`border-t hover:bg-[#00f0ff]/[0.02] transition-colors ${missingProtection ? "border-[#ff3366]/20" : "border-white/[0.03]"}`}>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold font-mono-nums">{p.symbol.replace("USDT", "")}</span>
                        {hasSealed ? (
                          <span className="text-[8px] font-bold px-1 py-0.5 rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20">SEALED</span>
                        ) : missingProtection ? (
                          <span className="text-[8px] font-bold px-1 py-0.5 rounded bg-[#ff3366]/10 text-[#ff3366] border border-[#ff3366]/20 animate-pulse">UNPROTECTED</span>
                        ) : null}
                      </div>
                      {(slOrder || tpOrders.length > 0) ? (
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          {slOrder && (
                            <span className="text-[8px] font-mono-nums text-[#ff3366]" title={`Order #${slOrder.order_id}`}>
                              SL ${fmtUsd(slOrder.trigger_price)}
                            </span>
                          )}
                          {tpOrders.map((tp, i) => (
                            <span key={tp.order_id} className="text-[8px] font-mono-nums text-[#00ff88]" title={`Order #${tp.order_id}`}>
                              TP{i + 1} ${fmtUsd(tp.trigger_price)}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[8px] text-[#ff3366]/70 mt-0.5">Koruma emri eksik!</div>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm ${p.side === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>{p.side}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="text-xs font-mono-nums text-slate-300">{Math.abs(p.position_amt)}</div>
                      <div className="text-[10px] font-mono-nums text-slate-500">${fmtUsd(Math.abs(p.notional))}</div>
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs font-mono-nums">${fmtUsd(p.entry_price)}</td>
                    <td className="px-4 py-2.5 text-right text-xs font-mono-nums">${fmtUsd(p.mark_price)}</td>
                    <td className={`px-4 py-2.5 text-right text-xs font-bold font-mono-nums ${pnlColor(p.unrealized_pnl)}`}>
                      {p.unrealized_pnl >= 0 ? "+" : ""}${fmtUsd(p.unrealized_pnl)}
                    </td>
                    <td className={`px-4 py-2.5 text-right text-xs font-bold font-mono-nums ${pnlColor(p.roe_pct)}`}>
                      {(p.roe_pct ?? 0) >= 0 ? "+" : ""}{(p.roe_pct ?? 0).toFixed(2)}%
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span className="text-[10px] font-bold text-[#ffaa00] font-mono-nums">{p.leverage}x</span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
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
                  );
                })}
              </tbody>
            </table>
          </div>
          {positions.length > 5 && (
            <div className="px-4 py-2 border-t border-white/[0.03] text-center">
              <button onClick={() => onSetTab("positions")} className="text-[10px] text-slate-500 hover:text-[#00f0ff] transition-colors">
                +{positions.length - 5} more positions
              </button>
            </div>
          )}
        </div>
      )}

      {positions.length === 0 && !wallet?.error && (
        <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-8 text-center">
          <p className="text-slate-400 text-sm">No open positions</p>
        </div>
      )}

      {/* Pending Orders */}
      {status?.pending_orders && status.pending_orders.length > 0 && (
        <div className="bg-[#0d1117] rounded-xl border border-[#ffaa00]/15 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#ffaa00]/10 flex items-center gap-2">
            <h2 className="text-sm font-bold text-[#ffaa00] font-display">Pending Orders</h2>
            <span className="text-[10px] font-mono-nums bg-[#ffaa00]/10 text-[#ffaa00] px-1.5 py-0.5 rounded">{status.pending_orders.length}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-[9px] text-[#ffaa00]/40 uppercase tracking-widest">
                  <th className="px-4 py-2.5">Symbol</th>
                  <th className="px-4 py-2.5">Dir</th>
                  <th className="px-4 py-2.5 text-right">Entry</th>
                  <th className="px-4 py-2.5 text-right">SL</th>
                  <th className="px-4 py-2.5 text-right">TP1</th>
                  <th className="px-4 py-2.5">Setup</th>
                  <th className="px-4 py-2.5 text-right">Score</th>
                </tr>
              </thead>
              <tbody>
                {status.pending_orders.map((p) => (
                  <tr key={p.order_id} className="border-t border-white/[0.03]">
                    <td className="px-4 py-2.5 text-sm font-bold font-mono-nums">{p.symbol}</td>
                    <td className="px-4 py-2.5">
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-sm ${p.direction === "LONG" ? "bg-[#00ff88]/10 text-[#00ff88]" : "bg-[#ff3366]/10 text-[#ff3366]"}`}>{p.direction}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs font-mono-nums text-[#ffaa00]">${fmtUsd(p.entry_price)}</td>
                    <td className="px-4 py-2.5 text-right text-xs font-mono-nums text-[#ff3366]">${fmtUsd(p.stop_loss)}</td>
                    <td className="px-4 py-2.5 text-right text-xs font-mono-nums text-[#00ff88]">${fmtUsd(p.take_profit_1)}</td>
                    <td className="px-4 py-2.5 text-[10px] text-slate-500">{p.setup_type.replace(/_/g, " ")}</td>
                    <td className="px-4 py-2.5 text-right text-sm font-bold text-[#00f0ff] font-mono-nums">{(p.score ?? 0).toFixed(0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Setup Breakdown */}
      {status?.setup_breakdown && Object.keys(status.setup_breakdown).length > 0 && (
        <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-5">
          <h2 className="text-sm font-bold font-display mb-3">Setup Performance</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {Object.entries(status.setup_breakdown).map(([type, data]) => (
              <div key={type} className="flex items-center justify-between bg-white/[0.02] rounded-lg p-3 border border-white/[0.04]">
                <div>
                  <p className="text-sm font-medium text-slate-300 font-display">{type.replace(/_/g, " ")}</p>
                  <p className="text-[10px] text-slate-400 font-mono-nums">{data.count} trades | {data.win_rate}% WR</p>
                </div>
                <span className={`text-sm font-bold font-mono-nums ${pnlColor(data.pnl)}`}>
                  {data.pnl >= 0 ? "+" : ""}${fmtUsd(data.pnl)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Balance warning */}
      {balance && !balance.configured && !wallet?.configured && (
        <div className="rounded-xl border border-[#ffaa00]/20 bg-[#ffaa00]/5 p-4">
          <p className="text-xs text-[#ffaa00] font-medium">
            Binance API keys not configured. Set U2ALGO_BINANCE_TRADE_API_KEY and U2ALGO_BINANCE_TRADE_API_SECRET for live/demo trading.
          </p>
        </div>
      )}
    </div>
  );
}

/* ================================================================== */
/*  Kill Switch Banner                                                   */
/* ================================================================== */

export function KillSwitchBanner({
  reason,
  activatedAt,
  isAdmin,
  onDeactivate,
}: {
  reason: string | null;
  activatedAt: string | null;
  isAdmin: boolean;
  onDeactivate: () => Promise<void>;
}) {
  const [deactivating, setDeactivating] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const handleDeactivate = async () => {
    if (!confirmed) {
      setConfirmed(true);
      return;
    }
    setDeactivating(true);
    try {
      await onDeactivate();
    } finally {
      setDeactivating(false);
      setConfirmed(false);
    }
  };

  const activatedTime = activatedAt
    ? new Date(activatedAt).toLocaleString("en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <div className="mt-4 mb-3 rounded-lg border-2 border-[#ff3366]/50 bg-gradient-to-r from-[#ff3366]/15 via-[#ff3366]/10 to-[#ff3366]/15 px-4 py-3 animate-stagger-in shadow-[0_0_20px_rgba(255,51,102,0.15)]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="text-xl mt-0.5 shrink-0 animate-pulse">&#x1F6D1;</span>
          <div>
            <p className="text-sm font-bold text-[#ff3366] font-display mb-1 animate-pulse">
              KILL SWITCH ACTIVE — All trading halted
            </p>
            {reason && (
              <p className="text-xs text-slate-300 mb-1">
                Reason: <span className="text-[#ff3366]/80">{reason}</span>
              </p>
            )}
            {activatedTime && (
              <p className="text-[10px] text-slate-500 font-mono-nums">
                Activated: {activatedTime}
              </p>
            )}
            <p className="text-[10px] text-slate-500 mt-1">
              No new trades will be opened until the kill switch is manually deactivated by an admin.
            </p>
          </div>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={handleDeactivate}
            disabled={deactivating}
            className={`shrink-0 px-3 py-1.5 rounded text-xs font-bold font-display transition-colors ${
              confirmed
                ? "bg-[#ff3366] text-white hover:bg-[#e0002a]"
                : "border border-[#ff3366]/40 text-[#ff3366] hover:bg-[#ff3366]/10"
            } disabled:opacity-50`}
          >
            {deactivating ? "Deactivating..." : confirmed ? "Confirm Deactivate" : "Deactivate"}
          </button>
        )}
      </div>
    </div>
  );
}
