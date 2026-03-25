"use client";

import { useState, useCallback } from "react";
import { Navbar } from "@/components/layout/Navbar";
import StrategyChat, { type ChatMessage } from "@/components/strategy/StrategyChat";
import StrategyCodePreview from "@/components/strategy/StrategyCodePreview";
import StrategyParamEditor, { type ParameterDef } from "@/components/strategy/StrategyParamEditor";
import BacktestResultsPanel, { type BacktestResult } from "@/components/strategy/BacktestResultsPanel";
import { useUser } from "@/hooks/useUser";
import { postApi } from "@/lib/fetcher";

const FREE_DAILY_LIMIT = 3;

const STRATEGY_TEMPLATES = [
  {
    name: "RSI Mean Reversion",
    level: "Beginner",
    prompt: "RSI 30 altina dusunce al, 70 ustune cikinca sat. 4h timeframe, BTCUSDT.",
    color: "text-[#00ff88]",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
      </svg>
    ),
    badge: "bg-violet-500/10 text-violet-400 border-violet-500/20",
  },
  {
    name: "EMA Cross",
    level: "Intermediate",
    prompt: "EMA 21 ve EMA 55 cross oldugunda al/sat. Stop-loss ATR 1.5x. 1h timeframe, ETHUSDT.",
    color: "text-[#00f0ff]",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
      </svg>
    ),
    badge: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  },
  {
    name: "Bollinger Squeeze",
    level: "Advanced",
    prompt: "BB sikisma sonrasi breakout'ta al. Volume onceki 10 bar ortalamasinin 2 kati olmali. 4h BTCUSDT.",
    color: "text-[#ffaa00]",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5" />
      </svg>
    ),
    badge: "bg-[#ffaa00]/10 text-[#ffaa00] border-[#ffaa00]/20",
  },
  {
    name: "SMC + Efloud v2.1",
    level: "Pro",
    prompt: "Smart Money Concepts + Efloud Price Action stratejisi: HTF bias (4H) ile trend belirle. MTF (15m) CHoCH onayi al. Entry TF (5m) Order Block + FVG + OTE (0.618-0.786) confluence zone'da gir. SL swing low/high, TP1 onceki swing, TP2 fib 1.618 extension. Minimum confluence skoru 50. SFP (Swing Failure Pattern) ve Breaker Block onayi bonus. BTCUSDT Futures.",
    color: "text-[#ff3366]",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
      </svg>
    ),
    badge: "bg-[#ff3366]/10 text-[#ff3366] border-[#ff3366]/20",
  },
  {
    name: "SMC Scalp 5M",
    level: "Pro",
    prompt: "5 dakikalik SMC scalping: 1H HTF bias, 15m MTF onay, 5m entry. Order Block near swing + FVG mitigation zone'da giris. Tight SL (onceki swing), TP1 1:2 R:R, TP2 fib 1.618. Min confluence 50. Body mode aktif (kripto). BTCUSDT Perpetual.",
    color: "text-[#ff3366]",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
      </svg>
    ),
    badge: "bg-[#ff3366]/10 text-[#ff3366] border-[#ff3366]/20",
  },
];

export default function StrategyBuilderClient() {
  const { planCode } = useUser();
  const isFree = planCode === "free";

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [pythonCode, setPythonCode] = useState("");
  const [jsCode, setJsCode] = useState("");
  const [parameters, setParameters] = useState<Record<string, ParameterDef>>({});
  const [paramValues, setParamValues] = useState<Record<string, number>>({});
  const [backtestResult, setBacktestResult] = useState<BacktestResult | null>(null);
  const [isBacktesting, setIsBacktesting] = useState(false);
  const [dailyCount, setDailyCount] = useState(0);
  const [strategyId, setStrategyId] = useState<string | null>(null);

  const hasCode = !!(pythonCode || jsCode);
  const limitReached = isFree && dailyCount >= FREE_DAILY_LIMIT;

  const handleSendMessage = useCallback(async (content: string) => {
    if (limitReached) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const data = await postApi<{
        message?: string;
        explanation?: string;
        python_code?: string;
        js_code?: string;
        parameters?: Record<string, ParameterDef>;
        strategy_id?: string;
      }>("/api/strategies?action=generate", {
        prompt: content,
        strategy_id: strategyId,
        conversation: messages.map((m) => ({ role: m.role, content: m.content })),
      });

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: "assistant",
        content: data.message || data.explanation || "Strategy generated successfully.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, aiMsg]);

      if (data.python_code) setPythonCode(data.python_code);
      if (data.js_code) setJsCode(data.js_code);
      if (data.parameters) {
        setParameters(data.parameters);
        const defaults: Record<string, number> = {};
        for (const [key, def] of Object.entries(data.parameters as Record<string, ParameterDef>)) {
          defaults[key] = def.default;
        }
        setParamValues(defaults);
      }
      if (data.strategy_id) setStrategyId(data.strategy_id);
      setDailyCount((c) => c + 1);
    } catch (e) {
      const errMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: "assistant",
        content: `Error: ${e instanceof Error ? e.message : "Something went wrong. Please try again."}`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  }, [messages, strategyId, limitReached]);

  const handleParamChange = useCallback((key: string, value: number) => {
    setParamValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleRunBacktest = useCallback(async () => {
    if (!strategyId && !pythonCode) return;
    setIsBacktesting(true);
    setBacktestResult(null);

    try {
      const data = await postApi<BacktestResult>("/api/strategies?action=backtest", {
        strategy_id: strategyId,
        python_code: pythonCode,
        parameters: paramValues,
      });
      setBacktestResult(data);
    } catch (e) {
      const errMsg: ChatMessage = {
        id: `bt-err-${Date.now()}`,
        role: "assistant",
        content: `Backtest error: ${e instanceof Error ? e.message : "Failed to run backtest."}`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsBacktesting(false);
    }
  }, [strategyId, pythonCode, paramValues]);

  return (
    <>
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#00f0ff] to-[#0080ff] flex items-center justify-center">
              <svg className="w-4 h-4 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" />
              </svg>
            </div>
            <div>
              <h1 className="text-white font-display text-2xl font-bold">Strategy Builder</h1>
              <p className="text-slate-400 text-sm">
                Describe your trading strategy and let AI generate the code
              </p>
            </div>
          </div>
          {isFree && (
            <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06] text-xs">
              <span className="text-slate-500">
                {dailyCount}/{FREE_DAILY_LIMIT} generations today
              </span>
              {limitReached && (
                <span className="text-[#ffaa00] font-bold">
                  Limit reached — upgrade for unlimited
                </span>
              )}
              {!limitReached && (
                <div className="flex gap-0.5">
                  {[...Array(FREE_DAILY_LIMIT)].map((_, i) => (
                    <span
                      key={i}
                      className={`w-1.5 h-1.5 rounded-full ${i < dailyCount ? "bg-[#00f0ff]" : "bg-white/[0.08]"}`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Strategy Templates */}
        {messages.length === 0 && (
          <div className="mb-6">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Quick Start Templates</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {STRATEGY_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.name}
                  type="button"
                  onClick={() => handleSendMessage(tpl.prompt)}
                  className="text-left rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 hover:bg-white/[0.06] hover:border-white/[0.12] transition-all group"
                >
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center border ${tpl.badge}`}>
                      {tpl.icon}
                    </div>
                    <span className={`text-sm font-bold ${tpl.color}`}>{tpl.name}</span>
                  </div>
                  <span className={`inline-block text-[10px] px-2 py-0.5 rounded-full border ${tpl.badge} mb-2`}>
                    {tpl.level}
                  </span>
                  <p className="text-xs text-slate-500 line-clamp-2 group-hover:text-slate-300 transition-colors">
                    {tpl.prompt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Pine Script Download Banner */}
        {messages.length === 0 && (
          <div className="mb-6 rounded-xl border border-cyan-500/20 bg-cyan-500/[0.03] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#00f0ff]/10 border border-[#00f0ff]/20 flex items-center justify-center">
                  <svg className="w-4 h-4 text-[#00f0ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#00f0ff] font-display">TradingView Pine Script</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    SMC + Efloud v2.1 indicator — CHoCH, BOS, Order Blocks, FVG, OTE, SFP
                  </p>
                </div>
              </div>
              <a
                href="/indicators/U2Algo_SMC_v2.1.pine"
                download
                className="shrink-0 px-4 py-2 rounded-lg border border-[#00f0ff]/30 bg-[#00f0ff]/10 text-[#00f0ff] text-xs font-bold hover:bg-[#00f0ff]/20 transition-colors"
              >
                Download .pine
              </a>
            </div>
          </div>
        )}

        {/* Split workspace layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Chat */}
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden flex flex-col min-h-[500px] lg:min-h-[600px]">
            <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#00f0ff] animate-pulse" />
                <h2 className="text-white font-display text-sm font-bold">AI Chat</h2>
              </div>
              {messages.length > 0 && (
                <span className="text-[10px] text-slate-500 font-mono">
                  {messages.filter((m) => m.role === "user").length} messages
                </span>
              )}
            </div>
            <StrategyChat
              messages={messages}
              onSendMessage={handleSendMessage}
              isLoading={isLoading}
            />
          </div>

          {/* Right: Code + Params + Backtest */}
          <div className="space-y-4">
            <StrategyCodePreview pythonCode={pythonCode} jsCode={jsCode} />

            {Object.keys(parameters).length > 0 && (
              <StrategyParamEditor
                parameters={parameters}
                values={paramValues}
                onChange={handleParamChange}
              />
            )}

            {hasCode && (
              <button
                onClick={handleRunBacktest}
                disabled={isBacktesting}
                className="w-full px-5 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isBacktesting ? (
                  <>
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Running Backtest...
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z" />
                    </svg>
                    Run Backtest
                  </>
                )}
              </button>
            )}

            {backtestResult && <BacktestResultsPanel backtestResult={backtestResult} />}
          </div>
        </div>

        {/* Legal Disclaimer */}
        <div className="mt-8 rounded-xl bg-[#ffaa00]/5 border border-[#ffaa00]/10 p-4 text-center">
          <p className="text-xs text-[#ffaa00]/70">
            AI-generated strategies are not investment advice. Past performance does not guarantee future results. Always do your own research.
          </p>
        </div>
      </main>
    </>
  );
}
