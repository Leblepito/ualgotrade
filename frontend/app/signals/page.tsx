"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { SignalFeed } from "@/components/SignalFeed";
import WSStatusIndicator from "@/components/WSStatusIndicator";
import { useSwarmContext } from "@/contexts/SwarmWebSocketContext";
import { Button } from "@/components/ui/Button";
import type { TradingSignal } from "@/types/swarm";

export default function SignalsPage() {
  const { signals: wsSignals, rawSignals, wsStatus, delayMs, isRealtime, planCode } = useSwarmContext();
  const [filter, setFilter] = useState<string>("all");
  const [restSignals, setRestSignals] = useState<TradingSignal[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Use WebSocket signals when connected, otherwise fall back to REST
  const isWsConnected = wsStatus === "connected";
  const signals = isWsConnected && wsSignals.length > 0 ? wsSignals : restSignals;

  // REST fallback: fetch signals from the AI Engine via Next.js API proxy
  const fetchSignals = useCallback(async () => {
    try {
      const res = await fetch("/api/swarm?action=signals&limit=50");
      if (!res.ok) return;
      const data = await res.json();
      if (data.signals && Array.isArray(data.signals)) {
        setRestSignals(data.signals);
      }
    } catch {
      // AI Engine not reachable — keep existing signals
    }
  }, []);

  // Poll REST every 15s when WebSocket is not connected
  useEffect(() => {
    fetchSignals(); // initial fetch
    if (!isWsConnected) {
      pollRef.current = setInterval(fetchSignals, 15_000);
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [fetchSignals, isWsConnected]);

  // Trigger a manual scan via the AI Engine
  const handleScan = async () => {
    setScanning(true);
    setScanResult(null);
    try {
      const res = await fetch("/api/swarm?action=scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbols: ["BTCUSDT", "ETHUSDT"] }),
      });
      const data = await res.json();
      if (res.ok) {
        setScanResult(`Scan complete — ${data.scanned || 0} symbols analyzed`);
        // Refresh signals after scan
        setTimeout(fetchSignals, 1000);
      } else {
        setScanResult(`Scan failed: ${data.error || "unknown error"}`);
      }
    } catch {
      setScanResult("AI Engine unreachable — make sure it is running");
    } finally {
      setScanning(false);
    }
  };

  const filteredSignals = filter === "all"
    ? signals
    : signals.filter((s) => s.status === filter);

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Navbar />
      <div className="max-w-5xl mx-auto px-4 py-8">

        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold">Signal History</h1>
            <p className="text-sm text-slate-400 mt-1 flex flex-wrap items-center gap-2">
              {signals.length} signals
              {!isRealtime && (
                <span className="text-amber-400 text-xs bg-amber-400/10 px-2 py-0.5 rounded-full">
                  {delayMs >= 3600000 ? "1h delay" : `${Math.round(delayMs / 60000)}m delay`}
                  {" — "}
                  <a href="/pricing" className="underline hover:text-amber-300">
                    Get real-time
                  </a>
                </span>
              )}
              {isRealtime && rawSignals.length !== signals.length && (
                <span className="text-slate-500 text-xs">
                  ({rawSignals.length} total including pending)
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <WSStatusIndicator status={wsStatus} />
            <Button
              variant="primary"
              size="sm"
              loading={scanning}
              onClick={handleScan}
            >
              Scan Now
            </Button>
          </div>
        </div>

        {/* Scan result message */}
        {scanResult && (
          <div className={`mb-4 rounded-xl border px-4 py-2 text-xs font-medium ${
            scanResult.includes("failed") || scanResult.includes("unreachable")
              ? "border-red-500/20 bg-red-500/5 text-red-300"
              : "border-emerald-500/20 bg-emerald-500/5 text-emerald-300"
          }`}>
            {scanResult}
          </div>
        )}

        {/* Filter buttons */}
        <div className="flex flex-wrap gap-2 mb-4">
          {["all", "approved", "rejected", "pending", "executed"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                filter === f
                  ? "bg-cyan-600 text-white"
                  : "bg-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>

        {/* Live indicator bar */}
        {isWsConnected && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs text-emerald-300 font-medium">
              Live — signals update automatically
            </span>
          </div>
        )}

        {/* REST polling indicator */}
        {!isWsConnected && restSignals.length > 0 && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-2">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span className="text-xs text-amber-300 font-medium">
              Polling — signals update every 15 seconds
            </span>
          </div>
        )}

        <SignalFeed signals={filteredSignals} />

        {/* Upgrade CTA */}
        {!isRealtime && signals.length > 0 && (
          <div className="mt-8 rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-5 text-center">
            <p className="text-sm text-slate-300 mb-3">
              {planCode === "pro"
                ? "Pro plan: signals delayed 5 minutes."
                : "Free plan: signals delayed 1 hour."}
              {" "}Upgrade to Premium to see signals the moment they are generated.
            </p>
            <a
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:from-cyan-400 hover:to-blue-500 transition-all"
            >
              Upgrade for Real-Time Signals
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
