"use client";

import Link from "next/link";

interface CoinStrategyPromptProps {
  symbol: string;
  name: string;
}

/**
 * Conversion hook: appears on every coin page.
 * Pre-fills the Strategy Builder with a relevant prompt for this coin.
 * This is the primary organic-to-conversion funnel.
 */
export default function CoinStrategyPrompt({ symbol, name }: CoinStrategyPromptProps) {
  const prompt = `Create an RSI mean reversion strategy for ${symbol}USDT on 4h timeframe. Buy when RSI drops below 30, sell when it goes above 70, with ATR-based stop loss and 2:1 take profit ratio.`;

  return (
    <div className="rounded-xl bg-gradient-to-r from-[#00f0ff]/10 to-[#0080ff]/10 border border-[#00f0ff]/20 p-6">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xl">🤖</span>
        <h3 className="text-lg font-bold text-white font-display">
          Create an AI Trading Bot for {name}
        </h3>
      </div>
      <p className="text-sm text-slate-400 mb-4">
        Describe your {symbol} trading strategy in plain English. Our AI writes the code,
        backtests it against real market data, and deploys it as a live trading bot.
      </p>

      {/* Example prompt preview */}
      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 mb-4 group">
        <div className="flex items-start gap-3">
          <span className="text-[10px] text-slate-600 uppercase tracking-wider mt-0.5">Example</span>
          <p className="text-xs text-slate-400 font-mono leading-relaxed">{prompt}</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <Link
          href={`/strategies/new?prompt=${encodeURIComponent(prompt)}`}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
          </svg>
          Try This Strategy Free
        </Link>
        <Link
          href="/strategies/new"
          className="inline-flex items-center justify-center px-6 py-3 rounded-xl text-sm font-medium border border-white/[0.1] bg-white/[0.05] text-slate-200 hover:bg-white/[0.1] transition-colors"
        >
          Write Your Own Prompt
        </Link>
      </div>
    </div>
  );
}
