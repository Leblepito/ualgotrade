"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import StrategyStatus from "@/components/strategy/StrategyStatus";
import StrategyChat, { type ChatMessage } from "@/components/strategy/StrategyChat";
import StrategyCodePreview from "@/components/strategy/StrategyCodePreview";
import StrategyParamEditor, { type ParameterDef } from "@/components/strategy/StrategyParamEditor";
import BacktestResultsPanel, { type BacktestResult } from "@/components/strategy/BacktestResultsPanel";
import { fetcher, postApi } from "@/lib/fetcher";
import { ShareButton } from "@/components/shared/ShareButton";

interface StrategyDetail {
  id: string;
  name: string;
  status: string;
  prompt: string;
  python_code: string;
  js_code: string;
  parameters: Record<string, ParameterDef>;
  conversation: { role: "user" | "assistant"; content: string }[];
  backtest_result: BacktestResult | null;
  created_at: string;
}

export default function StrategyDetailClient() {
  const params = useParams();
  const strategyId = params.id as string;

  const [strategy, setStrategy] = useState<StrategyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Chat mode
  const [editMode, setEditMode] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);

  // Params
  const [paramValues, setParamValues] = useState<Record<string, number>>({});

  // Backtest
  const [backtestResult, setBacktestResult] = useState<BacktestResult | null>(null);
  const [isBacktesting, setIsBacktesting] = useState(false);

  // Active tab for detail view
  const [activeTab, setActiveTab] = useState<"code" | "history" | "params">("code");

  useEffect(() => {
    async function fetchStrategy() {
      try {
        setLoading(true);
        const data = await fetcher<StrategyDetail>(
          `/api/strategies?id=${encodeURIComponent(strategyId)}`,
        );
        setStrategy(data);

        // Hydrate state
        if (data.conversation) {
          setMessages(
            data.conversation.map((m: { role: string; content: string }, i: number) => ({
              id: `hist-${i}`,
              role: m.role as "user" | "assistant",
              content: m.content,
              timestamp: new Date(data.created_at),
            })),
          );
        }
        if (data.parameters) {
          const defaults: Record<string, number> = {};
          for (const [key, def] of Object.entries(data.parameters as Record<string, ParameterDef>)) {
            defaults[key] = def.default;
          }
          setParamValues(defaults);
        }
        if (data.backtest_result) {
          setBacktestResult(data.backtest_result);
        }
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
    }

    if (strategyId) fetchStrategy();
  }, [strategyId]);

  const handleSendMessage = useCallback(async (content: string) => {
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsGenerating(true);

    try {
      const data = await postApi<{
        message?: string;
        explanation?: string;
        python_code?: string;
        js_code?: string;
        parameters?: Record<string, ParameterDef>;
      }>("/api/strategies?action=generate", {
        prompt: content,
        strategy_id: strategyId,
        conversation: messages.map((m) => ({ role: m.role, content: m.content })),
      });

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: "assistant",
        content: data.message || data.explanation || "Strategy updated.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, aiMsg]);

      if (data.python_code && strategy) {
        setStrategy({ ...strategy, python_code: data.python_code, js_code: data.js_code || strategy.js_code });
      }
      if (data.parameters) {
        setStrategy((prev) => prev ? { ...prev, parameters: data.parameters! } : prev);
        const defaults: Record<string, number> = {};
        for (const [key, def] of Object.entries(data.parameters as Record<string, ParameterDef>)) {
          defaults[key] = def.default;
        }
        setParamValues(defaults);
      }
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant" as const,
          content: `Error: ${e instanceof Error ? e.message : "Something went wrong."}`,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsGenerating(false);
    }
  }, [messages, strategyId, strategy]);

  const handleParamChange = useCallback((key: string, value: number) => {
    setParamValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleRunBacktest = useCallback(async () => {
    if (!strategy) return;
    setIsBacktesting(true);
    setBacktestResult(null);

    try {
      const data = await postApi<BacktestResult>("/api/strategies?action=backtest", {
        strategy_id: strategyId,
        python_code: strategy.python_code,
        parameters: paramValues,
      });
      setBacktestResult(data);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          id: `bt-err-${Date.now()}`,
          role: "assistant" as const,
          content: `Backtest error: ${e instanceof Error ? e.message : "Failed."}`,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsBacktesting(false);
    }
  }, [strategy, strategyId, paramValues]);

  if (loading) {
    return (
      <>
        <Navbar />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="animate-pulse space-y-4">
            <div className="flex items-center gap-4">
              <div className="h-8 bg-white/[0.06] rounded w-1/3" />
              <div className="h-6 bg-white/[0.04] rounded-full w-20" />
            </div>
            <div className="h-4 bg-white/[0.04] rounded w-2/3" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="h-96 bg-white/[0.03] rounded-xl border border-white/[0.06]" />
              <div className="h-96 bg-white/[0.03] rounded-xl border border-white/[0.06]" />
            </div>
          </div>
        </main>
      </>
    );
  }

  if (error || !strategy) {
    return (
      <>
        <Navbar />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-8 text-center">
            <div className="w-12 h-12 mx-auto rounded-xl bg-[#ff3366]/10 flex items-center justify-center mb-4">
              <svg className="w-6 h-6 text-[#ff3366]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>
            <p className="text-[#ff3366] text-sm font-bold mb-2">Strategy not found</p>
            <p className="text-slate-500 text-xs mb-4">{error}</p>
            <Link
              href="/strategies"
              className="text-[#00f0ff] text-sm hover:underline"
            >
              Back to strategies
            </Link>
          </div>
        </main>
      </>
    );
  }

  const DETAIL_TABS = [
    { id: "code" as const, label: "Code" },
    { id: "history" as const, label: "Prompt History" },
    { id: "params" as const, label: "Parameters" },
  ];

  return (
    <>
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
          <div className="flex items-start gap-4">
            <Link href="/strategies" className="text-slate-500 hover:text-white transition-colors mt-1.5">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h1 className="text-white font-display text-2xl font-bold">{strategy.name}</h1>
                <StrategyStatus status={strategy.status} />
              </div>
              <p className="text-slate-500 text-xs font-mono">
                Created {new Date(strategy.created_at).toLocaleDateString()} | ID: {strategy.id.slice(0, 8)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ShareButton title={`Check out my "${strategy.name}" strategy on u2Algo`} compact />
            <button
              onClick={() => setEditMode(!editMode)}
              className={`px-4 py-2 rounded-xl text-sm font-bold border transition-all ${
                editMode
                  ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                  : "border-white/[0.06] text-slate-400 hover:text-white hover:border-white/[0.12]"
              }`}
            >
              {editMode ? "Close Editor" : "Edit Prompt"}
            </button>
            <Link
              href={`/strategies/${strategy.id}/deploy`}
              className="px-4 py-2 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all inline-flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.59 14.37a6 6 0 01-5.84 7.38v-4.8m5.84-2.58a14.98 14.98 0 006.16-12.12A14.98 14.98 0 009.631 8.41m5.96 5.96a14.926 14.926 0 01-5.841 2.58m-.119-8.54a6 6 0 00-7.381 5.84h4.8m2.581-5.84a14.927 14.927 0 00-2.58 5.84m2.699 2.7c-.103.021-.207.041-.311.06a15.09 15.09 0 01-2.448-2.448 14.9 14.9 0 01.06-.312m-2.24 2.39a4.493 4.493 0 00-1.757 4.306 4.493 4.493 0 004.306-1.758M16.5 9a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z" />
              </svg>
              Deploy
            </Link>
          </div>
        </div>

        {/* Content */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left panel */}
          <div className="space-y-4">
            {editMode ? (
              <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden flex flex-col min-h-[400px]">
                <div className="px-4 py-3 border-b border-white/[0.06] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#00f0ff] animate-pulse" />
                  <h2 className="text-white font-display text-sm font-bold">Edit Strategy</h2>
                </div>
                <StrategyChat
                  messages={messages}
                  onSendMessage={handleSendMessage}
                  isLoading={isGenerating}
                />
              </div>
            ) : (
              <>
                {/* Tabs */}
                <div className="flex items-center gap-1 p-1 bg-white/[0.02] border border-white/[0.06] rounded-xl">
                  {DETAIL_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex-1 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                        activeTab === tab.id
                          ? "bg-white/[0.06] text-white"
                          : "text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {activeTab === "code" && (
                  <StrategyCodePreview pythonCode={strategy.python_code} jsCode={strategy.js_code} />
                )}

                {activeTab === "history" && (
                  <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-5">
                    <div className="space-y-3">
                      {messages.length === 0 ? (
                        <p className="text-slate-500 text-sm text-center py-8">No prompt history</p>
                      ) : (
                        messages.map((msg) => (
                          <div
                            key={msg.id}
                            className={`text-sm leading-relaxed p-3 rounded-lg ${
                              msg.role === "user"
                                ? "bg-[#00f0ff]/5 border border-[#00f0ff]/10 text-slate-300"
                                : "bg-white/[0.02] text-slate-400"
                            }`}
                          >
                            <span className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                              {msg.role === "user" ? "You" : "AI"}
                            </span>
                            <p className="whitespace-pre-wrap">{msg.content}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {activeTab === "params" && strategy.parameters && Object.keys(strategy.parameters).length > 0 && (
                  <StrategyParamEditor
                    parameters={strategy.parameters}
                    values={paramValues}
                    onChange={handleParamChange}
                  />
                )}

                {activeTab === "params" && (!strategy.parameters || Object.keys(strategy.parameters).length === 0) && (
                  <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-8 text-center">
                    <p className="text-slate-500 text-sm">No configurable parameters for this strategy</p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right: Backtest */}
          <div className="space-y-4">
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

            {backtestResult && <BacktestResultsPanel backtestResult={backtestResult} />}

            {!backtestResult && !isBacktesting && (
              <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-8 text-center">
                <svg className="w-12 h-12 mx-auto text-slate-500 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                </svg>
                <p className="text-slate-500 text-sm font-medium">Click &quot;Run Backtest&quot; to test this strategy</p>
                <p className="text-slate-400 text-xs mt-1">Results will appear here with equity curve and trade log</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
