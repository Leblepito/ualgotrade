"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { getAccessToken } from "@/lib/auth";

/* ------------------------------------------------------------------ */
/*  Types                                                               */
/* ------------------------------------------------------------------ */

type AgeGroup = "kids" | "teens" | "adults";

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

const API_BASE = typeof window !== "undefined"
  ? process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080"
  : "";

/* ------------------------------------------------------------------ */
/*  Component                                                           */
/* ------------------------------------------------------------------ */

export const ExpertChat: React.FC<ExpertChatProps> = ({
  defaultAgeGroup = "adults",
  className = "",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [ageGroup, setAgeGroup] = useState<AgeGroup>(defaultAgeGroup);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const mentor = MENTORS[ageGroup];

  // Add greeting when age group changes
  useEffect(() => {
    setMessages([
      {
        role: "assistant",
        content: MENTORS[ageGroup].greeting,
        agent: MENTORS[ageGroup].name,
        timestamp: new Date(),
      },
    ]);
  }, [ageGroup]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = useCallback(async () => {
    if (!input.trim() || loading) return;

    const userMsg: Message = { role: "user", content: input.trim(), timestamp: new Date() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const token = getAccessToken();
      const headers: HeadersInit = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/ai/expert`, {
        method: "POST",
        headers,
        body: JSON.stringify({ message: userMsg.content, ageGroup }),
        credentials: "include",
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply || "I couldn't generate a response. Please try again.",
          agent: data.agent || mentor.name,
          timestamp: new Date(),
        },
      ]);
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
  }, [input, loading, ageGroup, mentor.name]);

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
        className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-xl hover:from-cyan-400 hover:to-blue-500 transition-all hover:scale-105 ${className}`}
      >
        <span className="text-lg">{mentor.emoji}</span>
        Ask {mentor.name}
      </button>
    );
  }

  return (
    <div className={`fixed bottom-6 right-6 z-50 w-96 max-h-[600px] flex flex-col rounded-2xl border border-white/10 bg-slate-900 shadow-2xl ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-slate-800 rounded-t-2xl">
        <div className="flex items-center gap-2">
          <span className="text-xl">{mentor.emoji}</span>
          <div>
            <div className="text-sm font-bold text-white">{mentor.name}</div>
            <div className="text-[10px] text-slate-400">AI Trading Mentor</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Age group switcher */}
          <select
            value={ageGroup}
            onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
            className="text-[10px] bg-white/5 border border-white/10 rounded px-2 py-1 text-slate-300 outline-none"
          >
            <option value="kids">Kids (7-12)</option>
            <option value="teens">Teens (13-17)</option>
            <option value="adults">Adults (18+)</option>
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

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 max-h-[400px]">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                msg.role === "user"
                  ? "bg-cyan-500/20 text-cyan-100 rounded-br-md"
                  : "bg-white/5 text-slate-200 rounded-bl-md"
              }`}
            >
              {msg.role === "assistant" && msg.agent && (
                <div className="text-[10px] text-cyan-400 font-semibold mb-1">{msg.agent}</div>
              )}
              <div className="whitespace-pre-wrap">{msg.content}</div>
              <div className="text-[9px] text-slate-500 mt-1">
                {msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-white/5 rounded-2xl rounded-bl-md px-4 py-3">
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                <div className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                <div className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Disclaimer */}
      <div className="px-4 py-1">
        <p className="text-[9px] text-slate-500 text-center">
          Educational purposes only. Not investment advice.
        </p>
      </div>

      {/* Input */}
      <div className="flex items-center gap-2 px-3 py-3 border-t border-white/10">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={mentor.placeholder}
          className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-500/30"
          disabled={loading}
        />
        <button
          onClick={sendMessage}
          disabled={loading || !input.trim()}
          className="rounded-xl bg-cyan-500 p-2.5 text-white hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </div>
    </div>
  );
};
