"use client";

import { useState, useRef, useEffect } from "react";

/* ------------------------------------------------------------------ */
/*  Types                                                               */
/* ------------------------------------------------------------------ */

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp?: Date;
}

interface Props {
  pageContext?: string;
  quickQuestions?: string[];
}

/* ------------------------------------------------------------------ */
/*  Defaults                                                            */
/* ------------------------------------------------------------------ */

const DEFAULT_QUICK_QUESTIONS = [
  "What is an Order Block?",
  "Explain Elliott Wave theory simply",
  "How do I set a proper stop loss?",
];

/* ------------------------------------------------------------------ */
/*  Markdown-like formatter (bold **text**)                             */
/* ------------------------------------------------------------------ */

function formatMessage(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i} className="font-bold text-white">{part.slice(2, -2)}</strong>;
    }
    return <span key={i}>{part}</span>;
  });
}

/* ------------------------------------------------------------------ */
/*  Component                                                           */
/* ------------------------------------------------------------------ */

export default function DrWaveChat({
  pageContext,
  quickQuestions = DEFAULT_QUICK_QUESTIONS,
}: Props) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Scroll to bottom on new message
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Focus input when panel opens
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 150);
      setUnreadCount(0);
    }
  }, [open]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;

    const userMsg: ChatMessage = { role: "user", content: text.trim(), timestamp: new Date() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const fullMessage = pageContext
        ? `[Context: ${pageContext}]\n\n${text.trim()}`
        : text.trim();

      const res = await fetch("/api/dr-wave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: fullMessage }),
      });

      const content = res.ok
        ? (await res.json()).result || "Dr. Wave is thinking..."
        : "Dr. Wave is resting right now. Please try again soon.";

      const assistantMsg: ChatMessage = {
        role: "assistant",
        content,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (!open) {
        setUnreadCount((n) => n + 1);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Could not reach Dr. Wave. Check your connection.", timestamp: new Date() },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const clearChat = () => {
    setMessages([]);
    setUnreadCount(0);
  };

  return (
    <>
      {/* Floating trigger button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-gradient-to-br from-cyan-500 to-violet-600 shadow-2xl shadow-cyan-500/30 flex items-center justify-center text-white transition-all duration-300 hover:scale-110 hover:shadow-cyan-400/50 active:scale-95 group"
        aria-label="Open Dr. Wave AI Tutor"
      >
        {open ? (
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <>
            <span className="text-2xl">🌊</span>
            {unreadCount > 0 && (
              <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-500 flex items-center justify-center text-[10px] font-bold text-white border-2 border-slate-950">
                {unreadCount}
              </div>
            )}
          </>
        )}
      </button>

      {/* Tooltip when closed */}
      {!open && messages.length === 0 && (
        <div className="fixed bottom-[5.5rem] right-6 z-50 pointer-events-none">
          <div className="bg-slate-800 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-slate-300 font-medium shadow-xl whitespace-nowrap animate-pulse">
            Ask Dr. Wave 🌊
          </div>
          <div className="absolute bottom-[-4px] right-5 w-2 h-2 bg-slate-800 border-b border-r border-white/[0.08] rotate-45" />
        </div>
      )}

      {/* Chat panel */}
      <div
        className={`fixed bottom-24 right-6 z-50 w-80 sm:w-96 rounded-2xl border border-white/[0.08] bg-slate-900/98 backdrop-blur-xl shadow-2xl shadow-black/50 flex flex-col overflow-hidden transition-all duration-300 ${
          open ? "opacity-100 translate-y-0 scale-100 pointer-events-auto" : "opacity-0 translate-y-4 scale-95 pointer-events-none"
        }`}
        style={{ maxHeight: "560px" }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 bg-gradient-to-r from-cyan-900/50 to-violet-900/40 border-b border-white/[0.06] shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500/40 to-violet-500/30 border border-cyan-500/40 flex items-center justify-center text-xl shadow-lg shadow-cyan-500/10">
            🌊
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold text-white">Dr. Wave</div>
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <div className="text-[10px] text-cyan-400/80">AI Trading Mentor · Always Learning</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={clearChat}
                className="w-7 h-7 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-500 hover:text-slate-300 transition-all flex items-center justify-center"
                aria-label="Clear chat"
                title="Clear chat"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-7 h-7 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-500 hover:text-slate-300 transition-all flex items-center justify-center"
              aria-label="Close chat"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Messages */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0"
          style={{ maxHeight: "340px" }}
        >
          {messages.length === 0 && (
            <div className="text-center py-8">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 border border-cyan-500/20 flex items-center justify-center text-3xl mx-auto mb-3">
                🌊
              </div>
              <p className="text-sm text-slate-200 font-semibold mb-1">Ask Dr. Wave anything!</p>
              <p className="text-xs text-slate-500">Your AI trading mentor is ready to help.</p>
            </div>
          )}

          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex items-end gap-2 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}
            >
              {msg.role === "assistant" && (
                <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-cyan-500/30 to-violet-500/30 border border-cyan-500/20 flex items-center justify-center text-sm shrink-0 mb-0.5">
                  🌊
                </div>
              )}
              <div
                className={`max-w-[80%] rounded-2xl px-3 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-gradient-to-br from-cyan-600/30 to-blue-600/20 border border-cyan-500/30 text-cyan-50 rounded-br-sm"
                    : "bg-white/[0.05] border border-white/[0.06] text-slate-200 rounded-bl-sm"
                }`}
              >
                {msg.role === "assistant" ? formatMessage(msg.content) : msg.content}
                {msg.timestamp && (
                  <div className={`text-[9px] mt-1 opacity-40 ${msg.role === "user" ? "text-right" : ""}`}>
                    {msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-end gap-2">
              <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-cyan-500/30 to-violet-500/30 border border-cyan-500/20 flex items-center justify-center text-sm shrink-0">
                🌊
              </div>
              <div className="bg-white/[0.05] border border-white/[0.06] rounded-2xl rounded-bl-sm px-3 py-2.5">
                <div className="flex gap-1 items-center h-4">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Quick questions — shown only when no messages */}
        {messages.length === 0 && (
          <div className="px-3 pb-2 flex flex-col gap-1.5 shrink-0 border-t border-white/[0.04] pt-2">
            <p className="text-[10px] text-slate-600 font-medium px-1">Quick questions:</p>
            {quickQuestions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="text-left text-xs text-slate-300 bg-white/[0.03] border border-white/[0.06] rounded-xl px-3 py-2 hover:bg-cyan-500/10 hover:text-white hover:border-cyan-500/30 transition-all group"
              >
                <span className="text-cyan-500/60 group-hover:text-cyan-400 mr-1.5">▸</span>
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 px-3 py-3 border-t border-white/[0.06] shrink-0 bg-slate-900/50"
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Dr. Wave..."
            disabled={loading}
            className="flex-1 rounded-xl bg-white/[0.05] border border-white/[0.06] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-cyan-500/50 focus:border-cyan-500/30 disabled:opacity-50 transition-all"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white flex items-center justify-center transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0 hover:scale-105 active:scale-95 shadow-lg shadow-cyan-500/20"
            aria-label="Send"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </form>
      </div>
    </>
  );
}
