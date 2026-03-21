"use client";

import { useState, useEffect } from "react";
import { Coins } from "lucide-react";

interface U2CoinBadgeProps {
  userId: string;
  className?: string;
}

export default function U2CoinBadge({ userId, className = "" }: U2CoinBadgeProps) {
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    if (!userId) return;
    const fetchBalance = async () => {
      try {
        const res = await fetch(`/api/u2coin?action=balance&userId=${encodeURIComponent(userId)}`);
        if (res.ok) {
          const data = await res.json();
          setBalance(data.balance ?? 0);
        }
      } catch {
        /* silent */
      }
    };
    fetchBalance();
  }, [userId]);

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#ffaa00]/10 border border-[#ffaa00]/20 ${className}`}
    >
      <Coins className="w-4 h-4 text-[#ffaa00]" strokeWidth={1.5} />
      <span className="text-sm font-bold text-[#ffaa00] tabular-nums">
        {balance !== null ? balance.toLocaleString() : "---"}
      </span>
      <span className="text-[10px] text-[#ffaa00]/70 font-medium">u2coin</span>
    </div>
  );
}
