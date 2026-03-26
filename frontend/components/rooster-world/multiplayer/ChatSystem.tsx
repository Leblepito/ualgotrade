"use client";

import { useState, useRef, useEffect, useCallback } from "react";

export interface ChatMsg {
  senderId: string;
  name: string;
  text: string;
  channel: string;
  timestamp: number;
}

interface ChatSystemProps {
  messages: ChatMsg[];
  onSendChat: (text: string) => void;
  onSendWhisper: (targetId: string, text: string) => void;
  onSendEmote: (emoteId: string) => void;
  playerName?: string;
}

type ChatTab = "zone" | "whisper" | "clan";

const EMOTES = [
  { id: "bow", icon: "🙇", label: "Bow" },
  { id: "crow", icon: "🐓", label: "Crow" },
  { id: "dance", icon: "💃", label: "Dance" },
  { id: "challenge", icon: "⚔️", label: "Challenge" },
  { id: "trade", icon: "🤝", label: "Trade" },
];

const VALID_EMOTE_IDS = EMOTES.map((e) => e.id);

export function ChatSystem({
  messages,
  onSendChat,
  onSendWhisper,
  onSendEmote,
  playerName = "You",
}: ChatSystemProps) {
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState("");
  const [activeTab, setActiveTab] = useState<ChatTab>("zone");
  const [showEmotes, setShowEmotes] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length]);

  // Toggle with T key (only when not typing in an input)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === "t") {
        setExpanded((v) => !v);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Filter messages by active tab
  const filtered = messages.filter((msg) => {
    if (activeTab === "zone") return msg.channel === "zone" || msg.channel === "system";
    if (activeTab === "whisper") return msg.channel === "whisper";
    if (activeTab === "clan") return msg.channel === "clan";
    return true;
  });

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const text = input.trim();
      if (!text) return;

      // Parse whisper command: /w PlayerName message
      if (text.startsWith("/w ")) {
        const rest = text.slice(3);
        const spaceIdx = rest.indexOf(" ");
        if (spaceIdx !== -1) {
          const targetName = rest.slice(0, spaceIdx);
          const whisperText = rest.slice(spaceIdx + 1).trim();
          if (targetName && whisperText) {
            onSendWhisper(targetName, whisperText);
          }
        }
      }
      // Parse emote slash commands
      else if (text.startsWith("/")) {
        const emoteId = text.slice(1).toLowerCase();
        if (VALID_EMOTE_IDS.includes(emoteId)) {
          onSendEmote(emoteId);
        } else {
          onSendChat(text);
        }
      } else {
        onSendChat(text);
      }

      setInput("");
    },
    [input, onSendChat, onSendWhisper, onSendEmote]
  );

  const handleEmoteClick = useCallback(
    (emoteId: string) => {
      onSendEmote(emoteId);
      setShowEmotes(false);
    },
    [onSendEmote]
  );

  const getMessageStyle = (msg: ChatMsg): string => {
    if (msg.channel === "system") return "text-amber-400 italic";
    if (msg.channel === "whisper") return "text-purple-400";
    if (msg.channel === "clan") return "text-emerald-400";
    return "text-slate-300";
  };

  const getNameColor = (msg: ChatMsg): string => {
    if (msg.channel === "system") return "text-amber-500";
    if (msg.channel === "whisper") return "text-purple-300";
    return "text-[#00f0ff]";
  };

  const tabCount = (tab: ChatTab): number =>
    messages.filter((msg) => {
      if (tab === "zone") return msg.channel === "zone" || msg.channel === "system";
      if (tab === "whisper") return msg.channel === "whisper";
      if (tab === "clan") return msg.channel === "clan";
      return false;
    }).length;

  return (
    <div
      className={[
        "pointer-events-auto absolute z-30",
        // Desktop
        "bottom-4 left-4 w-[300px]",
        // Mobile: full-width, pinned to bottom
        "max-md:w-full max-md:left-0 max-md:bottom-0 max-md:px-2",
      ].join(" ")}
    >
      {/* Toggle button */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className={[
          "mb-1 rounded-lg border border-white/10 bg-black/60 px-3 py-1",
          "text-[10px] text-slate-400 backdrop-blur-sm transition-colors hover:bg-white/10",
          "max-md:w-full max-md:rounded-b-none",
        ].join(" ")}
      >
        {/* suppress playerName unused-var lint */}
        <span aria-hidden="true" className="sr-only">{playerName}</span>
        💬 Chat ({filtered.length}) {expanded ? "▼" : "▲"}
        <span className="ml-1 text-slate-600">[T]</span>
      </button>

      {expanded && (
        <div className="rounded-xl border border-white/10 bg-black/80 backdrop-blur-md max-md:rounded-t-none">
          {/* Tab bar */}
          <div className="flex border-b border-white/10">
            {(["zone", "whisper", "clan"] as ChatTab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={[
                  "flex-1 px-2 py-1.5 text-[10px] font-medium capitalize transition-colors",
                  activeTab === tab
                    ? "border-b-2 border-[#00f0ff] bg-white/[0.03] text-[#00f0ff]"
                    : "text-slate-500 hover:text-slate-300",
                ].join(" ")}
              >
                {tab === "zone"
                  ? `🌍 Zone`
                  : tab === "whisper"
                  ? `💜 Whisper`
                  : `🛡️ Clan`}
                <span className="ml-1 text-[8px] opacity-60">({tabCount(tab)})</span>
              </button>
            ))}
          </div>

          {/* Message list */}
          <div
            ref={scrollRef}
            className={[
              "h-[200px] overflow-y-auto p-3 space-y-1",
              "scrollbar-thin scrollbar-thumb-white/10",
              "max-md:h-[40vh]",
            ].join(" ")}
          >
            {filtered.length === 0 && (
              <p className="py-4 text-center text-[10px] text-slate-600">
                {activeTab === "zone"
                  ? "No messages yet..."
                  : activeTab === "whisper"
                  ? "No whispers..."
                  : "Join a clan to chat"}
              </p>
            )}

            {filtered.map((msg, i) => (
              <div
                key={`${msg.timestamp}-${msg.senderId}-${i}`}
                className="text-[11px] leading-relaxed"
              >
                {msg.channel === "system" ? (
                  <span className="text-[10px] italic text-amber-400">
                    [System] {msg.text}
                  </span>
                ) : (
                  <>
                    <span className={`font-semibold ${getNameColor(msg)}`}>
                      {msg.channel === "whisper"
                        ? `[${msg.name} → you]`
                        : `${msg.name}:`}
                    </span>{" "}
                    <span className={getMessageStyle(msg)}>{msg.text}</span>
                  </>
                )}
              </div>
            ))}
          </div>

          {/* Input area */}
          <div className="border-t border-white/10 p-2">
            <div className="flex items-center gap-1">
              {/* Emote picker button */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowEmotes((v) => !v)}
                  className="rounded-lg border border-white/10 bg-white/[0.05] px-2 py-1.5 text-xs transition-colors hover:bg-white/10"
                  title="Emotes"
                  aria-label="Open emote picker"
                >
                  😀
                </button>

                {showEmotes && (
                  <div className="absolute bottom-10 left-0 flex gap-1 rounded-xl border border-white/10 bg-black/90 p-2 backdrop-blur-md">
                    {EMOTES.map((emote) => (
                      <button
                        key={emote.id}
                        type="button"
                        onClick={() => handleEmoteClick(emote.id)}
                        className="rounded-lg px-2 py-1 text-sm transition-colors hover:bg-white/10"
                        title={emote.label}
                        aria-label={emote.label}
                      >
                        {emote.icon}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Text input + send */}
              <form onSubmit={handleSubmit} className="flex flex-1 gap-1">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value.slice(0, 200))}
                  placeholder={
                    activeTab === "whisper"
                      ? "/w Name message..."
                      : "Type a message..."
                  }
                  maxLength={200}
                  autoComplete="off"
                  className={[
                    "flex-1 rounded-lg border border-white/10 bg-white/[0.05]",
                    "px-3 py-1.5 text-xs text-white placeholder:text-slate-600",
                    "focus:border-[#00f0ff]/30 focus:outline-none",
                  ].join(" ")}
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#00f0ff]/20 px-3 py-1.5 text-xs text-[#00f0ff] transition-colors hover:bg-[#00f0ff]/30"
                  aria-label="Send message"
                >
                  ↵
                </button>
              </form>
            </div>

            {/* Quick-command hint */}
            <p className="mt-1 text-[8px] text-slate-600">
              /bow /crow /dance /challenge /trade &nbsp;|&nbsp; /w name msg
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
