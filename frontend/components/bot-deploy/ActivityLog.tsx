"use client";

interface Trade {
  id: string;
  side: string;
  symbol: string;
  entry_price: number;
  exit_price: number | null;
  quantity: number;
  pnl: number | null;
  pnl_pct: number | null;
  is_paper: boolean;
  status: string;
  opened_at: string;
  closed_at: string | null;
}

interface ActivityLogProps {
  trades: Trade[];
  loading?: boolean;
  onLoadMore?: () => void;
  hasMore?: boolean;
}

export default function ActivityLog({ trades, loading, onLoadMore, hasMore }: ActivityLogProps) {
  if (trades.length === 0 && !loading) {
    return (
      <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-8 text-center">
        <p className="text-sm text-slate-500">No trades yet. Start your bot to begin trading.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
      <div className="px-4 py-3 border-b border-white/[0.06]">
        <h3 className="text-sm font-bold text-white font-display">Trade History</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-white/[0.04]">
              <th className="px-4 py-2.5 text-left text-slate-500 font-medium">Date</th>
              <th className="px-4 py-2.5 text-left text-slate-500 font-medium">Action</th>
              <th className="px-4 py-2.5 text-left text-slate-500 font-medium">Symbol</th>
              <th className="px-4 py-2.5 text-right text-slate-500 font-medium">Price</th>
              <th className="px-4 py-2.5 text-right text-slate-500 font-medium">Qty</th>
              <th className="px-4 py-2.5 text-right text-slate-500 font-medium">P&L</th>
              <th className="px-4 py-2.5 text-right text-slate-500 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((t) => (
              <tr key={t.id} className="border-b border-white/[0.03] hover:bg-white/[0.02]">
                <td className="px-4 py-2.5 text-slate-400">
                  {new Date(t.opened_at).toLocaleDateString()}
                </td>
                <td className={`px-4 py-2.5 font-bold ${t.side === "BUY" ? "text-[#00ff88]" : "text-[#ff3366]"}`}>
                  {t.side} {t.is_paper && <span className="text-slate-500 font-normal">(P)</span>}
                </td>
                <td className="px-4 py-2.5 text-white">{t.symbol}</td>
                <td className="px-4 py-2.5 text-right text-slate-300 font-mono">
                  ${(t.exit_price || t.entry_price).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </td>
                <td className="px-4 py-2.5 text-right text-slate-300 font-mono">{t.quantity}</td>
                <td className={`px-4 py-2.5 text-right font-bold font-mono ${
                  t.pnl === null ? "text-slate-500" : t.pnl >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"
                }`}>
                  {t.pnl !== null ? `$${t.pnl >= 0 ? "+" : ""}${t.pnl.toFixed(2)}` : "—"}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${
                    t.status === "open" ? "bg-[#00f0ff]/10 text-[#00f0ff]" :
                    t.status === "filled" || t.status === "closed" ? "bg-white/[0.06] text-slate-400" :
                    "bg-[#ffaa00]/10 text-[#ffaa00]"
                  }`}>
                    {t.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {hasMore && (
        <div className="px-4 py-3 border-t border-white/[0.04] text-center">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loading}
            className="text-xs text-[#00f0ff] hover:text-white transition-colors font-medium"
          >
            {loading ? "Loading..." : "Load More"}
          </button>
        </div>
      )}
    </div>
  );
}
