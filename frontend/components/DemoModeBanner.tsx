"use client";

import { useTradingContext } from "@/contexts/TradingContext";
import { useState } from "react";

export function DemoModeBanner() {
  const { isDemo } = useTradingContext();
  const [dismissed, setDismissed] = useState(false);

  if (isDemo !== true || dismissed) return null;

  return (
    <div className="flex items-center justify-between px-4 py-1.5 bg-amber-500/10 border-b border-amber-500/20 text-xs text-amber-400">
      <span>DEMO MODE — Binance Testnet. No real funds at risk.</span>
      <button onClick={() => setDismissed(true)} className="text-amber-600 hover:text-amber-400 ml-2">x</button>
    </div>
  );
}
