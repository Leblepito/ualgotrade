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
    prompt: "RSI 30 altına düşünce al, 70 üstüne çıkınca sat. 4h timeframe, BTCUSDT.",
    color: "text-[#00ff88]",
  },
  {
    name: "EMA Cross",
    level: "Intermediate",
    prompt: "EMA 21 ve EMA 55 cross olduğunda al/sat. Stop-loss ATR 1.5x. 1h timeframe, ETHUSDT.",
    color: "text-[#00f0ff]",
  },
  {
    name: "Bollinger Band Squeeze",
    level: "Advanced",
    prompt: "BB sıkışma sonrası breakout'ta al. Volume önceki 10 bar ortalamasının 2 katı olmalı. 4h BTCUSDT.",
    color: "text-[#ffaa00]",
  },
  {
    name: "SMC + Efloud v2.1",
    level: "Pro",
    prompt: "Smart Money Concepts + Efloud Price Action stratejisi: HTF bias (4H) ile trend belirle. MTF (15m) CHoCH onayı al. Entry TF (5m) Order Block + FVG + OTE (0.618-0.786) confluence zone'da gir. SL swing low/high, TP1 önceki swing, TP2 fib 1.618 extension. Minimum confluence skoru 50. SFP (Swing Failure Pattern) ve Breaker Block onayı bonus. BTCUSDT Futures.",
    color: "text-[#ff3366]",
  },
  {
    name: "SMC Scalp 5M",
    level: "Pro",
    prompt: "5 dakikalık SMC scalping: 1H HTF bias, 15m MTF onay, 5m entry. Order Block near swing + FVG mitigation zone'da giriş. Tight SL (önceki swing), TP1 1:2 R:R, TP2 fib 1.618. Min confluence 50. Body mode aktif (kripto). BTCUSDT Perpetual.",
    color: "text-[#ff3366]",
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
          <h1 className="text-white font-display text-2xl font-bold">Strategy Builder</h1>
          <p className="text-slate-400 text-sm mt-1">
            Describe your trading strategy and let AI generate the code
          </p>
          {isFree && (
            <p className="text-xs text-slate-500 mt-2">
              Free plan: {dailyCount}/{FREE_DAILY_LIMIT} generations today
              {limitReached && (
                <span className="text-[#ffaa00] ml-2">
                  Daily limit reached. Upgrade for unlimited.
                </span>
              )}
            </p>
          )}
        </div>

        {/* Strategy Templates — shown when no messages yet */}
        {messages.length === 0 && (
          <div className="mb-6">
            <h2 className="text-sm font-bold text-slate-400 mb-3">Popular Templates</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {STRATEGY_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.name}
                  type="button"
                  onClick={() => handleSendMessage(tpl.prompt)}
                  className="text-left rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 hover:bg-white/[0.06] hover:border-white/[0.12] transition-all group"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`text-sm font-bold ${tpl.color}`}>{tpl.name}</span>
                  </div>
                  <span className="inline-block text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-slate-400 mb-2">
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
              <div>
                <h3 className="text-sm font-bold text-[#00f0ff] font-display">TradingView Pine Script</h3>
                <p className="text-xs text-slate-400 mt-1">
                  SMC + Efloud v2.1 indicator for TradingView — CHoCH, BOS, Order Blocks, FVG, OTE, SFP
                </p>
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

        {/* Two-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Chat */}
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden flex flex-col min-h-[500px] lg:min-h-[600px]">
            <div className="px-4 py-3 border-b border-white/[0.06]">
              <h2 className="text-white font-display text-sm font-bold">AI Chat</h2>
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
                  "Run Backtest"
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
