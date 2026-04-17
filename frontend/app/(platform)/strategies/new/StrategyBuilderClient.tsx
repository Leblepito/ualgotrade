"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import StrategyChat, { type ChatMessage } from "@/components/strategy/StrategyChat";
import StrategyCodePreview from "@/components/strategy/StrategyCodePreview";
import StrategyParamEditor, { type ParameterDef } from "@/components/strategy/StrategyParamEditor";
import BacktestResultsPanel, { type BacktestResult } from "@/components/strategy/BacktestResultsPanel";
import { useUser } from "@/hooks/useUser";
import { postApi, ApiError } from "@/lib/fetcher";

/* ------------------------------------------------------------------ */
/*  Step indicator for the "Prompt → Code → Backtest → Deploy" flow    */
/* ------------------------------------------------------------------ */
const PIPELINE_STEPS = [
  { key: "prompt", label: "Describe", icon: "💬" },
  { key: "generate", label: "AI Codes", icon: "🧠" },
  { key: "backtest", label: "Backtest", icon: "📊" },
  { key: "deploy", label: "Deploy", icon: "🚀" },
] as const;

type PipelineStep = (typeof PIPELINE_STEPS)[number]["key"];

/* ------------------------------------------------------------------ */
/*  Templates                                                          */
/* ------------------------------------------------------------------ */
const STRATEGY_TEMPLATES = [
  {
    name: "RSI Mean Reversion",
    level: "Beginner",
    prompt: "Buy when RSI drops below 30, sell when it goes above 70. Use 4h timeframe on BTCUSDT with ATR-based stop loss.",
    color: "text-[#00ff88]",
    badge: "bg-violet-500/10 text-violet-400 border-violet-500/20",
  },
  {
    name: "EMA Crossover",
    level: "Intermediate",
    prompt: "EMA 21 and EMA 55 crossover strategy with ATR 1.5x stop loss. 1h timeframe, ETHUSDT.",
    color: "text-[#00f0ff]",
    badge: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  },
  {
    name: "Bollinger Squeeze",
    level: "Advanced",
    prompt: "Enter on Bollinger Band squeeze breakout when volume exceeds 2x of the 10-bar average. 4h BTCUSDT.",
    color: "text-[#ffaa00]",
    badge: "bg-[#ffaa00]/10 text-[#ffaa00] border-[#ffaa00]/20",
  },
  {
    name: "SMC + Elliott Wave",
    level: "Pro",
    prompt: "Smart Money Concepts + Elliott Wave strategy: 4H trend bias, 15m CHoCH confirmation, 5m entry at Order Block + FVG + OTE confluence. SL at swing, TP1 at previous swing, TP2 at Fib 1.618. BTCUSDT Futures.",
    color: "text-[#ff3366]",
    badge: "bg-[#ff3366]/10 text-[#ff3366] border-[#ff3366]/20",
  },
];

/* ------------------------------------------------------------------ */
/*  Code generation shimmer loader                                     */
/* ------------------------------------------------------------------ */
function GenerationLoader({ step }: { step: string }) {
  return (
    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-6 space-y-4">
      {/* Animated header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00f0ff] to-[#0080ff] flex items-center justify-center animate-pulse">
          <svg className="w-5 h-5 text-black animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        </div>
        <div>
          <p className="text-sm font-bold text-white font-display">
            {step === "generating" ? "AI is writing your strategy..." : "Running backtest..."}
          </p>
          <p className="text-xs text-slate-400">
            {step === "generating" ? "Analyzing your prompt and generating Python code" : "Testing against historical market data"}
          </p>
        </div>
      </div>

      {/* Shimmer code lines */}
      <div className="space-y-2 overflow-hidden">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-3 rounded animate-shimmer"
            style={{
              width: `${40 + Math.random() * 55}%`,
              animationDelay: `${i * 120}ms`,
              background: "linear-gradient(90deg, rgba(0,240,255,0.03) 0%, rgba(0,240,255,0.08) 50%, rgba(0,240,255,0.03) 100%)",
              backgroundSize: "200% 100%",
            }}
          />
        ))}
      </div>

      {/* Glow border effect */}
      <div className="h-px w-full animate-glow-border" style={{
        background: "linear-gradient(90deg, transparent, #00f0ff, transparent)",
        backgroundSize: "200% 100%",
      }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Error Banner                                                       */
/* ------------------------------------------------------------------ */
function ErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div className="rounded-xl bg-[#ff3366]/10 border border-[#ff3366]/20 p-4 flex items-start gap-3 animate-fade-in">
      <div className="w-8 h-8 rounded-lg bg-[#ff3366]/20 flex items-center justify-center flex-shrink-0">
        <svg className="w-4 h-4 text-[#ff3366]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
        </svg>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-[#ff3366]">Strategy generation failed</p>
        <p className="text-xs text-[#ff3366]/70 mt-1">{message}</p>
      </div>
      <button onClick={onDismiss} className="text-[#ff3366]/50 hover:text-[#ff3366] transition-colors">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */
export default function StrategyBuilderClient() {
  const { isFree, hasPlan, isPro, isPremium } = useUser();
  const FREE_DAILY_LIMIT = 3;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [dailyCount, setDailyCount] = useState(0);
  const [pythonCode, setPythonCode] = useState("");
  const [jsCode, setJsCode] = useState("");
  const [parameters, setParameters] = useState<Record<string, ParameterDef>>({});
  const [paramValues, setParamValues] = useState<Record<string, number>>({});
  const [backtestResult, setBacktestResult] = useState<BacktestResult | null>(null);
  const [isBacktesting, setIsBacktesting] = useState(false);
  const [strategyId, setStrategyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const hasCode = !!(pythonCode || jsCode);
  const limitReached = isFree && dailyCount >= FREE_DAILY_LIMIT;

  // Determine current pipeline step
  const currentStep: PipelineStep = backtestResult
    ? "deploy"
    : hasCode
    ? "backtest"
    : messages.length > 0
    ? "generate"
    : "prompt";

  const handleSendMessage = useCallback(async (content: string) => {
    if (limitReached) {
      setErrorMsg("Daily limit reached. Upgrade to Pro for unlimited AI strategy prompts.");
      return;
    }
    setErrorMsg(null);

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
      if (isFree) setDailyCount((c) => c + 1);
    } catch (e) {
      // Handle specific error types
      if (e instanceof ApiError && e.status === 500) {
        setErrorMsg("AI engine is currently unavailable or not configured. Please try again later or contact support.");
      } else {
        const msg = e instanceof Error ? e.message : "Something went wrong. Please try again.";
        setErrorMsg(msg);
      }

      const errMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: "assistant",
        content: e instanceof ApiError && e.status === 500
          ? "I'm temporarily unavailable. The AI engine may be restarting. Please try again in a moment."
          : `Error: ${e instanceof Error ? e.message : "Something went wrong."}`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  }, [messages, strategyId]);

  const handleParamChange = useCallback((key: string, value: number) => {
    setParamValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleRunBacktest = useCallback(async () => {
    if (!strategyId && !pythonCode) return;
    setIsBacktesting(true);
    setBacktestResult(null);
    setErrorMsg(null);

    try {
      const data = await postApi<BacktestResult>("/api/strategies?action=backtest", {
        strategy_id: strategyId,
        python_code: pythonCode,
        parameters: paramValues,
      });
      setBacktestResult(data);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Backtest failed. Please try again.");
    } finally {
      setIsBacktesting(false);
    }
  }, [strategyId, pythonCode, paramValues]);

  return (
    <>
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">

        {/* ─── Hero: "Write your idea, let it become a bot" ─── */}
        {messages.length === 0 && (
          <div className="text-center mb-10 pt-4">
            {/* Pipeline steps indicator */}
            <div className="flex items-center justify-center gap-1 mb-6">
              {PIPELINE_STEPS.map((step, i) => (
                <div key={step.key} className="flex items-center">
                  <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                    currentStep === step.key
                      ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                      : "bg-white/[0.02] border-white/[0.06] text-slate-500"
                  }`}>
                    <span>{step.icon}</span>
                    <span className="hidden sm:inline">{step.label}</span>
                  </div>
                  {i < PIPELINE_STEPS.length - 1 && (
                    <div className="w-6 h-px bg-white/[0.08] mx-1" />
                  )}
                </div>
              ))}
            </div>

            {/* Hero text */}
            <h1 className="text-3xl sm:text-4xl font-bold font-display text-white mb-3">
              Write your idea, <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#00f0ff] to-[#0080ff]">AI builds your bot</span>
            </h1>
            <p className="text-slate-400 text-sm sm:text-base max-w-xl mx-auto mb-8">
              Describe any trading strategy in plain English. Our AI will write the code, validate it in a secure sandbox, backtest it against real market data, and deploy it as a live trading bot.
            </p>

            {/* Free tier limit indicator */}
            {isFree && (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.03] border border-white/[0.06] text-xs mb-6">
                <span className="text-slate-500">
                  {dailyCount}/{FREE_DAILY_LIMIT} prompts today
                </span>
                <div className="flex gap-0.5">
                  {Array.from({ length: FREE_DAILY_LIMIT }).map((_, i) => (
                    <span
                      key={i}
                      className={`w-1.5 h-1.5 rounded-full ${i < dailyCount ? "bg-[#00f0ff]" : "bg-white/[0.08]"}`}
                    />
                  ))}
                </div>
                {limitReached && (
                  <Link href="/pricing" className="text-[#ffaa00] font-bold hover:underline">
                    Upgrade for unlimited
                  </Link>
                )}
              </div>
            )}

            {/* Centered prompt input — the hero element */}
            <div className="max-w-2xl mx-auto mb-8">
              <div className="relative group">
                {/* Glow border effect */}
                <div className="absolute -inset-0.5 bg-gradient-to-r from-[#00f0ff]/20 via-[#0080ff]/20 to-[#a855f7]/20 rounded-2xl blur-sm opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-500" />
                <div className="relative bg-white/[0.03] border border-white/[0.08] rounded-2xl p-4 group-focus-within:border-[#00f0ff]/30 transition-colors">
                  <textarea
                    placeholder="Example: Buy when RSI drops below 30 on BTCUSDT 4h chart, with ATR-based stop loss and 2:1 take profit..."
                    rows={3}
                    className="w-full resize-none bg-transparent text-white text-sm placeholder-slate-500 focus:outline-none leading-relaxed"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        const val = (e.target as HTMLTextAreaElement).value.trim();
                        if (val) {
                          handleSendMessage(val);
                          (e.target as HTMLTextAreaElement).value = "";
                        }
                      }
                    }}
                  />
                  <div className="flex items-center justify-between mt-2">
                    <p className="text-[10px] text-slate-600">Press Enter to generate</p>
                    <button
                      onClick={() => {
                        const el = document.querySelector("textarea") as HTMLTextAreaElement;
                        const val = el?.value.trim();
                        if (val) {
                          handleSendMessage(val);
                          el.value = "";
                        }
                      }}
                      className="px-5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
                    >
                      Generate Strategy
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick start templates */}
            <div className="max-w-3xl mx-auto">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-3">Or try a template</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STRATEGY_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => handleSendMessage(tpl.prompt)}
                    className="text-left rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 hover:bg-white/[0.06] hover:border-white/[0.12] transition-all group"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`text-sm font-bold ${tpl.color}`}>{tpl.name}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border ${tpl.badge}`}>
                        {tpl.level}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-2 group-hover:text-slate-300 transition-colors">
                      {tpl.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ─── Pipeline Steps (shown after first message) ─── */}
        {messages.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center gap-1 mb-4">
              {PIPELINE_STEPS.map((step, i) => {
                const stepIndex = PIPELINE_STEPS.findIndex((s) => s.key === currentStep);
                const thisIndex = i;
                const isActive = thisIndex === stepIndex;
                const isDone = thisIndex < stepIndex;
                return (
                  <div key={step.key} className="flex items-center">
                    <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                      isActive
                        ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff] animate-pulse"
                        : isDone
                        ? "bg-[#00ff88]/10 border-[#00ff88]/30 text-[#00ff88]"
                        : "bg-white/[0.02] border-white/[0.06] text-slate-500"
                    }`}>
                      <span>{isDone ? "✓" : step.icon}</span>
                      <span className="hidden sm:inline">{step.label}</span>
                    </div>
                    {i < PIPELINE_STEPS.length - 1 && (
                      <div className={`w-6 h-px mx-1 ${isDone ? "bg-[#00ff88]/30" : "bg-white/[0.08]"}`} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Error Banner */}
        {errorMsg && (
          <div className="mb-6">
            <ErrorBanner message={errorMsg} onDismiss={() => setErrorMsg(null)} />
          </div>
        )}

        {/* ─── Split Workspace ─── */}
        {messages.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Chat */}
            <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden flex flex-col min-h-[500px] lg:min-h-[600px]">
              <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#00f0ff] animate-pulse" />
                  <h2 className="text-white font-display text-sm font-bold">AI Strategy Chat</h2>
                </div>
                {messages.length > 0 && (
                  <span className="text-[10px] text-slate-500 font-mono">
                    {messages.filter((m) => m.role === "user").length} prompts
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
              {/* Loading shimmer while generating */}
              {isLoading && !hasCode && (
                <GenerationLoader step="generating" />
              )}

              {/* Code preview */}
              <StrategyCodePreview pythonCode={pythonCode} jsCode={jsCode} />

              {/* Parameter editor */}
              {Object.keys(parameters).length > 0 && (
                <StrategyParamEditor
                  parameters={parameters}
                  values={paramValues}
                  onChange={handleParamChange}
                />
              )}

              {/* Backtest button */}
              {hasCode && (
                <>
                  {isBacktesting ? (
                    <GenerationLoader step="backtesting" />
                  ) : (
                    <button
                      onClick={handleRunBacktest}
                      disabled={isBacktesting}
                      className="w-full px-5 py-3.5 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 group"
                    >
                      <svg className="w-4 h-4 group-hover:scale-110 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z" />
                      </svg>
                      Run Backtest on Real Market Data
                    </button>
                  )}
                </>
              )}

              {/* Backtest results */}
              {backtestResult && <BacktestResultsPanel backtestResult={backtestResult} />}

              {/* Deploy CTA — shown after successful backtest */}
              {backtestResult && strategyId && (
                <Link
                  href={`/strategies/${strategyId}/deploy`}
                  className="block w-full px-5 py-3.5 rounded-xl text-sm font-bold text-center bg-gradient-to-r from-[#00ff88] to-[#00cc6a] text-black hover:opacity-90 transition-all group"
                >
                  <span className="flex items-center justify-center gap-2">
                    <span className="group-hover:scale-110 transition-transform">🚀</span>
                    Deploy as Live Trading Bot
                  </span>
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Legal Disclaimer */}
        <div className="mt-8 rounded-xl bg-[#ffaa00]/5 border border-[#ffaa00]/10 p-4 text-center">
          <p className="text-xs text-[#ffaa00]/70">
            AI-generated strategies are not investment advice. Past performance does not guarantee future results. Always do your own research and backtest thoroughly.
          </p>
        </div>
      </main>
    </>
  );
}
