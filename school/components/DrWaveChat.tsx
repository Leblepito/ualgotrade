"use client";

import { useState, useRef, useEffect, forwardRef, useImperativeHandle } from "react";
import { getAccessToken } from "@/lib/auth";

type Message = {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
};

export interface DrWaveChatRef {
  sendHint: (question: string, wrongAnswer: string, correctAnswer: string) => void;
  sendExplain: (term: string) => void;
  open: () => void;
}

function storageKey(userId?: string): string {
  return `u2algo_drwave_history_${userId ?? "guest"}`;
}

function loadHistory(userId?: string): Message[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(storageKey(userId));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHistory(messages: Message[], userId?: string) {
  if (typeof window === "undefined") return;
  const trimmed = messages.slice(-50);
  localStorage.setItem(storageKey(userId), JSON.stringify(trimmed));
}

type Props = {
  open: boolean;
  onClose: () => void;
  onOpen?: () => void;
  userId?: string;
};

const SUGGESTED_QUESTIONS = [
  "What is RSI?",
  "Explain MACD divergence",
  "How does multi-timeframe analysis work?",
];

const DrWaveChat = forwardRef<DrWaveChatRef, Props>(function DrWaveChat(
  { open, onClose, onOpen, userId },
  ref,
) {
  const [messages, setMessages] = useState<Message[]>(() => loadHistory(userId));
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Queue for auto-send messages triggered via imperative handle
  const pendingAutoSend = useRef<string | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // When the panel opens and there is a pending auto-send message, fire it
  useEffect(() => {
    if (open && pendingAutoSend.current) {
      const text = pendingAutoSend.current;
      pendingAutoSend.current = null;
      sendMessageText(text);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function sendMessageText(text: string) {
    if (!text.trim() || sending) return;

    const userMsg: Message = { role: "user", content: text.trim(), timestamp: Date.now() };
    let snapshot: Message[] = [];
    setMessages((prev) => {
      snapshot = [...prev, userMsg];
      return snapshot;
    });
    saveHistory(snapshot, userId);
    setInput("");
    setSending(true);

    try {
      const token = getAccessToken();
      const res = await fetch("/api/drwave", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: text.trim(),
          history: snapshot.slice(-10).map((m) => ({ role: m.role, content: m.content })),
        }),
        signal: AbortSignal.timeout(30_000),
      });

      let reply: string;
      if (res.ok) {
        const data = await res.json();
        reply = data.reply || data.message || "I couldn't generate a response. Please try again.";
      } else {
        reply = getDrWaveFallback(text);
      }

      const assistantMsg: Message = { role: "assistant", content: reply, timestamp: Date.now() };
      setMessages((prev) => {
        const withReply = [...prev, assistantMsg];
        saveHistory(withReply, userId);
        return withReply;
      });
    } catch {
      const fallback: Message = {
        role: "assistant",
        content: getDrWaveFallback(text),
        timestamp: Date.now(),
      };
      setMessages((prev) => {
        const withFallback = [...prev, fallback];
        saveHistory(withFallback, userId);
        return withFallback;
      });
    } finally {
      setSending(false);
    }
  }

  const sendMessage = () => {
    sendMessageText(input);
  };

  const clearHistory = () => {
    setMessages([]);
    localStorage.removeItem(storageKey(userId));
  };

  useImperativeHandle(ref, () => ({
    open() {
      onOpen?.();
    },
    sendHint(question: string, wrongAnswer: string, correctAnswer: string) {
      const text = `I got this quiz question wrong: "${question}". I chose "${wrongAnswer}" but the correct answer is "${correctAnswer}". Can you explain why the correct answer is right and help me understand?`;
      if (!open) {
        pendingAutoSend.current = text;
        onOpen?.();
      } else {
        sendMessageText(text);
      }
    },
    sendExplain(term: string) {
      const text = `Please explain this trading concept: ${term}`;
      if (!open) {
        pendingAutoSend.current = text;
        onOpen?.();
      } else {
        sendMessageText(text);
      }
    },
  }));

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div className="relative w-full max-w-md h-full flex flex-col bg-slate-950 border-l border-white/10 animate-slide-in">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-xs font-bold text-white">
              DW
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Dr. Wave</h3>
              <p className="text-[10px] text-slate-400">AI Trading Tutor</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearHistory}
              className="px-2 py-1 text-[10px] text-slate-500 hover:text-slate-300 transition-colors"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-white transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {messages.length === 0 && (
            <div className="text-center py-8">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-lg font-bold text-white mx-auto mb-3">
                DW
              </div>
              <p className="text-sm text-slate-300 mb-1">Hi! I&apos;m Dr. Wave.</p>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Ask me about support &amp; resistance, Elliott Waves, market structure, Fibonacci, MACD, or any trading concept.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 justify-center">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => { setInput(q); }}
                    className="px-3 py-1.5 text-xs rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-cyan-500/20 text-cyan-100 rounded-br-md"
                    : "bg-white/[0.06] text-slate-200 rounded-bl-md border border-white/[0.06]"
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>
                <p className="text-[10px] text-slate-500 mt-1">
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex justify-start">
              <div className="bg-white/[0.06] rounded-2xl rounded-bl-md px-3.5 py-2.5 border border-white/[0.06]">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-pulse" />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-pulse [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-pulse [animation-delay:300ms]" />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="border-t border-white/10 px-4 py-3">
          <form
            onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Dr. Wave..."
              disabled={sending}
              className="flex-1 rounded-xl border border-white/10 bg-slate-900/70 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:from-cyan-300 hover:to-blue-400 transition-colors disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
});

export default DrWaveChat;

/** Offline fallback responses for common trading questions */
function getDrWaveFallback(question: string): string {
  const q = question.toLowerCase();

  if (q.includes("rsi")) {
    return "RSI (Relative Strength Index) measures momentum on a 0-100 scale. Above 70 = overbought, below 30 = oversold. It uses Wilder smoothing with a default 14-period lookback. Watch for divergences between price and RSI for potential reversals.";
  }
  if (q.includes("elliott") || q.includes("wave")) {
    return "Elliott Wave Theory identifies 5-wave impulse moves (1-2-3-4-5) followed by 3-wave corrections (A-B-C). Key rules: Wave 2 can't retrace past Wave 1's start, Wave 3 is never the shortest, Wave 4 can't overlap Wave 1. Wave 3 often extends to 1.618x of Wave 1.";
  }
  if (q.includes("fibonacci") || q.includes("fib")) {
    return "Fibonacci retracement levels: 23.6%, 38.2%, 50%, 61.8%, 78.6%. The 61.8% ('golden ratio') is the most watched. Extension levels: 127.2%, 161.8%, 261.8%. Draw from swing low to swing high (or vice versa) to find potential support/resistance zones.";
  }
  if (q.includes("support") || q.includes("resistance")) {
    return "Support is a price floor where buying pressure tends to overcome selling. Resistance is a ceiling where selling overcomes buying. Look for multiple touches, higher volume at these levels, and watch for the flip: broken support becomes resistance and vice versa.";
  }
  if (q.includes("macd") || q.includes("divergence")) {
    return "MACD = EMA(12) - EMA(26). Signal line = EMA(MACD, 9). Histogram = MACD - Signal. Bullish signal: MACD crosses above signal line. Bearish: crosses below. Divergence between MACD and price can signal reversals — price makes a new high but MACD doesn't (bearish divergence) or vice versa. Best used in trending markets.";
  }
  if (q.includes("multi-timeframe") || q.includes("multi timeframe") || q.includes("mtf")) {
    return "Multi-timeframe analysis means reading the same asset on multiple chart intervals. Start with a higher timeframe (daily/weekly) for trend direction and key S/R levels, then drop to a lower timeframe (1H/15M) for precise entry. The rule: trade in the direction of the higher timeframe trend. Confluence across timeframes increases the probability of a move.";
  }
  if (q.includes("bollinger")) {
    return "Bollinger Bands: Middle = SMA(20), Upper/Lower = SMA +/- 2 standard deviations. When bands squeeze (narrow), expect a volatility breakout. %B indicator shows where price is relative to the bands (0=lower, 1=upper). Bandwidth measures volatility.";
  }
  if (q.includes("order block") || q.includes("ob") || q.includes("smc")) {
    return "Order Blocks (SMC) are zones where institutional orders cluster. A bullish OB is the last bearish candle before a strong up-move. A bearish OB is the last bullish candle before a strong down-move. They act as supply/demand zones for potential re-entry.";
  }

  return "Great question! I'm currently in offline mode and can't provide a detailed answer right now. I specialize in: Support & Resistance, Elliott Waves, Fibonacci, MACD, Bollinger Bands, Order Blocks, multi-timeframe analysis, and risk management. Try asking about one of these topics!";
}
