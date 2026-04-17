"use client";

import { useState } from "react";
import { postApi, ApiError } from "@/lib/fetcher";

interface ExchangeConnectProps {
  onConnect: (connectionId: string | null, isPaper: boolean) => void;
}

const EXCHANGES = [
  { id: "binance", name: "Binance", icon: "🟡", hasPassphrase: false, testnetSupported: true },
  { id: "bybit", name: "Bybit", icon: "🟠", hasPassphrase: false, testnetSupported: true },
  { id: "okx", name: "OKX", icon: "⚪", hasPassphrase: true, testnetSupported: true },
  { id: "kucoin", name: "KuCoin", icon: "🟢", hasPassphrase: true, testnetSupported: false },
  { id: "bitget", name: "Bitget", icon: "🔵", hasPassphrase: false, testnetSupported: true },
] as const;

type ExchangeId = (typeof EXCHANGES)[number]["id"];

export default function ExchangeConnect({ onConnect }: ExchangeConnectProps) {
  const [selectedExchange, setSelectedExchange] = useState<ExchangeId>("binance");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [label, setLabel] = useState("");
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

  const exchange = EXCHANGES.find((e) => e.id === selectedExchange)!;

  const handleTest = async () => {
    if (!apiKey || !apiSecret) return;
    setTesting(true);
    setTestResult(null);

    try {
      const data = await postApi<{
        balance?: number;
        permissions?: string[];
        can_withdraw?: boolean;
        connection_id?: string;
      }>("/api/bot-deploy/exchange/connect", {
        api_key: apiKey,
        api_secret: apiSecret,
        passphrase: exchange.hasPassphrase ? passphrase : undefined,
        label: label || undefined,
        is_testnet: isTestnet,
        exchange: selectedExchange,
      });

      setTestResult({
        success: !data.can_withdraw,
        balance: data.balance,
        permissions: data.permissions,
        canWithdraw: data.can_withdraw,
        connectionId: data.connection_id,
        error: data.can_withdraw ? "Remove withdraw permission for security. We will NOT save keys with withdraw access." : undefined,
      });
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Network error. Please try again.";
      setTestResult({ success: false, error: message });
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

      {/* Exchange Selector */}
      <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6">
        <h2 className="text-lg font-bold text-white font-display mb-4">Select Exchange</h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mb-6">
          {EXCHANGES.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => { setSelectedExchange(ex.id); setTestResult(null); setPassphrase(""); }}
              className={`flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium border transition-all ${
                selectedExchange === ex.id
                  ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]"
                  : "bg-white/[0.02] border-white/[0.06] text-slate-400 hover:text-white hover:border-white/[0.12]"
              }`}
            >
              <span className="text-lg">{ex.icon}</span>
              <span>{ex.name}</span>
            </button>
          ))}
        </div>

        {/* API Key Form */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5 font-medium">
              Connection Label <span className="text-slate-600">(optional)</span>
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={`My ${exchange.name} Account`}
              className="w-full px-4 py-2.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]/40"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5 font-medium">{exchange.name} API Key</label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={`Enter your ${exchange.name} API key`}
              className="w-full px-4 py-2.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white text-sm placeholder:text-slate-400 focus:outline-none focus:border-[#00f0ff]/40"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5 font-medium">{exchange.name} API Secret</label>
            <input
              type="password"
              value={apiSecret}
              onChange={(e) => setApiSecret(e.target.value)}
              placeholder={`Enter your ${exchange.name} API secret`}
              className="w-full px-4 py-2.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white text-sm placeholder:text-slate-400 focus:outline-none focus:border-[#00f0ff]/40"
            />
          </div>

          {/* Passphrase field for OKX/KuCoin */}
          {exchange.hasPassphrase && (
            <div>
              <label className="block text-xs text-slate-400 mb-1.5 font-medium">API Passphrase</label>
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder={`Enter your ${exchange.name} API passphrase`}
                className="w-full px-4 py-2.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white text-sm placeholder:text-slate-400 focus:outline-none focus:border-[#00f0ff]/40"
              />
            </div>
          )}

          {exchange.testnetSupported && (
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
          )}

          {/* Security note */}
          <div className="flex items-start gap-2 p-3 rounded-lg bg-white/[0.02] border border-white/[0.04]">
            <span className="text-sm">🔒</span>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              API keys are encrypted with AES-256 (Fernet) before storage. We never request withdraw permissions. Your keys are safe.
            </p>
          </div>

          <button
            type="button"
            onClick={handleTest}
            disabled={!apiKey || !apiSecret || testing || (exchange.hasPassphrase && !passphrase)}
            className="w-full px-5 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {testing ? "Testing Connection..." : `Test ${exchange.name} Connection`}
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
                  <span className="text-sm font-bold text-[#00ff88]">{exchange.name} Connected</span>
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
