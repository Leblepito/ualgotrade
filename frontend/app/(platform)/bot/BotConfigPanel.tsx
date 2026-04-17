"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useI18n } from "@/lib/i18n/context";
import type { BotStatus, BotConfig, BinanceBalance, WalletData } from "./bot-types";
import { AVAILABLE_SYMBOLS, AVAILABLE_TIMEFRAMES, toggleItem, startBot, stopBot, updateConfig } from "./bot-types";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";

interface BotConfigPanelProps {
  status: BotStatus | null;
  isRunning: boolean;
  balance: BinanceBalance | null;
  wallet: WalletData | null;
  onRefresh: () => Promise<void>;
}

export default function BotConfigPanel({ status, isRunning, balance, wallet, onRefresh }: BotConfigPanelProps) {
  const { t } = useI18n();
  /* ── Start Config state ─────────────────────── */
  const [mode, setMode] = useState("live");
  const [portfolio, setPortfolio] = useState("0");
  const [symbols, setSymbols] = useState<string[]>([
    "BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "ADA", "AVAX", "DOT", "MATIC",
    "LINK", "UNI", "ATOM", "LTC", "FIL", "APT", "ARB", "OP", "SUI", "NEAR",
  ]);
  const [timeframes, setTimeframes] = useState<string[]>(["4h", "1h", "15m"]);
  const [leverage, setLeverage] = useState("5");
  const [marketType, setMarketType] = useState("futures");
  const [autoQuoteSelect, setAutoQuoteSelect] = useState(true);
  const [hedgeMode, setHedgeMode] = useState(false);
  const [cooperativeMode, setCooperativeMode] = useState(false);
  const [hedgeMaxPositions, setHedgeMaxPositions] = useState("5");
  const [hedgeScanInterval, setHedgeScanInterval] = useState("300");
  const [hedgeSlPct, setHedgeSlPct] = useState("3");
  const [hedgeTpPct, setHedgeTpPct] = useState("2");

  const [starting, setStarting] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [killSwitchDialogOpen, setKillSwitchDialogOpen] = useState(false);

  /* ── Running Config (Live Settings) state ───── */
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSaved, setConfigSaved] = useState(false);
  const [liveConfig, setLiveConfig] = useState<BotConfig | null>(null);
  const [cfgSymbols, setCfgSymbols] = useState<string[]>([]);
  const [cfgTimeframes, setCfgTimeframes] = useState<string[]>([]);
  const [cfgScanInterval, setCfgScanInterval] = useState("300");
  const [cfgMinConfidence, setCfgMinConfidence] = useState("0.60");
  const [cfgMinRR, setCfgMinRR] = useState("1.8");
  const [cfgRiskPct, setCfgRiskPct] = useState("2.0");
  const [cfgMaxPosPct, setCfgMaxPosPct] = useState("10");
  const [cfgReservedPct, setCfgReservedPct] = useState("50");
  const [cfgMaxDaily, setCfgMaxDaily] = useState("8");
  const [cfgMaxPositions, setCfgMaxPositions] = useState("3");
  const [cfgMaxDrawdown, setCfgMaxDrawdown] = useState("5.0");
  const [cfgCooldown, setCfgCooldown] = useState("3600");
  const [cfgMonthlyTarget, setCfgMonthlyTarget] = useState("5.0");
  const [cfgLeverage, setCfgLeverage] = useState("1");
  const [cfgMarketType, setCfgMarketType] = useState("futures");
  const [cfgAutoQuoteSelect, setCfgAutoQuoteSelect] = useState(true);
  const [cfgEnabledSetups, setCfgEnabledSetups] = useState<string[]>([
    "wave3_ob_entry", "wave5_reversal", "corrective_fvg", "breaker_wave",
  ]);
  const [cfgEnabledIndicators, setCfgEnabledIndicators] = useState<string[]>([
    "elliott_wave", "smc", "rsi", "bollinger", "support_resistance",
  ]);
  const [cfgConfluenceMode, setCfgConfluenceMode] = useState<"AND" | "OR" | "THRESHOLD">("THRESHOLD");
  const [cfgMinConfluence, setCfgMinConfluence] = useState("2");

  /* ── Sync config from backend ───────────────── */
  const syncConfigToForm = useCallback((cfg: BotConfig) => {
    setCfgSymbols(cfg.symbols);
    setCfgTimeframes(cfg.timeframes);
    setCfgScanInterval(String(cfg.scan_interval_seconds));
    setCfgMinConfidence(String(cfg.min_confidence));
    setCfgMinRR(String(cfg.min_risk_reward));
    setCfgRiskPct(String(cfg.max_risk_per_trade_pct));
    setCfgMaxPosPct(String(cfg.max_position_pct ?? 10));
    setCfgReservedPct(String(cfg.reserved_balance_pct ?? 50));
    setCfgMaxDaily(String(cfg.max_daily_trades));
    setCfgMaxPositions(String(cfg.max_open_positions));
    setCfgMaxDrawdown(String(cfg.max_drawdown_pct));
    setCfgCooldown(String(cfg.cooldown_after_loss_seconds));
    setCfgMonthlyTarget(String(cfg.monthly_target_pct));
    setCfgLeverage(String(cfg.leverage ?? 1));
    setCfgMarketType(cfg.market_type ?? "futures");
    setCfgAutoQuoteSelect(cfg.auto_quote_select ?? true);
    setCfgEnabledSetups(cfg.enabled_setups);
    setCfgEnabledIndicators(cfg.enabled_indicators);
    setCfgConfluenceMode(cfg.confluence_mode ?? "THRESHOLD");
    setCfgMinConfluence(String(cfg.min_confluence ?? 2));
    setHedgeMode(cfg.hedge_mode ?? false);
  }, []);

  /* When status.is_running && status.config changes and no liveConfig is set yet, sync */
  const liveConfigRef = useRef(liveConfig);
  // eslint-disable-next-line react-hooks/refs
  liveConfigRef.current = liveConfig;
  useEffect(() => {
    if (isRunning && status?.config && !liveConfigRef.current) {
      setLiveConfig(status.config as unknown as BotConfig);
      syncConfigToForm(status.config as unknown as BotConfig);
    }
  }, [isRunning, status?.config, syncConfigToForm]);

  /* Auto-fill portfolio from wallet */
  useEffect(() => {
    if (wallet?.total_wallet_balance && (portfolio === "0" || portfolio === "")) {
      setPortfolio(String(Math.floor(wallet.total_wallet_balance)));
    }
    if (wallet && wallet.positions && wallet.positions.length > 0 && leverage === "1") {
      const pos = wallet.positions[0];
      if (pos.leverage > 1) setLeverage(String(pos.leverage));
    }
  }, [wallet, portfolio, leverage]);

  /* ── Handlers ───────────────────────────────── */
  const handleStart = async () => {
    setStarting(true);
    setStartError(null);
    const walletBalance = wallet?.total_wallet_balance || parseFloat(portfolio) || 5000;
    const startSymbols = cfgSymbols.length > 0 ? cfgSymbols : symbols;
    const startTimeframes = cfgTimeframes.length > 0 ? cfgTimeframes : timeframes;
    const result = await startBot({
      portfolio_usdt: walletBalance,
      mode,
      symbols: startSymbols,
      timeframes: startTimeframes,
      leverage: parseInt(cfgLeverage) || 1,
      market_type: cfgMarketType || marketType,
      auto_quote_select: cfgAutoQuoteSelect,
      hedge_mode: hedgeMode && (cfgMarketType || marketType) === "futures",
      min_confidence: parseFloat(cfgMinConfidence) || 0.50,
      min_risk_reward: parseFloat(cfgMinRR) || 1.0,
      max_open_positions: parseInt(cfgMaxPositions) || 20,
      max_daily_trades: parseInt(cfgMaxDaily) || 10,
      scan_interval_seconds: parseInt(cfgScanInterval) || 60,
      confluence_mode: cfgConfluenceMode || "OR",
      min_confluence: parseInt(cfgMinConfluence) || 1,
      max_drawdown_pct: parseFloat(cfgMaxDrawdown) || 15.0,
      cooldown_after_loss_seconds: parseInt(cfgCooldown) || 3600,
      monthly_target_pct: parseFloat(cfgMonthlyTarget) || 5.0,
      max_risk_per_trade_pct: parseFloat(cfgRiskPct) || 2.0,
      cooperative_mode: cooperativeMode && (cfgMarketType || marketType) === "futures",
      ...(cooperativeMode && (cfgMarketType || marketType) === "futures" && {
        hedge_max_positions: parseInt(hedgeMaxPositions) || 5,
        hedge_scan_interval: parseInt(hedgeScanInterval) || 300,
        hedge_sl_pct: parseFloat(hedgeSlPct) || 3.0,
        hedge_tp_pct: parseFloat(hedgeTpPct) || 2.0,
      }),
    });
    if (result.ok) {
      await onRefresh();
    } else {
      setStartError(result.error || "Failed to start bot");
    }
    setStarting(false);
  };

  const handleStop = async () => {
    setStopping(true);
    setStartError(null);
    const result = await stopBot();
    if (result.ok) {
      await onRefresh();
    } else {
      setStartError(result.error || "Failed to stop bot");
    }
    setStopping(false);
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    setConfigSaved(false);
    const updates: Partial<BotConfig> = {
      symbols: cfgSymbols, timeframes: cfgTimeframes,
      scan_interval_seconds: parseInt(cfgScanInterval) || 300,
      min_confidence: parseFloat(cfgMinConfidence) || 0.6,
      min_risk_reward: parseFloat(cfgMinRR) || 1.8,
      max_risk_per_trade_pct: parseFloat(cfgRiskPct) || 2.0,
      max_position_pct: parseFloat(cfgMaxPosPct) || 10,
      reserved_balance_pct: parseFloat(cfgReservedPct) || 50,
      max_daily_trades: parseInt(cfgMaxDaily) || 8,
      max_open_positions: parseInt(cfgMaxPositions) || 3,
      max_drawdown_pct: parseFloat(cfgMaxDrawdown) || 5.0,
      cooldown_after_loss_seconds: parseInt(cfgCooldown) || 3600,
      monthly_target_pct: parseFloat(cfgMonthlyTarget) || 5.0,
      leverage: parseInt(cfgLeverage) || 1,
      market_type: cfgMarketType,
      auto_quote_select: cfgAutoQuoteSelect,
      enabled_setups: cfgEnabledSetups,
      enabled_indicators: cfgEnabledIndicators,
      confluence_mode: cfgConfluenceMode,
      min_confluence: parseInt(cfgMinConfluence) || 2,
      hedge_mode: hedgeMode,
    };
    const result = await updateConfig(updates);
    if (result) {
      setLiveConfig(result);
      setConfigSaved(true);
      setTimeout(() => setConfigSaved(false), 3000);
    }
    setSavingConfig(false);
  };

  const toggleSetup = (setup: string) => {
    setCfgEnabledSetups((prev: string[]) => prev.includes(setup) ? prev.filter((s: string) => s !== setup) : [...prev, setup]);
  };
  const toggleIndicator = (ind: string) => {
    setCfgEnabledIndicators((prev: string[]) => prev.includes(ind) ? prev.filter((i: string) => i !== ind) : [...prev, ind]);
  };

  /* ── Render ─────────────────────────────────── */
  return (
    <div className="space-y-5 animate-fade-in">
      <div className="bg-[#0d1117] rounded-xl border border-white/[0.06] p-5">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-sm font-bold font-display">Bot Control</h2>
          {isRunning && (
            <span className="flex items-center gap-1.5 text-[10px] font-bold bg-[#00ff88]/10 text-[#00ff88] px-2 py-1 rounded-full">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00ff88] animate-live-dot" />
              RUNNING
            </span>
          )}
        </div>

        {!isRunning ? (
          /* ── Start Config ─────────────────────── */
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-1">Mode</label>
                <select aria-label="Trading mode" value={mode} onChange={(e) => setMode(e.target.value)} className="w-full bg-[#080c14] border border-white/[0.06] rounded-lg px-3 py-2 text-sm focus:border-[#00f0ff]/30 focus:outline-none">
                  <option value="paper">Paper Trading</option>
                  <option value="live">Live Trading</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-1">
                  Portfolio
                  {wallet && <span className="text-[#00ff88] ml-1 normal-case">Binance {wallet.testnet ? "Demo" : "Live"}</span>}
                </label>
                <div className="relative">
                  <input type="number" value={portfolio} readOnly aria-label="Portfolio USDT" className="w-full bg-[#080c14] border border-[#00ff88]/20 rounded-lg px-3 py-2 text-base sm:text-sm min-h-[44px] text-[#00ff88] cursor-not-allowed font-mono-nums" />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] text-slate-400 font-mono-nums">auto</span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">Symbols ({symbols.length})</label>
              <div className="flex flex-wrap gap-1.5">
                {AVAILABLE_SYMBOLS.map((s) => (
                  <button key={s} type="button" onClick={() => setSymbols(toggleItem(symbols, s))}
                    className={`px-2.5 py-1.5 rounded text-[10px] font-bold font-mono-nums border transition-all ${symbols.includes(s) ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]" : "bg-white/[0.02] border-white/[0.04] text-slate-400 hover:border-white/10"}`}
                  >{s}</button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">Timeframes</label>
              <div className="flex flex-wrap gap-1.5">
                {AVAILABLE_TIMEFRAMES.map((tf) => (
                  <button key={tf.value} type="button" onClick={() => setTimeframes(toggleItem(timeframes, tf.value))}
                    className={`px-3 py-1.5 rounded text-[10px] font-bold font-mono-nums border transition-all ${timeframes.includes(tf.value) ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]" : "bg-white/[0.02] border-white/[0.04] text-slate-400 hover:border-white/10"}`}
                  >{tf.label}</button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-1">Market Type</label>
                <select aria-label="Market type" value={marketType} onChange={(e) => setMarketType(e.target.value)} className="w-full bg-[#080c14] border border-white/[0.06] rounded-lg px-3 py-2 text-sm focus:border-[#00f0ff]/30 focus:outline-none">
                  <option value="futures">USD-M Futures</option>
                  <option value="spot">Spot</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-1">
                  Leverage <span className="text-[#ffaa00] font-mono-nums">{leverage}x</span>
                </label>
                <input type="range" min="1" aria-label="Leverage" max={marketType === "futures" ? "125" : "1"} step="1" value={leverage} onChange={(e) => setLeverage(e.target.value)} disabled={marketType === "spot"} className="w-full accent-[#00f0ff]" />
                <div className="flex justify-between text-[9px] text-slate-500 mt-1 font-mono-nums">
                  <span>1x</span>
                  {marketType === "futures" && <><span>5x</span><span>10x</span><span>20x</span><span>50x</span><span>125x</span></>}
                </div>
              </div>
            </div>

            {/* Toggle */}
            <div className="flex items-center justify-between rounded-lg bg-white/[0.02] border border-white/[0.04] px-4 py-3">
              <div>
                <p className="text-sm font-medium font-display">Auto Quote Selection</p>
                <p className="text-[10px] text-slate-400 mt-0.5">Pick USDT or USDC pair by 24h volume</p>
              </div>
              <button type="button" title="Toggle" aria-label="Toggle auto quote selection" onClick={() => setAutoQuoteSelect(!autoQuoteSelect)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${autoQuoteSelect ? "bg-[#00f0ff]" : "bg-slate-700"}`}>
                <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${autoQuoteSelect ? "translate-x-6" : "translate-x-1"}`} />
              </button>
            </div>

            {/* Hedge Mode Toggle — only for futures */}
            {marketType === "futures" && (
              <div className="flex items-center justify-between rounded-lg bg-white/[0.02] border border-white/[0.04] px-4 py-3">
                <div>
                  <p className="text-sm font-medium font-display">Hedge Mode</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Enable defensive hedging — auto counter-positions on high funding rate or drawdown</p>
                </div>
                <button type="button" title="Toggle Hedge Mode" aria-label="Toggle hedge mode" onClick={() => setHedgeMode(!hedgeMode)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${hedgeMode ? "bg-[#00f0ff]" : "bg-slate-700"}`}>
                  <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${hedgeMode ? "translate-x-6" : "translate-x-1"}`} />
                </button>
              </div>
            )}

            {/* Cooperative Mode — EW-SMC + Hedge Bot unified */}
            {marketType === "futures" && (
              <div className="space-y-3 border border-cyan-500/20 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium font-display">Cooperative Mode</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Auto-start Hedge Bot alongside EW-SMC</p>
                  </div>
                  <button
                    type="button"
                    title="Toggle Cooperative Mode"
                    aria-label="Toggle cooperative mode" onClick={() => setCooperativeMode(!cooperativeMode)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${cooperativeMode ? "bg-cyan-500" : "bg-slate-700"}`}
                  >
                    <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${cooperativeMode ? "translate-x-6" : "translate-x-1"}`} />
                  </button>
                </div>

                {/* Progressive disclosure — hedge settings */}
                {cooperativeMode && (
                  <div className="space-y-3 pt-2 border-t border-zinc-700/50">
                    <p className="text-[10px] text-cyan-400">Hedge Bot will auto-start with your bot. Market regime filter gates hedge activity.</p>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-500">Max Hedge Positions</span>
                      <input
                        type="number"
                        aria-label="Maximum hedge positions"
                        value={hedgeMaxPositions}
                        onChange={(e) => setHedgeMaxPositions(e.target.value)}
                        min={1} max={20}
                        className="w-16 bg-[#080c14] border border-white/[0.06] text-white text-base sm:text-xs min-h-[44px] rounded px-2 py-1 font-mono-nums focus:border-cyan-500/30 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-500">Scan Interval (sec)</span>
                      <input
                        type="number"
                        aria-label="Hedge scan interval in seconds"
                        value={hedgeScanInterval}
                        onChange={(e) => setHedgeScanInterval(e.target.value)}
                        min={60} max={3600}
                        className="w-16 bg-[#080c14] border border-white/[0.06] text-white text-base sm:text-xs min-h-[44px] rounded px-2 py-1 font-mono-nums focus:border-cyan-500/30 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-slate-500">SL %</span>
                        <input
                          type="number"
                          aria-label="Hedge stop loss percentage"
                          value={hedgeSlPct}
                          onChange={(e) => setHedgeSlPct(e.target.value)}
                          step={0.5} min={0.5} max={10}
                          className="w-16 bg-[#080c14] border border-white/[0.06] text-white text-base sm:text-xs min-h-[44px] rounded px-2 py-1 font-mono-nums focus:border-cyan-500/30 focus:outline-none"
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-slate-500">TP %</span>
                        <input
                          type="number"
                          aria-label="Hedge take profit percentage"
                          value={hedgeTpPct}
                          onChange={(e) => setHedgeTpPct(e.target.value)}
                          step={0.5} min={0.5} max={10}
                          className="w-16 bg-[#080c14] border border-white/[0.06] text-white text-base sm:text-xs min-h-[44px] rounded px-2 py-1 font-mono-nums focus:border-cyan-500/30 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Setup Types */}
            <div>
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">Setup Types</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "wave3_ob_entry", label: "Wave 3 OB" },
                  { id: "wave5_reversal", label: "Wave 5 Rev" },
                  { id: "corrective_fvg", label: "Corrective FVG" },
                  { id: "breaker_wave", label: "Breaker Wave" },
                ].map((s) => (
                  <button key={s.id} onClick={() => toggleSetup(s.id)} className={`text-[10px] px-3 py-1.5 rounded border font-bold transition-colors ${cfgEnabledSetups.includes(s.id) ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff]" : "bg-white/[0.02] border-white/[0.04] text-slate-400"}`}>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Indicators */}
            <div>
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest mb-2">Indicators</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "elliott_wave", label: "Elliott Wave" },
                  { id: "smc", label: "SMC" },
                  { id: "rsi", label: "RSI" },
                  { id: "bollinger", label: "Bollinger" },
                  { id: "support_resistance", label: "S/R" },
                ].map((ind) => (
                  <button key={ind.id} onClick={() => toggleIndicator(ind.id)} className={`text-[10px] px-3 py-1.5 rounded border font-bold transition-colors ${cfgEnabledIndicators.includes(ind.id) ? "bg-[#00ff88]/10 border-[#00ff88]/30 text-[#00ff88]" : "bg-white/[0.02] border-white/[0.04] text-slate-400"}`}>
                    {ind.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Confluence */}
            <div className="rounded-lg border border-purple-500/10 bg-purple-500/5 p-4 space-y-3">
              <label className="block text-[10px] font-bold text-purple-400 uppercase tracking-widest">Confluence Mode</label>
              <div className="grid grid-cols-3 gap-2">
                {(["AND", "OR", "THRESHOLD"] as const).map((m) => (
                  <button key={m} type="button" onClick={() => setCfgConfluenceMode(m)}
                    className={`px-2.5 py-2 rounded text-[10px] font-bold transition-all ${cfgConfluenceMode === m ? "bg-purple-500/20 border-purple-500/40 text-purple-400 border" : "bg-white/[0.02] border border-white/[0.04] text-slate-500 hover:bg-white/[0.04]"}`}>
                    {m}
                  </button>
                ))}
              </div>
              {cfgConfluenceMode === "THRESHOLD" && (
                <div className="flex items-center gap-2">
                  <input type="range" min="1" aria-label="Minimum confluence" max={cfgEnabledIndicators.length || 5} step="1" value={cfgMinConfluence} onChange={(e) => setCfgMinConfluence(e.target.value)} className="flex-1 accent-purple-500" />
                  <span className="text-sm font-bold text-purple-400 font-mono-nums w-8 text-center">{cfgMinConfluence}</span>
                  <span className="text-[10px] text-slate-400 font-mono-nums">/ {cfgEnabledIndicators.length}</span>
                </div>
              )}
            </div>

            {/* Mode warning */}
            {mode === "live" && (
              <div className={`border rounded-lg p-3 ${balance?.testnet ? "bg-[#ffaa00]/5 border-[#ffaa00]/20" : "bg-[#ff3366]/5 border-[#ff3366]/20"}`}>
                <p className={`text-[10px] font-medium ${balance?.testnet ? "text-[#ffaa00]" : "text-[#ff3366]"}`}>
                  {balance?.testnet ? "DEMO: Demo account, no real money." : "LIVE MODE: Real orders via Binance API."}
                </p>
              </div>
            )}

            <button onClick={handleStart} disabled={starting}
              className="w-full sm:w-auto px-6 py-2.5 bg-[#00ff88] hover:bg-[#00e07a] disabled:bg-slate-800 disabled:text-slate-400 text-black font-bold rounded-lg transition-colors font-display">
              {starting ? "Starting..." : "Start Bot"}
            </button>
            {startError && (
              <div className="w-full rounded-lg border border-[#ff3366]/30 bg-[#ff3366]/[0.06] px-4 py-2.5 text-xs text-[#ff3366]">
                {startError}
              </div>
            )}
          </div>
        ) : (
          /* ── Running Config ─────────────────────── */
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 text-[10px]">
              <span className="bg-white/[0.04] px-3 py-1.5 rounded font-mono-nums">Mode: <span className="font-bold text-[#00f0ff]">{status?.mode?.toUpperCase()}</span></span>
              <span className="bg-white/[0.04] px-3 py-1.5 rounded font-mono-nums">Symbols: <span className="text-slate-400">{status?.symbols?.length ?? 0}</span></span>
              <span className="bg-white/[0.04] px-3 py-1.5 rounded font-mono-nums">TF: <span className="text-slate-400">{status?.timeframes?.join(", ")}</span></span>
              {(status?.config?.leverage ?? 1) > 1 && (
                <span className="bg-[#ffaa00]/10 border border-[#ffaa00]/20 px-3 py-1.5 rounded text-[#ffaa00] font-bold font-mono-nums">{status?.config?.leverage}x</span>
              )}
              {status?.config?.hedge_mode && (
                <span className="bg-[#00f0ff]/10 border border-[#00f0ff]/20 px-3 py-1.5 rounded text-[#00f0ff] font-bold">HEDGE</span>
              )}
            </div>

            {/* Live Settings */}
            <div className="bg-[#080c14] rounded-lg border border-[#00f0ff]/10 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-bold text-[#00f0ff] uppercase tracking-widest font-display">Live Settings (Hot Reload)</h3>
                {configSaved && <span className="text-[10px] text-[#00ff88] font-bold">Saved!</span>}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Min Confidence", value: cfgMinConfidence, set: setCfgMinConfidence, step: "0.05", min: "0", max: "1" },
                  { label: "Min R:R", value: cfgMinRR, set: setCfgMinRR, step: "0.1", min: "0.5" },
                  { label: "Risk %/Trade", value: cfgRiskPct, set: setCfgRiskPct, step: "0.5", min: "0.1", max: "10" },
                  { label: "Position %", value: cfgMaxPosPct, set: setCfgMaxPosPct, step: "1", min: "1", max: "50" },
                  { label: "Reserved %", value: cfgReservedPct, set: setCfgReservedPct, step: "5", min: "0", max: "80" },
                  { label: "Scan Interval (s)", value: cfgScanInterval, set: setCfgScanInterval, step: "60", min: "60" },
                  { label: "Max Daily", value: cfgMaxDaily, set: setCfgMaxDaily, min: "1", max: "50" },
                  { label: "Max Positions", value: cfgMaxPositions, set: setCfgMaxPositions, min: "1", max: "200" },
                  { label: "Max Drawdown %", value: cfgMaxDrawdown, set: setCfgMaxDrawdown, step: "0.5", min: "1", max: "100" },
                  { label: "Monthly Target %", value: cfgMonthlyTarget, set: setCfgMonthlyTarget, step: "0.5", min: "0", max: "100" },
                ].map((field) => (
                  <div key={field.label}>
                    <label className="block text-[9px] text-slate-400 uppercase tracking-wider mb-1">{field.label}</label>
                    <input type="number" aria-label={field.label} step={field.step} min={field.min} max={field.max} value={field.value} onChange={(e) => field.set(e.target.value)}
                      className="w-full bg-[#0d1117] border border-white/[0.06] rounded px-2.5 py-1.5 text-base sm:text-xs min-h-[44px] font-mono-nums focus:border-[#00f0ff]/30 focus:outline-none" />
                  </div>
                ))}
              </div>

              <button onClick={handleSaveConfig} disabled={savingConfig}
                className="px-5 py-2 bg-[#00f0ff] hover:bg-[#00d4e0] disabled:bg-slate-800 disabled:text-slate-400 text-black font-bold rounded-lg transition-colors text-xs font-display">
                {savingConfig ? "Saving..." : "Apply Settings"}
              </button>
            </div>

            <AlertDialog open={killSwitchDialogOpen} onOpenChange={setKillSwitchDialogOpen}>
              <AlertDialogTrigger
                render={
                  <button
                    disabled={stopping}
                    className="w-full sm:w-auto px-6 py-2.5 bg-[#ff3366] hover:bg-[#e02d5a] disabled:bg-slate-800 disabled:text-slate-400 text-white font-bold rounded-lg transition-colors font-display"
                  >
                    {stopping ? "Stopping..." : "Kill Switch"}
                  </button>
                }
              />
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("bot_kill_switch_title")}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t("bot_kill_switch_desc")}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={() => { setKillSwitchDialogOpen(false); handleStop(); }}
                  >
                    {t("bot_kill_switch_confirm")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </div>
    </div>
  );
}
