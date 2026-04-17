"use client";

import type { SealedOrderData } from "@/app/(platform)/bot/bot-types";

interface PositionInfoBarProps {
  seals: SealedOrderData[];
}

export function PositionInfoBar({ seals }: PositionInfoBarProps) {
  if (!seals.length) return null;

  return (
    <div className="space-y-2 mb-3">
      {seals.map((seal) => (
        <SingleSealBar key={seal.trade_id} seal={seal} />
      ))}
    </div>
  );
}

function SingleSealBar({ seal }: { seal: SealedOrderData }) {
  const isLong = seal.position_side !== "SHORT";
  const posSize = seal.position_size_usdt;

  const riskUsdt = isLong
    ? (seal.entry_price - seal.stop_loss) * seal.sl_quantity
    : (seal.stop_loss - seal.entry_price) * seal.sl_quantity;
  const riskPct = posSize > 0 ? (riskUsdt / posSize) * 100 : 0;

  const tp1Profit = isLong
    ? (seal.take_profit_1 - seal.entry_price) * seal.tp1_quantity
    : (seal.entry_price - seal.take_profit_1) * seal.tp1_quantity;
  const tp1Pct = posSize > 0 ? (tp1Profit / posSize) * 100 : 0;

  const tp2Profit = isLong
    ? (seal.take_profit_2 - seal.entry_price) * seal.tp2_quantity
    : (seal.entry_price - seal.take_profit_2) * seal.tp2_quantity;
  const tp2Pct = posSize > 0 ? (tp2Profit / posSize) * 100 : 0;

  const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const fmtPrice = (n: number) =>
    n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 8 });

  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs font-mono">
      <div className="flex items-center gap-3 mb-2 flex-wrap">
        <span
          className={`px-2 py-0.5 rounded text-xs font-bold ${
            isLong
              ? "bg-[#00ff88]/10 text-[#00ff88]"
              : "bg-[#ff3366]/10 text-[#ff3366]"
          }`}
        >
          {isLong ? "LONG" : "SHORT"}
        </span>
        <span className="text-white font-semibold">{seal.symbol}</span>
        <span className="text-slate-400">Bot: {seal.bot_name}</span>
        <span className="text-slate-400">Algo: {seal.setup_type}</span>
        {(seal.confidence ?? 0) > 0 && (
          <span className="text-cyan-400">{((seal.confidence ?? 0) * 100).toFixed(0)}%</span>
        )}
        <span className="ml-auto text-slate-500 flex items-center gap-1">
          SEALED <span className="text-amber-400">&#128274;</span>
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-300">
        <div>
          <span className="text-slate-500">Entry: </span>
          <span className="text-white">${fmtPrice(seal.entry_price)}</span>
        </div>
        <div>
          <span className="text-slate-500">Size: </span>
          <span>{fmt(seal.quantity)} (${fmt(posSize)})</span>
        </div>
        <div>
          <span className="text-slate-500">SL: </span>
          <span className="text-[#ff3366]">
            ${fmtPrice(seal.stop_loss)} (-${fmt(riskUsdt)} / -{fmt(riskPct)}%)
          </span>
        </div>
        <div>
          <span className="text-slate-500">TP1: </span>
          <span className={seal.tp1_filled ? "text-slate-500 line-through" : "text-[#00ff88]"}>
            ${fmtPrice(seal.take_profit_1)} (+${fmt(tp1Profit)} / +{fmt(tp1Pct)}%)
            {seal.tp1_filled && " done"}
          </span>
        </div>
        <div className="sm:col-start-3">
          <span className="text-slate-500">TP2: </span>
          <span className={seal.tp2_filled ? "text-slate-500 line-through" : "text-[#00cc66]"}>
            ${fmtPrice(seal.take_profit_2)} (+${fmt(tp2Profit)} / +{fmt(tp2Pct)}%)
            {seal.tp2_filled && " done"}
          </span>
        </div>
        {seal.sealed_at && (
          <div className="sm:col-start-4">
            <span className="text-slate-500">Sealed: </span>
            <span>{new Date(seal.sealed_at).toLocaleString()}</span>
          </div>
        )}
      </div>
    </div>
  );
}
