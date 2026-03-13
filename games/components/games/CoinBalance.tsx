"use client";

import Link from "next/link";

type Props = {
  balance: number | null;
};

export default function CoinBalance({ balance }: Props) {
  if (balance === null) return null;

  return (
    <Link
      href="/wallet"
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-500/10 border border-yellow-500/20 hover:bg-yellow-500/20 transition-colors group"
    >
      <span className="text-yellow-400 text-sm">&#x26A1;</span>
      <span className="text-sm font-bold text-yellow-300 group-hover:text-yellow-200 tabular-nums">
        {balance.toLocaleString()}
      </span>
      <span className="text-[10px] font-medium text-yellow-400/70 uppercase">u2C</span>
    </Link>
  );
}
