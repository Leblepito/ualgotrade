"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { getAccessToken } from "@/lib/auth";
import { apiBaseUrl } from "@/lib/publicEnv";
import { useI18n } from "@/lib/i18n/context";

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

const TRADING_STYLES: Record<TradingStyle, { labelKey: string; emoji: string; color: string; desc: string }> = {
  scalper: {
    labelKey: "chat_style_scalp",
    emoji: "\u26A1",
    color: "from-red-500 to-orange-500",
    desc: "1m-15m",
  },
  swing: {
    labelKey: "chat_style_swing",
    emoji: "\uD83D\uDCCA",
    color: "from-cyan-500 to-blue-500",
    desc: "1h-4h",
  },
  position: {
    labelKey: "chat_style_hold",
    emoji: "\uD83C\uDFE6",
    color: "from-emerald-500 to-teal-500",
    desc: "1d-1w",
  },
};

/* ------------------------------------------------------------------ */
/*  Prompt Templates                                                    */
/* ------------------------------------------------------------------ */

interface PromptTemplate {
  emoji: string;
  labelKey: string;
  template: string;
}

const STYLE_PROMPTS: Record<TradingStyle, PromptTemplate[]> = {
  scalper: [
    {
      emoji: "\u26A1",
      labelKey: "chat_prompt_scalp_entry",
      template: "[COIN] 5m scalp sinyal. Giris, SL, TP ver. Hizli karar.",
    },
    {
      emoji: "\uD83D\uDCC9",
      labelKey: "chat_prompt_momentum_scalp",
      template: "[COIN] 1m-5m momentum analizi. RSI + OB ile scalp giris noktasi ver.",
    },
    {
      emoji: "\uD83C\uDFAF",
      labelKey: "chat_prompt_fvg_scalp",
      template: "[COIN] 15m FVG scalp firsati var mi? Kesin giris ve cikis ver.",
    },
    {
      emoji: "\uD83D\uDD25",
      labelKey: "chat_prompt_liquidity_grab",
      template: "[COIN] 5m likidite avi (stop hunt) bekleniyor mu? Giris seviyesi ver.",
    },
  ],
  swing: [
    {
      emoji: "\uD83D\uDCCA",
      labelKey: "chat_prompt_swing_analysis",
      template: "[COIN] 4h swing analizi. SMC + Elliott ile giris, SL, TP1/TP2/TP3 ver.",
    },
    {
      emoji: "\uD83C\uDF0A",
      labelKey: "chat_prompt_elliott_wave_setup",
      template: "[COIN] 4h Elliott Wave sayimi. Swing giris icin hangi dalga ve fiyat?",
    },
    {
      emoji: "\uD83C\uDFE6",
      labelKey: "chat_prompt_ob_swing",
      template: "[COIN] 1h-4h aktif Order Block'lara gore swing trade setup ver.",
    },
    {
      emoji: "\uD83C\uDFAF",
      labelKey: "chat_prompt_multi_indicator",
      template: "[COIN] 4h tum indikatorlerin ustuste geldigi confluence zone'u bul. Giris ver.",
    },
  ],
  position: [
    {
      emoji: "\uD83C\uDFE6",
      labelKey: "chat_prompt_macro_position",
      template: "[COIN] 1d-1w uzun vadeli pozisyon analizi. Makro trend ve birikim bolgesi ver.",
    },
    {
      emoji: "\uD83D\uDCC8",
      labelKey: "chat_prompt_accumulation_zone",
      template: "[COIN] haftalik bazda birikim/dagitim fazinda mi? HOLD giris bolgesi ver.",
    },
    {
      emoji: "\uD83C\uDF0A",
      labelKey: "chat_prompt_macro_elliott",
      template: "[COIN] haftalik Elliott Wave buyuk resmi. Hangi super dalgadayiz?",
    },
    {
      emoji: "\uD83D\uDC8E",
      labelKey: "chat_prompt_dca_strategy",
      template: "[COIN] icin DCA birikim plani. Hangi seviyelerde ne kadar alinmali?",
    },
  ],
};

const KIDS_PROMPTS: PromptTemplate[] = [
  {
    emoji: "\uD83E\uDD89",
    labelKey: "chat_prompt_market_check",
    template: "[COIN] pazari bugun nasil? Devler ne yapiyor?",
  },
  {
    emoji: "\uD83D\uDC63",
    labelKey: "chat_prompt_giant_footprints",
    template: "[COIN] icin Dev'lerin ayak izlerini (Order Block) bul!",
  },
];

const TEENS_PROMPTS: PromptTemplate[] = [
  {
    emoji: "\uD83D\uDCC8",
    labelKey: "chat_prompt_market_overview",
    template: "[COIN] su anda ne durumda? Basitce acikla.",
  },
  {
    emoji: "\uD83C\uDFAF",
    labelKey: "chat_prompt_support_resistance",
    template: "[COIN] destek ve direnc seviyeleri neler?",
  },
  {
    emoji: "\uD83C\uDF0A",
    labelKey: "chat_prompt_elliott_basics",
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

const MENTORS: Record<AgeGroup, { nameKey: string; emoji: string; greetingKey: string; placeholderKey: string }> = {
  kids: {
    nameKey: "chat_mentor_owl",
    emoji: "\uD83E\uDD89",
    greetingKey: "chat_mentor_owl_greeting",
    placeholderKey: "chat_mentor_owl_placeholder",
  },
  teens: {
    nameKey: "chat_mentor_coach",
    emoji: "\uD83D\uDCCA",
    greetingKey: "chat_mentor_coach_greeting",
    placeholderKey: "chat_mentor_coach_placeholder",
  },
  adults: {
    nameKey: "chat_mentor_expert",
    emoji: "\u26A1",
    greetingKey: "chat_mentor_expert_greeting",
    placeholderKey: "chat_mentor_expert_placeholder",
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
  const { t } = useI18n();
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
  const mentorName = t(mentor.nameKey);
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
    const greetingMsg = t(MENTORS[ageGroup].greetingKey);
    const guestNote = isGuest && !guestQuestionUsed
      ? "\n\n\uD83C\uDF81 " + t("chat_guest_free_note")
      : "";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMessages([
      {
        role: "assistant",
        content: greetingMsg + guestNote,
        agent: t(MENTORS[ageGroup].nameKey),
        timestamp: new Date(),
      },
    ]);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShowPrompts(true);
  }, [ageGroup, isGuest, guestQuestionUsed, t]);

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
            content: err429?.message || t("chat_guest_limit_fallback"),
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
          content: data.reply || t("chat_error_no_response"),
          agent: data.agent || mentorName,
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
          content: t("chat_error_connection"),
          agent: mentorName,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  }, [input, loading, ageGroup, tradingStyle, mentorName, isGuest, guestQuestionUsed, t]);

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
        {t("chat_ask_mentor", { name: mentorName })}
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
              <div className="text-sm font-bold text-white">{mentorName}</div>
              <div className="text-[10px] text-slate-400">
                {ageGroup === "adults" ? `${styleInfo.emoji} ${t(styleInfo.labelKey)} ${t("chat_style_trader")}` : t("chat_ai_mentor")}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
              aria-label="Select age group"
              className="text-[10px] bg-white/[0.02] border border-white/[0.06] rounded px-2 py-1 text-slate-400 outline-none"
            >
              <option value="kids">{t("chat_age_kids")}</option>
              <option value="teens">{t("chat_age_teens")}</option>
              <option value="adults">{t("chat_age_pro")}</option>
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
                  aria-label={`Select ${style} trading style`}
                  aria-pressed={tradingStyle === style}
                  className={`flex-1 rounded-lg px-2 py-1.5 text-center transition-all ${
                    active
                      ? `bg-gradient-to-r ${s.color} text-white shadow-lg shadow-${style === "scalper" ? "red" : style === "swing" ? "cyan" : "emerald"}-500/20`
                      : "bg-white/[0.02] text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
                  }`}
                >
                  <div className="text-xs font-semibold">{s.emoji} {t(s.labelKey)}</div>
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
                ? t("chat_prompt_hint_adults")
                : ageGroup === "teens"
                ? t("chat_prompt_hint_teens")
                : t("chat_prompt_hint_kids")}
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
                    {t(pt.labelKey)}
                  </span>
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
          {t("chat_disclaimer")}
        </p>
      </div>

      {/* Guest Limit Banner */}
      {isGuest && guestQuestionUsed && (
        <div className="px-4 py-3 bg-gradient-to-r from-amber-500/10 to-orange-500/10 border-t border-amber-500/20">
          <div className="text-center">
            <p className="text-xs font-semibold text-amber-300 mb-1">
              {t("chat_guest_limit_reached")}
            </p>
            <p className="text-[10px] text-slate-400 mb-2">
              {t("chat_guest_limit_desc")}
            </p>
            <a
              href="/auth"
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#00f0ff] to-blue-600 px-4 py-2 text-xs font-semibold text-white hover:from-[#00f0ff]/80 hover:to-blue-500 transition-all hover:scale-105"
            >
              {t("chat_guest_signup")}
            </a>
          </div>
        </div>
      )}

      {/* Input */}
      <div className="px-3 py-3 border-t border-white/[0.06]">
        {isGuest && guestQuestionUsed ? (
          <div className="flex items-center justify-center gap-2 py-1">
            <span className="text-xs text-slate-600">{t("chat_guest_more_questions")}</span>
            <a
              href="/auth"
              className="text-xs font-semibold text-[#00f0ff] hover:text-[#00f0ff]/80 underline underline-offset-2"
            >
              {t("chat_guest_join")} &rarr;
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
                placeholder={isGuest ? t("chat_guest_placeholder") : t(mentor.placeholderKey)}
                aria-label="Chat message input"
                className="flex-1 bg-white/[0.02] border border-white/[0.06] rounded-lg px-4 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-[#00f0ff]/30"
                disabled={loading}
              />
              <button
                onClick={sendMessage}
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="rounded-lg bg-[#00f0ff] p-2.5 text-white hover:bg-[#00f0ff]/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
            {input.includes("[COIN]") && (
              <p className="text-[9px] text-[#ffaa00] mt-1 px-1">
                {t("chat_coin_hint")}
              </p>
            )}
            {isGuest && !guestQuestionUsed && (
              <p className="text-[9px] text-[#00ff88] mt-1 px-1 text-center">
                {t("chat_guest_free_remaining")}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
};
