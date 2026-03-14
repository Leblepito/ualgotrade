"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { getAccessToken } from "@/lib/auth";
import { apiBaseUrl } from "@/lib/publicEnv";

/* ------------------------------------------------------------------ */
/*  Types                                                               */
/* ------------------------------------------------------------------ */

type AgeGroup = "kids" | "teens" | "adults";
type TradingStyle = "scalper" | "swing" | "position";

interface Message {
  role: "user" | "assistant";
  content: string;
  agent?: string;
  timestamp: Date;
}

interface ExpertChatProps {
  defaultAgeGroup?: AgeGroup;
  className?: string;
}

/* ------------------------------------------------------------------ */
/*  Trading Style Profiles                                              */
/* ------------------------------------------------------------------ */

const TRADING_STYLES: Record<TradingStyle, { label: string; emoji: string; color: string; desc: string }> = {
  scalper: {
    label: "Scalp",
    emoji: "⚡",
    color: "from-red-500 to-orange-500",
    desc: "1m-15m",
  },
  swing: {
    label: "Swing",
    emoji: "📊",
    color: "from-cyan-500 to-blue-500",
    desc: "1h-4h",
  },
  position: {
    label: "Hold",
    emoji: "🏦",
    color: "from-emerald-500 to-teal-500",
    desc: "1d-1w",
  },
};

/* ------------------------------------------------------------------ */
/*  Prompt Templates                                                    */
/* ------------------------------------------------------------------ */

interface PromptTemplate {
  emoji: string;
  labelTr: string;
  labelEn: string;
  template: string;
}

const STYLE_PROMPTS: Record<TradingStyle, PromptTemplate[]> = {
  scalper: [
    {
      emoji: "⚡",
      labelTr: "Scalp Giris",
      labelEn: "Scalp Entry Now",
      template: "[COIN] 5m scalp sinyal. Giris, SL, TP ver. Hizli karar.",
    },
    {
      emoji: "📉",
      labelTr: "Momentum Scalp",
      labelEn: "Momentum Scalp",
      template: "[COIN] 1m-5m momentum analizi. RSI + OB ile scalp giris noktasi ver.",
    },
    {
      emoji: "🎯",
      labelTr: "FVG Scalp",
      labelEn: "FVG Quick Fill",
      template: "[COIN] 15m FVG scalp firsati var mi? Kesin giris ve cikis ver.",
    },
    {
      emoji: "🔥",
      labelTr: "Likidite Avi",
      labelEn: "Liquidity Grab",
      template: "[COIN] 5m likidite avi (stop hunt) bekleniyor mu? Giris seviyesi ver.",
    },
  ],
  swing: [
    {
      emoji: "📊",
      labelTr: "Swing Analiz",
      labelEn: "Swing Analysis",
      template: "[COIN] 4h swing analizi. SMC + Elliott ile giris, SL, TP1/TP2/TP3 ver.",
    },
    {
      emoji: "🌊",
      labelTr: "Wave Trade",
      labelEn: "Elliott Wave Setup",
      template: "[COIN] 4h Elliott Wave sayimi. Swing giris icin hangi dalga ve fiyat?",
    },
    {
      emoji: "🏦",
      labelTr: "OB Swing",
      labelEn: "Order Block Swing",
      template: "[COIN] 1h-4h aktif Order Block'lara gore swing trade setup ver.",
    },
    {
      emoji: "🎯",
      labelTr: "Confluence Zone",
      labelEn: "Multi-Indicator Zone",
      template: "[COIN] 4h tum indikatorlerin ustuste geldigi confluence zone'u bul. Giris ver.",
    },
  ],
  position: [
    {
      emoji: "🏦",
      labelTr: "Uzun Vade Analiz",
      labelEn: "Macro Position",
      template: "[COIN] 1d-1w uzun vadeli pozisyon analizi. Makro trend ve birikim bolgesi ver.",
    },
    {
      emoji: "📈",
      labelTr: "Birikim Bolgesi",
      labelEn: "Accumulation Zone",
      template: "[COIN] haftalik bazda birikim/dagitim fazinda mi? HOLD giris bolgesi ver.",
    },
    {
      emoji: "🌊",
      labelTr: "Makro Wave",
      labelEn: "Macro Elliott Count",
      template: "[COIN] haftalik Elliott Wave buyuk resmi. Hangi super dalgadayiz?",
    },
    {
      emoji: "💎",
      labelTr: "DCA Strateji",
      labelEn: "DCA Strategy",
      template: "[COIN] icin DCA birikim plani. Hangi seviyelerde ne kadar alinmali?",
    },
  ],
};

const KIDS_PROMPTS: PromptTemplate[] = [
  {
    emoji: "🦉",
    labelTr: "Pazar Nasil?",
    labelEn: "How's the Market?",
    template: "[COIN] pazari bugun nasil? Devler ne yapiyor?",
  },
  {
    emoji: "👣",
    labelTr: "Dev Ayak Izleri",
    labelEn: "Giant Footprints",
    template: "[COIN] icin Dev'lerin ayak izlerini (Order Block) bul!",
  },
];

const TEENS_PROMPTS: PromptTemplate[] = [
  {
    emoji: "📈",
    labelTr: "Piyasa Durumu",
    labelEn: "Market Overview",
    template: "[COIN] su anda ne durumda? Basitce acikla.",
  },
  {
    emoji: "🎯",
    labelTr: "Destek & Direnc",
    labelEn: "Support & Resistance",
    template: "[COIN] destek ve direnc seviyeleri neler?",
  },
  {
    emoji: "🌊",
    labelTr: "Elliott Dalga",
    labelEn: "Elliott Wave Basics",
    template: "[COIN] Elliott Wave dalga sayisini acikla.",
  },
];

function getPromptTemplates(ageGroup: AgeGroup, style: TradingStyle): PromptTemplate[] {
  if (ageGroup === "kids") return KIDS_PROMPTS;
  if (ageGroup === "teens") return TEENS_PROMPTS;
  return STYLE_PROMPTS[style];
}

/* ------------------------------------------------------------------ */
/*  Mentor Profiles                                                     */
/* ------------------------------------------------------------------ */

const MENTORS: Record<AgeGroup, { name: string; emoji: string; greeting: string; placeholder: string }> = {
  kids: {
    name: "Grandmaster Owl",
    emoji: "🦉",
    greeting: "Hoot hoot! I'm Grandmaster Owl! Ask me anything about trading — I'll explain it like a fun story!",
    placeholder: "Ask Grandmaster Owl about trading...",
  },
  teens: {
    name: "Coach Alpha",
    emoji: "📊",
    greeting: "Hey! I'm Coach Alpha. I'll teach you real trading concepts — SMC, Elliott Wave, risk management. Let's go!",
    placeholder: "Ask Coach Alpha about trading...",
  },
  adults: {
    name: "u2Algo Expert",
    emoji: "⚡",
    greeting: "Welcome. I'm the u2Algo Expert — specialized in SMC and Elliott Wave analysis. Ask me anything technical.",
    placeholder: "Ask about SMC, Elliott Wave, confluence zones...",
  },
};

/* ------------------------------------------------------------------ */
/*  API                                                                 */
/* ------------------------------------------------------------------ */

const API_BASE = apiBaseUrl();

/* ------------------------------------------------------------------ */
/*  Component                                                           */
/* ------------------------------------------------------------------ */

export const ExpertChat: React.FC<ExpertChatProps> = ({
  defaultAgeGroup = "adults",
  className = "",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [ageGroup, setAgeGroup] = useState<AgeGroup>(defaultAgeGroup);
  const [tradingStyle, setTradingStyle] = useState<TradingStyle>("swing");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPrompts, setShowPrompts] = useState(true);
  const [guestQuestionUsed, setGuestQuestionUsed] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isGuest = typeof window !== "undefined" ? !getAccessToken() : true;
  const mentor = MENTORS[ageGroup];
  const styleInfo = TRADING_STYLES[tradingStyle];

  // Load guest question status from localStorage
  useEffect(() => {
    if (isGuest && typeof window !== "undefined") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGuestQuestionUsed(localStorage.getItem("u2algo_guest_q") === "1");
    }
  }, [isGuest]);

  // Add greeting when age group changes
  useEffect(() => {
    const greetingMsg = MENTORS[ageGroup].greeting;
    const guestNote = isGuest && !guestQuestionUsed
      ? "\n\n🎁 1 ücretsiz soru hakkınız var! Plan ve özellikler hakkında sorabilirsiniz."
      : "";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMessages([
      {
        role: "assistant",
        content: greetingMsg + guestNote,
        agent: MENTORS[ageGroup].name,
        timestamp: new Date(),
      },
    ]);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShowPrompts(true);
  }, [ageGroup, isGuest, guestQuestionUsed]);

  const handlePromptSelect = useCallback((template: string) => {
    setInput(template);
    setShowPrompts(false);
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = useCallback(async () => {
    if (!input.trim() || loading) return;
    // Block if guest already used their free question
    if (isGuest && guestQuestionUsed) return;

    const userMsg: Message = { role: "user", content: input.trim(), timestamp: new Date() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    setShowPrompts(false);

    try {
      const token = getAccessToken();
      const headers: HeadersInit = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/ai/expert`, {
        method: "POST",
        headers,
        body: JSON.stringify({ message: userMsg.content, ageGroup, tradingStyle }),
        credentials: "include",
      });

      // Handle 429 — guest limit reached
      if (res.status === 429) {
        const err429 = await res.json().catch(() => null);
        if (isGuest) {
          localStorage.setItem("u2algo_guest_q", "1");
          setGuestQuestionUsed(true);
        }
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: err429?.message || "Ücretsiz soru hakkınız doldu! Sınırsız erişim için üye olun. 🚀",
            agent: "u2Algo Guide",
            timestamp: new Date(),
          },
        ]);
        return;
      }

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();

      // If guest got a successful response, mark their question as used
      if (isGuest) {
        localStorage.setItem("u2algo_guest_q", "1");
        setGuestQuestionUsed(true);
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply || "I couldn't generate a response. Please try again.",
          agent: data.agent || mentor.name,
          timestamp: new Date(),
        },
      ]);

      // If guest got a restricted topic response, also mark as used
      if (isGuest && data.isGuestRestricted) {
        localStorage.setItem("u2algo_guest_q", "1");
        setGuestQuestionUsed(true);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Sorry, I'm having trouble connecting. Please check your connection and try again.",
          agent: mentor.name,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  }, [input, loading, ageGroup, mentor.name, isGuest, guestQuestionUsed]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-gradient-to-r from-[#00f0ff] to-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-xl hover:from-[#00f0ff]/80 hover:to-blue-500 transition-all hover:scale-105 ${className}`}
      >
        <span className="text-lg">{mentor.emoji}</span>
        Ask {mentor.name}
      </button>
    );
  }

  return (
    <div className={`fixed bottom-6 right-6 z-50 w-96 max-h-[600px] flex flex-col rounded-lg border border-white/[0.06] bg-[#0d1117] shadow-2xl ${className}`}>
      {/* Header */}
      <div className="border-b border-white/[0.06] bg-[#0d1117] rounded-t-lg">
        <div className="flex items-center justify-between px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="text-xl">{mentor.emoji}</span>
            <div>
              <div className="text-sm font-bold text-white">{mentor.name}</div>
              <div className="text-[10px] text-slate-400">
                {ageGroup === "adults" ? `${styleInfo.emoji} ${styleInfo.label} Trader` : "AI Trading Mentor"}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
              className="text-[10px] bg-white/[0.02] border border-white/[0.06] rounded px-2 py-1 text-slate-400 outline-none"
            >
              <option value="kids">Kids</option>
              <option value="teens">Teens</option>
              <option value="adults">Pro</option>
            </select>
            <button
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-white transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
        {/* Trading Style Selector — only for adults */}
        {ageGroup === "adults" && (
          <div className="flex gap-1 px-3 pb-2">
            {(Object.keys(TRADING_STYLES) as TradingStyle[]).map((style) => {
              const s = TRADING_STYLES[style];
              const active = tradingStyle === style;
              return (
                <button
                  key={style}
                  onClick={() => { setTradingStyle(style); setShowPrompts(true); }}
                  className={`flex-1 rounded-lg px-2 py-1.5 text-center transition-all ${
                    active
                      ? `bg-gradient-to-r ${s.color} text-white shadow-lg shadow-${style === "scalper" ? "red" : style === "swing" ? "cyan" : "emerald"}-500/20`
                      : "bg-white/[0.02] text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
                  }`}
                >
                  <div className="text-xs font-semibold">{s.emoji} {s.label}</div>
                  <div className="text-[9px] opacity-70">{s.desc}</div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 max-h-[400px]">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                msg.role === "user"
                  ? "bg-[#00f0ff]/20 text-[#00f0ff]/90 rounded-br-md"
                  : "bg-white/[0.02] text-slate-200 rounded-bl-md"
              }`}
            >
              {msg.role === "assistant" && msg.agent && (
                <div className="text-[10px] text-[#00f0ff] font-semibold mb-1">{msg.agent}</div>
              )}
              <div className="whitespace-pre-wrap">{msg.content}</div>
              <div className="text-[9px] text-slate-600 mt-1">
                {msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
          </div>
        ))}
        {showPrompts && messages.length <= 1 && (
          <div className="px-1 pb-2">
            <p className="text-[10px] text-slate-400 mb-2 text-center">
              {ageGroup === "adults"
                ? "Bir sablon sec, coin ve zaman dilimini yaz:"
                : ageGroup === "teens"
                ? "Bir soru sec:"
                : "Ne ogrenmek istersin?"}
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {getPromptTemplates(ageGroup, tradingStyle).map((pt, idx) => (
                <button
                  key={idx}
                  onClick={() => handlePromptSelect(pt.template)}
                  className="flex flex-col items-start gap-0.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-left hover:bg-[#00f0ff]/10 hover:border-[#00f0ff]/30 transition-all group"
                >
                  <span className="text-base">{pt.emoji}</span>
                  <span className="text-[11px] font-medium text-white group-hover:text-[#00f0ff]">
                    {pt.labelTr}
                  </span>
                  <span className="text-[9px] text-slate-600">{pt.labelEn}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-white/[0.02] rounded-lg rounded-bl-md px-4 py-3">
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-[#00f0ff] animate-bounce" style={{ animationDelay: "0ms" }} />
                <div className="w-2 h-2 rounded-full bg-[#00f0ff] animate-bounce" style={{ animationDelay: "150ms" }} />
                <div className="w-2 h-2 rounded-full bg-[#00f0ff] animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Disclaimer */}
      <div className="px-4 py-1">
        <p className="text-[9px] text-slate-600 text-center">
          Educational purposes only. Not investment advice.
        </p>
      </div>

      {/* Guest Limit Banner */}
      {isGuest && guestQuestionUsed && (
        <div className="px-4 py-3 bg-gradient-to-r from-amber-500/10 to-orange-500/10 border-t border-amber-500/20">
          <div className="text-center">
            <p className="text-xs font-semibold text-amber-300 mb-1">
              🔒 Ücretsiz soru hakkınız doldu!
            </p>
            <p className="text-[10px] text-slate-400 mb-2">
              Sınırsız soru sormak ve tüm özelliklere erişmek için üye olun.
            </p>
            <a
              href="/auth"
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#00f0ff] to-blue-600 px-4 py-2 text-xs font-semibold text-white hover:from-[#00f0ff]/80 hover:to-blue-500 transition-all hover:scale-105"
            >
              🚀 Ücretsiz Üye Ol
            </a>
          </div>
        </div>
      )}

      {/* Input */}
      <div className="px-3 py-3 border-t border-white/[0.06]">
        {isGuest && guestQuestionUsed ? (
          <div className="flex items-center justify-center gap-2 py-1">
            <span className="text-xs text-slate-600">Daha fazla soru için</span>
            <a
              href="/auth"
              className="text-xs font-semibold text-[#00f0ff] hover:text-[#00f0ff]/80 underline underline-offset-2"
            >
              üye olun →
            </a>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isGuest ? "Plan ve özellikler hakkında sorun..." : mentor.placeholder}
                className="flex-1 bg-white/[0.02] border border-white/[0.06] rounded-lg px-4 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-[#00f0ff]/30"
                disabled={loading}
              />
              <button
                onClick={sendMessage}
                disabled={loading || !input.trim()}
                className="rounded-lg bg-[#00f0ff] p-2.5 text-white hover:bg-[#00f0ff]/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
            {input.includes("[COIN]") && (
              <p className="text-[9px] text-[#ffaa00] mt-1 px-1">
                [COIN] yerine coin adini (orn: BTCUSDT), [TIMEFRAME] yerine zaman dilimini (orn: 4h, 1h, 15m) yaz.
              </p>
            )}
            {isGuest && !guestQuestionUsed && (
              <p className="text-[9px] text-[#00ff88] mt-1 px-1 text-center">
                🎁 1 ücretsiz soru hakkınız var
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
};
