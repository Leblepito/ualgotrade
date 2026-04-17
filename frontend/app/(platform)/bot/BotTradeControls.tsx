"use client";

import { useState } from "react";
import type { Trade, ScanResult } from "./bot-types";
import { AVAILABLE_SYMBOLS, AVAILABLE_TIMEFRAMES, toggleItem, scanSetups } from "./bot-types";
import { TradeRow, SetupCard } from "./BotStatusPanel";
import { SignalFeed } from "@/components/SignalFeed";
import type { TradingSignal } from "@/types/swarm";
import type { TickerData } from "@/hooks/useBinanceStream";

interface BotTradeControlsProps {
  // Trades tab
  trades: Trade[];
  // Scan tab
  // Signals tab
  swarmSignals: TradingSignal[];
  isRunning: boolean;
  isRealtime: boolean;
  delayMs: number;
  tickers: Record<string, TickerData>;
  activeTab: "trades" | "signals" | "scan";
}

export default function BotTradeControls({
  trades,
  swarmSignals,
  isRunning,
  isRealtime,
  delayMs,
  tickers,
  activeTab,
}: BotTradeControlsProps) {
  // Trades tab state
  const [tradeFilter, setTradeFilter] = useState("");

  // Scan tab state
  const [scanSymbols, setScanSymbols] = useState<string[]>(["BTC", "ETH"]);
  const [scanTimeframes, setScanTimeframes] = useState<string[]>(["4h", "1h", "15m"]);
  const [scanResult, setScanResult] = useState<ScanResult[]>([]);
  const [scanning, setScanning] = useState(false);

  // Signals tab state
  const [signalFilter, setSignalFilter] = useState<string>("all");

  const handleScan = async () => {
    setScanning(true);
    setScanResult([]);
    try {
      const fullSymbols = scanSymbols.map((s) => s.endsWith("USDT") ? s : `${s}USDT`);
      const results = await scanSetups(fullSymbols, scanTimeframes);
      setScanResult(results);
    } catch {
      // scan failed silently — button will unlock
    } finally {
      setScanning(false);
    }
  };

  return (
    <>
      {/* ══════════════════════════════════════════════════ */}
      {/*  TAB: Trades                                       */}
      {/* ══════════════════════════════════════════════════ */}
      {activeTab === "trades" && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold font-display">Trade History</h2>
            {trades.length > 0 && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label="Filter trades by symbol"
                  placeholder="Filter..."
                  value={tradeFilter}
                  onChange={(e) => setTradeFilter(e.target.value.toUpperCase())}
                  className="bg-[#0d1117] border border-white/[0.06] rounded-lg px-3 py-1.5 text-base sm:text-xs min-h-[44px] w-28 font-mono-nums focus:border-[#00f0ff]/30 focus:outline-none transition-colors"
                />
                {tradeFilter && (
                  <button aria-label="Clear filter" onClick={() => setTradeFilter("")} className="text-xs text-slate-400 hover:text-white transition-colors">&#10005;</button>
                )}
              </div>
            )}
          </div>
          {trades.length === 0 ? (
            <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-12 text-center">
              <p className="text-slate-400">No trades yet</p>
              <p className="text-[10px] text-slate-500 mt-1">Start the bot to begin trading</p>
            </div>
          ) : (
            <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-[9px] text-slate-400 uppercase tracking-widest border-b border-white/[0.04]">
                      <th className="px-3 py-3">Symbol</th>
                      <th className="px-3 py-3">Algorithm</th>
                      <th className="px-3 py-3 text-right">Entry</th>
                      <th className="px-3 py-3 text-right">SL / TP</th>
                      <th className="px-3 py-3 text-right">PnL</th>
                      <th className="px-3 py-3 text-right">Status</th>
                      <th className="px-3 py-3 text-right">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trades.filter((t) => !tradeFilter || t.symbol.includes(tradeFilter)).map((t) => (
                      <TradeRow key={t.trade_id} trade={t} />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════ */}
      {/*  TAB: Signals                                      */}
      {/* ══════════════════════════════════════════════════ */}
      {activeTab === "signals" && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold font-display">AI Signals</h2>
              <p className="text-[10px] text-slate-400 mt-0.5 font-mono-nums">
                {swarmSignals.length} signals
                {!isRealtime && (
                  <span className="text-[#ffaa00] ml-2">
                    ({delayMs >= 3600000 ? "1h" : `${Math.round(delayMs / 60000)}m`} delay — <a href="/pricing" className="underline hover:text-[#ffaa00]/80">upgrade</a>)
                  </span>
                )}
              </p>
            </div>
            {isRunning && (
              <span className="flex items-center gap-1.5 text-[10px] font-bold bg-[#00ff88]/10 text-[#00ff88] px-2 py-1 rounded-full border border-[#00ff88]/20">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00ff88] animate-live-dot" />
                Auto-trading
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["all", "approved", "rejected", "pending", "executed"] as const).map((f) => {
              const cnt = f === "all" ? swarmSignals.length : swarmSignals.filter((s) => s.status === f).length;
              return (
                <button key={f} onClick={() => setSignalFilter(f)}
                  className={`px-3 py-1.5 text-[10px] font-medium rounded transition-colors font-display ${signalFilter === f ? "bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20" : "bg-white/[0.02] text-slate-500 border border-white/[0.04] hover:text-slate-300"}`}>
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                  {cnt > 0 && <span className="ml-1 font-mono-nums">{cnt}</span>}
                </button>
              );
            })}
          </div>

          <SignalFeed
            signals={signalFilter === "all" ? swarmSignals : swarmSignals.filter((s) => s.status === signalFilter)}
            livePrices={tickers}
          />
        </div>
      )}

      {/* ══════════════════════════════════════════════════ */}
      {/*  TAB: Scan                                         */}
      {/* ══════════════════════════════════════════════════ */}
      {activeTab === "scan" && (
        <div className="space-y-5 animate-fade-in">
          <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-5">
            <h2 className="text-sm font-bold font-display mb-4">Scan for EW+SMC Setups</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2 font-medium">Symbols ({scanSymbols.length})</label>
                <div className="flex flex-wrap gap-1.5">
                  {AVAILABLE_SYMBOLS.map((s) => (
                    <button key={s} type="button" onClick={() => setScanSymbols(toggleItem(scanSymbols, s))}
                      className={`px-2.5 py-1.5 rounded text-[10px] font-bold font-mono-nums border transition-all ${scanSymbols.includes(s) ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]" : "bg-white/[0.02] border-white/[0.04] text-slate-400 hover:border-white/10"}`}
                    >{s}</button>
                  ))}
                </div>
                <div className="flex gap-3 mt-2">
                  <button type="button" onClick={() => setScanSymbols([...AVAILABLE_SYMBOLS])} className="text-[10px] text-[#00f0ff] hover:text-[#00d4e0] font-medium">Select All</button>
                  <button type="button" onClick={() => setScanSymbols(["BTC", "ETH"])} className="text-[10px] text-slate-400 hover:text-slate-400">Reset</button>
                </div>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2 font-medium">Timeframes</label>
                <div className="flex flex-wrap gap-1.5">
                  {AVAILABLE_TIMEFRAMES.map((tf) => (
                    <button key={tf.value} type="button" onClick={() => setScanTimeframes(toggleItem(scanTimeframes, tf.value))}
                      className={`px-3 py-1.5 rounded text-[10px] font-bold font-mono-nums border transition-all ${scanTimeframes.includes(tf.value) ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]" : "bg-white/[0.02] border-white/[0.04] text-slate-400 hover:border-white/10"}`}
                    >{tf.label}</button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={handleScan} disabled={scanning || scanSymbols.length === 0 || scanTimeframes.length === 0}
                  className="px-5 py-2 bg-[#00f0ff] hover:bg-[#00d4e0] disabled:bg-slate-800 disabled:text-slate-400 text-black font-bold rounded-lg transition-colors text-sm font-display">
                  {scanning ? `Scanning ${scanSymbols.length}x${scanTimeframes.length}...` : `Scan (${scanSymbols.length * scanTimeframes.length} pairs)`}
                </button>
                {scanResult.length > 0 && (
                  <span className="text-[10px] text-slate-500 font-mono-nums">{scanResult.reduce((sum, r) => sum + r.setup_count, 0)} setups found</span>
                )}
              </div>
            </div>
          </div>

          {scanResult.length > 0 && (
            <div className="space-y-4">
              <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-4 flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-slate-400 uppercase tracking-widest">Total Setups</p>
                  <p className="text-2xl font-bold text-[#00f0ff] font-mono-nums">{scanResult.reduce((sum, r) => sum + r.setup_count, 0)}</p>
                </div>
                <div className="text-right text-[10px] text-slate-400 font-mono-nums">
                  <p>Scanned: {scanResult.length}</p>
                  <p>With setups: {scanResult.filter((r) => r.setup_count > 0).length}</p>
                </div>
              </div>
              {scanResult.filter((r) => r.setups.length > 0).map((result, ri) => (
                <div key={ri}>
                  <h3 className="text-sm font-bold text-slate-400 mb-2 font-display">
                    {result.symbol} <span className="text-slate-400">· {result.timeframe}</span>
                    <span className="text-[10px] text-slate-400 ml-2 font-mono-nums">({result.setup_count})</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {result.setups.map((s, i) => <SetupCard key={`${ri}-${i}`} setup={s} />)}
                  </div>
                </div>
              ))}
              {scanResult.filter((r) => r.setups.length > 0).length === 0 && (
                <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-12 text-center">
                  <p className="text-slate-400">No setups found</p>
                  <p className="text-[10px] text-slate-500 mt-1">Try different timeframes or wait for market conditions to change</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
