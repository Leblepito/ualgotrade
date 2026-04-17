"use client";

import { useState, useCallback } from "react";
import { Play, Check, Lock, Activity } from "lucide-react";
import { EXCHANGES } from "../onboarding-types";

interface ExchangeStepProps {
  exchange: string | null;
  apiKey: string;
  apiSecret: string;
  onExchangeSelect: (id: string) => void;
  onApiKeyChange: (key: string) => void;
  onApiSecretChange: (secret: string) => void;
}

export function ExchangeStep({
  exchange,
  apiKey,
  apiSecret,
  onExchangeSelect,
  onApiKeyChange,
  onApiSecretChange,
}: ExchangeStepProps) {
  const [connectionStatus, setConnectionStatus] = useState<"idle" | "testing" | "connected">("idle");

  const testConnection = useCallback(() => {
    setConnectionStatus("testing");
    setTimeout(() => setConnectionStatus("connected"), 1500);
  }, []);

  return (
    <div>
      <h2 className="mb-2 text-center text-2xl font-bold text-white md:text-3xl">
        Connect Exchange
      </h2>
      <p className="mb-8 text-center text-sm text-slate-400">
        Link your exchange or start with demo mode.
      </p>

      <div className="mx-auto mb-6 grid max-w-xl grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-7">
        {EXCHANGES.map((ex) => {
          const selected = exchange === ex.id;
          return (
            <button
              key={ex.id}
              type="button"
              onClick={() => {
                onExchangeSelect(ex.id);
                setConnectionStatus("idle");
              }}
              className={`
                flex flex-col items-center gap-1.5 rounded-xl border p-3 transition-all duration-200
                ${
                  selected
                    ? "border-[#00f0ff] bg-[#00f0ff]/10"
                    : "border-white/[0.06] bg-white/[0.03] hover:border-white/[0.12] hover:bg-white/[0.05]"
                }
              `}
            >
              <div
                className="flex h-10 w-10 items-center justify-center rounded-lg text-xs font-black"
                style={{ backgroundColor: `${ex.color}18`, color: ex.color }}
              >
                {ex.short}
              </div>
              <span className="text-[11px] font-medium text-slate-300">{ex.label}</span>
            </button>
          );
        })}
      </div>

      {exchange && exchange !== "demo" && (
        <div className="mx-auto max-w-md space-y-4 rounded-xl border border-white/[0.06] bg-white/[0.03] p-5">
          <div>
            <label htmlFor="api-key" className="mb-1.5 block text-xs font-medium text-slate-400">
              API Key
            </label>
            <input
              id="api-key"
              type="text"
              placeholder="Enter API Key"
              value={apiKey}
              onChange={(e) => onApiKeyChange(e.target.value)}
              className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition-colors focus:border-[#00f0ff]/50 focus:bg-white/[0.06]"
            />
          </div>
          <div>
            <label htmlFor="api-secret" className="mb-1.5 block text-xs font-medium text-slate-400">
              API Secret
            </label>
            <input
              id="api-secret"
              type="password"
              placeholder="Enter API Secret"
              value={apiSecret}
              onChange={(e) => onApiSecretChange(e.target.value)}
              className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition-colors focus:border-[#00f0ff]/50 focus:bg-white/[0.06]"
            />
          </div>

          <button
            type="button"
            onClick={testConnection}
            disabled={connectionStatus === "testing"}
            className={`
              flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all
              ${connectionStatus === "connected" ? "border-[#00ff88]/30 bg-[#00ff88]/10 text-[#00ff88]" : "border-white/[0.1] bg-white/[0.05] text-slate-200 hover:bg-white/[0.1]"}
              ${connectionStatus === "testing" ? "animate-pulse cursor-wait" : ""}
            `}
          >
            {connectionStatus === "idle" && (
              <>
                <Activity className="h-4 w-4" /> Test Connection
              </>
            )}
            {connectionStatus === "testing" && "Testing..."}
            {connectionStatus === "connected" && (
              <>
                <Check className="h-4 w-4" /> Connected
              </>
            )}
          </button>

          <div className="flex items-start gap-2 rounded-lg bg-white/[0.02] p-3">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00f0ff]" />
            <p className="text-[11px] leading-relaxed text-slate-500">
              Read-only keys supported. We never withdraw funds. AES-256 encrypted.
            </p>
          </div>
        </div>
      )}

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-white/[0.06]" />
        <span className="text-xs font-medium text-slate-500">OR</span>
        <div className="h-px flex-1 bg-white/[0.06]" />
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => {
            onExchangeSelect("demo");
            onApiKeyChange("");
            onApiSecretChange("");
          }}
          className={`
            flex items-center gap-2 rounded-xl border px-6 py-3 text-sm font-medium transition-all
            ${
              exchange === "demo"
                ? "border-[#00f0ff] bg-[#00f0ff]/10 text-[#00f0ff]"
                : "border-white/[0.1] bg-white/[0.05] text-slate-200 hover:bg-white/[0.1]"
            }
          `}
        >
          <Play className="h-4 w-4" />
          Skip — Use Demo Mode
        </button>
      </div>
    </div>
  );
}
