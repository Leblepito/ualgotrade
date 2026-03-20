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

  useEffect(() => {
    async function fetchStrategy() {
      try {
        setLoading(true);
        const res = await fetch(`/api/strategies?id=${encodeURIComponent(strategyId)}`);
        if (!res.ok) throw new Error(`Failed to load strategy: ${res.status}`);
        const data = await res.json();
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
      const res = await fetch("/api/strategies?action=generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: content,
          strategy_id: strategyId,
          conversation: messages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok) throw new Error(`Generation failed: ${res.status}`);
      const data = await res.json();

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
        setStrategy((prev) => prev ? { ...prev, parameters: data.parameters } : prev);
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
      const res = await fetch("/api/strategies?action=backtest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          strategy_id: strategyId,
          python_code: strategy.python_code,
          parameters: paramValues,
        }),
      });

      if (!res.ok) throw new Error(`Backtest failed: ${res.status}`);
      const data = await res.json();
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
            <div className="h-8 bg-white/[0.06] rounded w-1/3" />
            <div className="h-4 bg-white/[0.04] rounded w-2/3" />
            <div className="h-64 bg-white/[0.03] rounded-xl" />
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
            <p className="text-[#ff3366] text-sm mb-2">Strategy not found</p>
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

  return (
    <>
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <Link href="/strategies" className="text-slate-500 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-white font-display text-2xl font-bold">{strategy.name}</h1>
                <StrategyStatus status={strategy.status} />
              </div>
              <p className="text-slate-500 text-xs mt-1">
                Created {new Date(strategy.created_at).toLocaleDateString()}
              </p>
            </div>
          </div>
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
        </div>

        {/* Content */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Chat / Prompt History */}
          <div className="space-y-4">
            {editMode ? (
              <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden flex flex-col min-h-[400px]">
                <div className="px-4 py-3 border-b border-white/[0.06]">
                  <h2 className="text-white font-display text-sm font-bold">Edit Strategy</h2>
                </div>
                <StrategyChat
                  messages={messages}
                  onSendMessage={handleSendMessage}
                  isLoading={isGenerating}
                />
              </div>
            ) : (
              <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-5">
                <h2 className="text-white font-display text-sm font-bold mb-3">Prompt History</h2>
                <div className="space-y-3">
                  {messages.map((msg) => (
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
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Code + Params + Backtest */}
          <div className="space-y-4">
            <StrategyCodePreview pythonCode={strategy.python_code} jsCode={strategy.js_code} />

            {strategy.parameters && Object.keys(strategy.parameters).length > 0 && (
              <StrategyParamEditor
                parameters={strategy.parameters}
                values={paramValues}
                onChange={handleParamChange}
              />
            )}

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

            {backtestResult && <BacktestResultsPanel backtestResult={backtestResult} />}
          </div>
        </div>
      </main>
    </>
  );
}
