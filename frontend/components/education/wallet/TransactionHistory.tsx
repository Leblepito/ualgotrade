"use client";

interface Transaction {
  date: string;
  amount: number;
  source: string;
  balanceAfter: number;
}

interface TransactionHistoryProps {
  transactions: Transaction[];
}

export default function TransactionHistory({ transactions }: TransactionHistoryProps) {
  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
      <div className="px-4 py-3 border-b border-white/[0.06]">
        <h3 className="text-sm font-bold text-white">Transaction History</h3>
      </div>

      {transactions.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500">No transactions yet.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/[0.06]">
                <th className="text-left px-4 py-2 text-[10px] text-slate-500 font-semibold">Date</th>
                <th className="text-right px-4 py-2 text-[10px] text-slate-500 font-semibold">Amount</th>
                <th className="text-left px-4 py-2 text-[10px] text-slate-500 font-semibold">Source</th>
                <th className="text-right px-4 py-2 text-[10px] text-slate-500 font-semibold">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {transactions.map((tx, i) => (
                <tr key={i} className="hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-2.5 text-xs text-slate-400">{tx.date}</td>
                  <td className={`px-4 py-2.5 text-xs font-bold text-right tabular-nums ${
                    tx.amount >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"
                  }`}>
                    {tx.amount >= 0 ? "+" : ""}{tx.amount.toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-300">{tx.source}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-400 text-right tabular-nums">
                    {tx.balanceAfter.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
