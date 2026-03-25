"use client";

import { useState, useRef, useEffect } from "react";

interface ChatMessage {
  senderId: string;
  name: string;
  text: string;
  timestamp: number;
}

interface ChatPanelProps {
  messages: ChatMessage[];
  onSend: (text: string) => void;
}

export function ChatPanel({ messages, onSend }: ChatPanelProps) {
  const [input, setInput] = useState("");
  const [expanded, setExpanded] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    onSend(input.trim());
    setInput("");
  }

  return (
    <div className="pointer-events-auto absolute bottom-4 left-4 w-72">
      {/* Toggle */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="mb-1 rounded-lg border border-white/10 bg-black/60 px-3 py-1 text-[10px] text-slate-400 backdrop-blur-sm"
      >
        💬 Chat {expanded ? "▼" : "▲"}
      </button>

      {expanded && (
        <div className="rounded-xl border border-white/10 bg-black/70 backdrop-blur-sm">
          <div
            ref={scrollRef}
            className="max-h-40 overflow-y-auto p-3 space-y-1"
          >
            {messages.length === 0 && (
              <p className="text-[10px] text-slate-600">No messages yet...</p>
            )}
            {messages.map((msg, i) => (
              <div key={i} className="text-[11px]">
                <span className="font-semibold text-[#00f0ff]">{msg.name}:</span>{" "}
                <span className="text-slate-300">{msg.text}</span>
              </div>
            ))}
          </div>
          <form onSubmit={handleSubmit} className="border-t border-white/10 p-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value.slice(0, 200))}
              placeholder="Type a message..."
              className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-white placeholder:text-slate-600 focus:outline-none"
            />
          </form>
        </div>
      )}
    </div>
  );
}
