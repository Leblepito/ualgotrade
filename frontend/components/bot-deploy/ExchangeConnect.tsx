"use client";

import { useState } from "react";

interface ExchangeConnectProps {
  onConnect: (connectionId: string | null, isPaper: boolean) => void;
}

export default function ExchangeConnect({ onConnect }: ExchangeConnectProps) {
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [isTestnet, setIsTestnet] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    balance?: number;
    permissions?: string[];
    canWithdraw?: boolean;
    error?: string;
    connectionId?: string;
  } | null>(null);

  const handleTest = async () => {
    if (!apiKey || !apiSecret) return;
    setTesting(true);
    setTestResult(null);

    try {
      const res = await fetch("/api/bot-deploy/exchange/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: apiKey,
          api_secret: apiSecret,
          is_testnet: isTestnet,
          exchange: "binance",
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setTestResult({ success: false, error: data.detail || data.error || "Connection failed" });
      } else {
        setTestResult({
          success: !data.can_withdraw,
          balance: data.balance,
          permissions: data.permissions,
          canWithdraw: data.can_withdraw,
          connectionId: data.connection_id,
          error: data.can_withdraw ? "Remove withdraw permission for security. We will NOT save keys with withdraw access." : undefined,
        });
      }
    } catch {
      setTestResult({ success: false, error: "Network error. Please try again." });
    } finally {
      setTesting(false);
    }
  };

  const handlePaperTrade = () => {
    onConnect(null, true);
  };

  const handleSaveAndContinue = () => {
    if (testResult?.connectionId) {
      onConnect(testResult.connectionId, false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Paper Trade Option */}
      <div className="rounded-xl bg-[#00ff88]/5 border border-[#00ff88]/20 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#00ff88] mb-1">Quick Start: Paper Trade</h3>
            <p className="text-xs text-slate-400">No API key needed. Trade with simulated money using live prices.</p>
          </div>
          <button
            type="button"
            onClick={handlePaperTrade}
            className="px-5 py-2.5 rounded-xl text-sm font-bold bg-[#00ff88]/10 border border-[#00ff88]/30 text-[#00ff88] hover:bg-[#00ff88]/20 transition-colors"
          >
            Start Paper Trade
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-white/[0.06]" />
        <span className="text-xs text-slate-500 font-medium">OR CONNECT EXCHANGE</span>
        <div className="flex-1 h-px bg-white/[0.06]" />
      </div>

      {/* Exchange Connect */}
      <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
        <h2 className="text-lg font-bold text-white font-display mb-4">Connect Binance</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5 font-medium">API Key</label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Enter your Binance API key"
              className="w-full px-4 py-2.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white text-sm placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]/40"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5 font-medium">API Secret</label>
            <input
              type="password"
              value={apiSecret}
              onChange={(e) => setApiSecret(e.target.value)}
              placeholder="Enter your Binance API secret"
              className="w-full px-4 py-2.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white text-sm placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]/40"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isTestnet}
              onChange={(e) => setIsTestnet(e.target.checked)}
              className="w-4 h-4 rounded accent-[#00f0ff]"
            />
            <span className="text-sm text-slate-300">Use Testnet</span>
            <span className="text-[10px] text-[#ffaa00] bg-[#ffaa00]/10 px-2 py-0.5 rounded-full">Recommended</span>
          </label>

          <button
            type="button"
            onClick={handleTest}
            disabled={!apiKey || !apiSecret || testing}
            className="w-full px-5 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {testing ? "Testing Connection..." : "Test Connection"}
          </button>
        </div>

        {/* Test Results */}
        {testResult && (
          <div className={`mt-4 rounded-xl p-4 ${
            testResult.canWithdraw
              ? "bg-[#ff3366]/10 border border-[#ff3366]/20"
              : testResult.success
              ? "bg-[#00ff88]/10 border border-[#00ff88]/20"
              : "bg-[#ff3366]/10 border border-[#ff3366]/20"
          }`}>
            {testResult.canWithdraw && (
              <div className="flex items-start gap-2">
                <span className="text-lg">⚠️</span>
                <div>
                  <p className="text-sm font-bold text-[#ff3366]">Withdraw Permission Detected!</p>
                  <p className="text-xs text-[#ff3366]/80 mt-1">{testResult.error}</p>
                </div>
              </div>
            )}
            {testResult.success && !testResult.canWithdraw && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">✅</span>
                  <span className="text-sm font-bold text-[#00ff88]">Connection Successful</span>
                </div>
                {testResult.balance !== undefined && (
                  <p className="text-sm text-slate-300">
                    Balance: <span className="text-white font-bold">${testResult.balance.toLocaleString()}</span> USDT
                  </p>
                )}
                {testResult.permissions && (
                  <div className="flex flex-wrap gap-1.5">
                    {testResult.permissions.map((p) => (
                      <span key={p} className="text-[10px] px-2 py-0.5 rounded-full bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20">
                        {p}
                      </span>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleSaveAndContinue}
                  className="w-full mt-2 px-5 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
                >
                  Save & Continue
                </button>
              </div>
            )}
            {!testResult.success && !testResult.canWithdraw && (
              <p className="text-sm text-[#ff3366]">{testResult.error}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
