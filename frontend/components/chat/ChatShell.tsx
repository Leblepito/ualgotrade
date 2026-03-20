"use client";

import React, { useRef, useEffect, useCallback } from "react";

/* ------------------------------------------------------------------ */
/*  Public types                                                        */
/* ------------------------------------------------------------------ */

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  agent?: string;
  timestamp?: Date;
}

export interface ChatShellProps {
  /** Whether the chat panel is visible */
  open: boolean;

  /** Messages to render */
  messages: ChatMessage[];

  /** Current input value (controlled) */
  input: string;
  onInputChange: (value: string) => void;

  /** Called when the user submits a message */
  onSend: () => void;

  /** True while waiting for an AI response */
  loading: boolean;

  /** Input placeholder text */
  placeholder?: string;

  /** Disable the input (e.g. guest limit) */
  inputDisabled?: boolean;

  /* ----- Customisation slots ----- */

  /** Custom header rendered inside the panel (above messages) */
  header?: React.ReactNode;

  /** Content rendered below the message list but above the input (e.g. prompts, disclaimers) */
  belowMessages?: React.ReactNode;

  /** Content rendered below the input area (e.g. guest hints) */
  belowInput?: React.ReactNode;

  /** Completely replace the input area (e.g. for guest-limit CTA) */
  inputOverride?: React.ReactNode;

  /** Custom message renderer. Return null to use default rendering. */
  renderMessage?: (msg: ChatMessage, index: number) => React.ReactNode;

  /** Custom loading indicator. Defaults to bouncing dots. */
  renderLoading?: () => React.ReactNode;

  /* ----- Styling ----- */

  /** Extra class on the outer panel div */
  panelClassName?: string;

  /** Panel inline styles */
  panelStyle?: React.CSSProperties;

  /** Accent colour for default bubbles and dots. Defaults to #00f0ff */
  accentColor?: string;

  /** Message list max-height override */
  messagesMaxHeight?: string;
}

/* ------------------------------------------------------------------ */
/*  Default sub-components                                              */
/* ------------------------------------------------------------------ */

function DefaultLoadingDots({ color = "#00f0ff" }: { color?: string }) {
  return (
    <div className="flex justify-start">
      <div className="bg-white/[0.02] rounded-lg rounded-bl-md px-4 py-3">
        <div className="flex items-center gap-1">
          <div
            className="w-2 h-2 rounded-full animate-bounce"
            style={{ backgroundColor: color, animationDelay: "0ms" }}
          />
          <div
            className="w-2 h-2 rounded-full animate-bounce"
            style={{ backgroundColor: color, animationDelay: "150ms" }}
          />
          <div
            className="w-2 h-2 rounded-full animate-bounce"
            style={{ backgroundColor: color, animationDelay: "300ms" }}
          />
        </div>
      </div>
    </div>
  );
}

function DefaultMessageBubble({
  msg,
  accentColor,
}: {
  msg: ChatMessage;
  accentColor: string;
}) {
  const isUser = msg.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
          isUser
            ? "rounded-br-md"
            : "bg-white/[0.02] text-slate-200 rounded-bl-md"
        }`}
        style={isUser ? { backgroundColor: `${accentColor}33`, color: `${accentColor}e6` } : undefined}
      >
        {!isUser && msg.agent && (
          <div
            className="text-[10px] font-semibold mb-1"
            style={{ color: accentColor }}
          >
            {msg.agent}
          </div>
        )}
        <div className="whitespace-pre-wrap">{msg.content}</div>
        {msg.timestamp && (
          <div className="text-[9px] text-slate-600 mt-1">
            {msg.timestamp.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  ChatShell                                                           */
/* ------------------------------------------------------------------ */

export function ChatShell({
  open,
  messages,
  input,
  onInputChange,
  onSend,
  loading,
  placeholder = "Type a message...",
  inputDisabled = false,
  header,
  belowMessages,
  belowInput,
  inputOverride,
  renderMessage,
  renderLoading,
  panelClassName = "",
  panelStyle,
  accentColor = "#00f0ff",
  messagesMaxHeight = "400px",
}: ChatShellProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Focus input when panel opens
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        onSend();
      }
    },
    [onSend],
  );

  if (!open) return null;

  return (
    <div
      className={`flex flex-col overflow-hidden ${panelClassName}`}
      style={panelStyle}
    >
      {/* Header slot */}
      {header}

      {/* Message list */}
      <div
        className="flex-1 overflow-y-auto px-4 py-3 space-y-3"
        style={{ maxHeight: messagesMaxHeight }}
      >
        {messages.map((msg, i) => {
          if (renderMessage) {
            const custom = renderMessage(msg, i);
            if (custom !== null) return <React.Fragment key={i}>{custom}</React.Fragment>;
          }
          return (
            <DefaultMessageBubble
              key={i}
              msg={msg}
              accentColor={accentColor}
            />
          );
        })}

        {loading &&
          (renderLoading ? renderLoading() : <DefaultLoadingDots color={accentColor} />)}

        <div ref={messagesEndRef} />
      </div>

      {/* Below-messages slot (prompts, disclaimers, quick questions) */}
      {belowMessages}

      {/* Input area */}
      {inputOverride ?? (
        <div className="px-3 py-3 border-t border-white/[0.06]">
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              aria-label="Chat message input"
              className="flex-1 bg-white/[0.02] border border-white/[0.06] rounded-lg px-4 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-[#00f0ff]/30"
              style={{ borderColor: undefined }}
              disabled={loading || inputDisabled}
            />
            <button
              onClick={onSend}
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="rounded-lg p-2.5 text-white hover:opacity-80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              style={{ backgroundColor: accentColor }}
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                />
              </svg>
            </button>
          </div>
          {belowInput}
        </div>
      )}
    </div>
  );
}
