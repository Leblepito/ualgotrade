"use client";

import { useEffect, useState } from "react";
import type { BacktestFormState, IndicatorInfo, SymbolInfo, TimeframeInfo } from "@/types/backtest";
import { fetcher } from "@/lib/fetcher";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useUser } from "@/hooks/useUser";

const PRESETS = [
  {
    name: "EW+SMC Conservative",
    strategy: "elliott-smc",
    params: { length1: "4", length2: "8", length3: "16", obLookback: "50", fvgLookback: "50", minConfidence: "0.65", minRiskReward: "2.0" },
    requiresPro: true,
  },
  {
    name: "Pure SMC Aggressive",
    strategy: "market-structure",
    params: { zigZagLength: "10", fibFactor: "0.5", minConfidence: "0.45", minRiskReward: "1.5" },
    requiresPro: true,
  },
  {
    name: "S/R Basic",
    strategy: "support-resistance",
    params: { atrLength: "14", multiplicativeFactor: "2.0", extendLast: "true" },
    requiresPro: false,
  },
  {
    name: "Efloud Conservative",
    strategy: "smc-efloud-v21",
    params: { swing_lookback: "5", min_rr: "2.0", min_confluence: "70", position_size_pct: "5" },
    requiresPro: true,
  },
  {
    name: "Efloud Aggressive",
    strategy: "smc-efloud-v21",
    params: { swing_lookback: "3", min_rr: "1.5", min_confluence: "50", position_size_pct: "15" },
    requiresPro: true,
  },
  {
    name: "BTC Scalp 5M",
    strategy: "smc-efloud-v21",
    params: { swing_lookback: "3", min_rr: "1.5", min_confluence: "50", htf: "1h", mtf: "15m", entry_tf: "5m" },
    requiresPro: true,
  },
  {
    name: "BTC Swing 4H",
    strategy: "smc-efloud-v21",
    params: { swing_lookback: "7", min_rr: "2.5", min_confluence: "60", htf: "1D", mtf: "4h", entry_tf: "1h" },
    requiresPro: true,
  },
];

interface BacktestSettingsProps {
  formState: BacktestFormState;
  setFormState: React.Dispatch<React.SetStateAction<BacktestFormState>>;
  onRunBacktest: () => void;
  isLoading: boolean;
  strategies: IndicatorInfo[];
  setStrategies: React.Dispatch<React.SetStateAction<IndicatorInfo[]>>;
  canRunBacktest?: boolean;
  backtestLimitText?: string | null;
}

export function BacktestSettings({
  formState,
  setFormState,
  onRunBacktest,
  isLoading,
  strategies,
  setStrategies,
  canRunBacktest = true,
  backtestLimitText = null,
}: BacktestSettingsProps) {
  const [symbols, setSymbols] = useState<SymbolInfo[]>([]);
  const [timeframes, setTimeframes] = useState<TimeframeInfo[]>([]);
  const { isPro: isPaid } = useUser();

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetcher<IndicatorInfo[]>("/api/Backtest/strategies"),
      fetcher<SymbolInfo[]>("/api/Backtest/symbols"),
      fetcher<TimeframeInfo[]>("/api/Backtest/timeframes"),
    ])
      .then(([strategiesData, symbolsData, timeframesData]) => {
        if (cancelled) return;
        setStrategies(strategiesData);
        setSymbols(symbolsData);
        setTimeframes(timeframesData);
      })
      .catch((err) => {
        console.error("[BacktestSettings] Failed to load strategies/symbols/timeframes:", err);
      });

    return () => {
      cancelled = true;
    };
  }, [setStrategies]);

  const currentIndicator = strategies.find((s) => s.id === formState.indicatorType);
  const availableStrategies = currentIndicator?.strategies || [];
  const isMulti = formState.backtestMode === "multi";

  const handleIndicatorChange = (indicatorType: string) => {
    const indicator = strategies.find((s) => s.id === indicatorType);
    const defaultSignal = indicator?.strategies[0]?.id || "bounce";
    const defaultParams = indicator?.defaultParameters || {};

    setFormState((prev) => ({
      ...prev,
      indicatorType,
      signalType: defaultSignal,
      parameters: Object.fromEntries(
        Object.entries(defaultParams).map(([k, v]) => [k, String(v)])
      ),
    }));
  };

  const updateField = (field: keyof BacktestFormState, value: string) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
  };

  const updateParameter = (key: string, value: string) => {
    setFormState((prev) => ({
      ...prev,
      parameters: { ...prev.parameters, [key]: value },
    }));
  };

  // Multi-indicator helpers
  const toggleMultiStrategy = (indicatorType: string, signalType: string) => {
    setFormState((prev) => {
      const exists = prev.multiStrategies.some(
        (s) => s.indicatorType === indicatorType && s.signalType === signalType
      );
      const next = exists
        ? prev.multiStrategies.filter(
            (s) => !(s.indicatorType === indicatorType && s.signalType === signalType)
          )
        : [...prev.multiStrategies, { indicatorType, signalType }];
      return { ...prev, multiStrategies: next };
    });
  };

  const isStrategySelected = (indicatorType: string, signalType: string) =>
    formState.multiStrategies.some(
      (s) => s.indicatorType === indicatorType && s.signalType === signalType
    );

  return (
    <div className="rounded-lg border border-white/[0.06] bg-[#0d1117] overflow-hidden">
      <div className="px-4 py-3 border-b border-white/[0.06] bg-white/[0.02]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-white font-display">Backtest Settings</h2>
          {backtestLimitText && (
            <span className="text-[11px] font-medium text-slate-400 font-mono-nums">{backtestLimitText}</span>
          )}
        </div>
      </div>

      <div className="p-4 space-y-5">
        {/* Presets */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-2 font-display">Quick Presets</label>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => {
              const locked = p.requiresPro && !isPaid;
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    if (locked) return;
                    setFormState((prev) => ({
                      ...prev,
                      indicatorType: p.strategy,
                      parameters: { ...prev.parameters, ...(p.params as unknown as Record<string, string>) },
                    }));
                  }}
                  title={locked ? "Pro/Premium required" : `Apply ${p.name} preset`}
                  className={`px-3 py-1.5 rounded text-xs border transition-all font-display ${
                    locked
                      ? "border-white/5 text-slate-400 cursor-not-allowed"
                      : "border-white/10 text-white hover:bg-white/5 cursor-pointer"
                  }`}
                >
                  {locked ? "🔒 " : ""}{p.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-white/[0.06]" />

        {/* Symbol + Timeframe */}
        <div className="grid grid-cols-2 gap-3">
          <Select
            label="Symbol"
            size="sm"
            value={formState.symbol}
            onChange={(e) => updateField("symbol", e.target.value)}
            options={symbols.map((s) => ({ value: s.id, label: s.id }))}
          />
          <Select
            label="Timeframe"
            size="sm"
            value={formState.timeframe}
            onChange={(e) => updateField("timeframe", e.target.value)}
            options={timeframes.map((t) => ({ value: t.id, label: t.name }))}
          />
        </div>

        {/* Dates */}
        <div className="grid grid-cols-2 gap-3">
          <Input
            type="date"
            label="Start Date"
            size="sm"
            value={formState.startDate}
            onChange={(e) => updateField("startDate", e.target.value)}
          />
          <Input
            type="date"
            label="End Date"
            size="sm"
            value={formState.endDate}
            onChange={(e) => updateField("endDate", e.target.value)}
          />
        </div>

        <div className="border-t border-white/[0.06]" />

        {/* Backtest Mode Toggle */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-2 font-display">Backtest Mode</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setFormState((prev) => ({ ...prev, backtestMode: "single" }))}
              className={`px-3 py-2 rounded-lg text-xs font-bold transition-all font-display ${
                !isMulti
                  ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff] border"
                  : "bg-white/[0.02] border border-white/[0.06] text-slate-400 hover:border-[#00f0ff]/20"
              }`}
            >
              Single Indicator
            </button>
            <button
              type="button"
              onClick={() => setFormState((prev) => ({ ...prev, backtestMode: "multi" }))}
              className={`px-3 py-2 rounded-lg text-xs font-bold transition-all font-display ${
                isMulti
                  ? "bg-purple-500/10 border-purple-500/30 text-purple-400 border"
                  : "bg-white/[0.02] border border-white/[0.06] text-slate-400 hover:border-purple-500/20"
              }`}
            >
              Multi-Indicator Setup
            </button>
          </div>
        </div>

        {/* Single Mode: existing UI */}
        {!isMulti && (
          <>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-2 font-display">Indicator</label>
              <div className="grid grid-cols-1 gap-2">
                {strategies.map((indicator) => (
                  <button
                    key={indicator.id}
                    type="button"
                    onClick={() => handleIndicatorChange(indicator.id)}
                    className={`px-3 py-2.5 rounded-lg text-left text-sm font-medium transition-all ${
                      formState.indicatorType === indicator.id
                        ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 text-[#00f0ff] border"
                        : "bg-white/[0.02] border border-white/[0.06] text-slate-400 hover:border-[#00f0ff]/20"
                    }`}
                  >
                    {indicator.name}
                  </button>
                ))}
              </div>
            </div>

            {availableStrategies.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-2 font-display">Strategy</label>
                <div className="space-y-2">
                  {availableStrategies.map((strategy) => (
                    <button
                      key={strategy.id}
                      type="button"
                      onClick={() => updateField("signalType", strategy.id)}
                      className={`w-full px-3 py-2.5 rounded-lg text-left transition-all ${
                        formState.signalType === strategy.id
                          ? "bg-[#00f0ff]/10 border-[#00f0ff]/30 border"
                          : "bg-white/[0.02] border border-white/[0.06] hover:border-[#00f0ff]/20"
                      }`}
                    >
                      <div className={`text-sm font-medium ${formState.signalType === strategy.id ? "text-[#00f0ff]" : "text-slate-400"}`}>
                        {strategy.name}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">{strategy.description}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Multi Mode: indicator + strategy checkboxes */}
        {isMulti && (
          <>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-2 font-display">
                Select Indicators & Algorithms
                <span className="text-slate-400 font-normal ml-1 font-mono-nums">
                  ({formState.multiStrategies.length} selected)
                </span>
              </label>
              <div className="space-y-3">
                {strategies.map((indicator) => (
                  <div key={indicator.id} className="rounded-lg border border-white/[0.06] bg-white/[0.02] overflow-hidden">
                    <div className="px-3 py-2 bg-white/[0.02] border-b border-white/[0.06]">
                      <span className="text-xs font-semibold text-slate-400 font-display">{indicator.name}</span>
                    </div>
                    <div className="p-2 space-y-1">
                      {indicator.strategies.map((strat) => {
                        const selected = isStrategySelected(indicator.id, strat.id);
                        return (
                          <button
                            key={strat.id}
                            type="button"
                            onClick={() => toggleMultiStrategy(indicator.id, strat.id)}
                            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left transition-all ${
                              selected
                                ? "bg-purple-500/10 border border-purple-500/30"
                                : "border border-transparent hover:bg-white/[0.02]"
                            }`}
                          >
                            <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                              selected
                                ? "bg-purple-500 border-purple-500"
                                : "border-white/[0.08] bg-white/[0.02]"
                            }`}>
                              {selected && (
                                <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                                  <path d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className={`text-xs font-medium ${selected ? "text-purple-300" : "text-slate-400"}`}>
                                {strat.name}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">{strat.description}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Confluence Mode */}
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-2 font-display">Confluence Mode</label>
              <div className="grid grid-cols-3 gap-2">
                {(["AND", "OR", "THRESHOLD"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setFormState((prev) => ({ ...prev, confluenceMode: mode }))}
                    className={`px-2.5 py-2 rounded-lg text-xs font-bold transition-all font-display ${
                      formState.confluenceMode === mode
                        ? "bg-purple-500/10 border-purple-500/30 text-purple-400 border"
                        : "bg-white/[0.02] border border-white/[0.06] text-slate-400 hover:border-purple-500/20"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-slate-400 mt-1.5">
                {formState.confluenceMode === "AND" && "All selected indicators must agree on direction"}
                {formState.confluenceMode === "OR" && "Any indicator signal triggers a trade"}
                {formState.confluenceMode === "THRESHOLD" && "At least N indicators must agree"}
              </p>
            </div>

            {/* Min Confluence (for THRESHOLD) */}
            {formState.confluenceMode === "THRESHOLD" && (
              <Input
                type="number"
                label="Min. Confluence Count"
                size="sm"
                value={formState.minConfluence}
                onChange={(e) => updateField("minConfluence", e.target.value)}
                min="1"
                max={formState.multiStrategies.length || 10}
                step="1"
              />
            )}
          </>
        )}

        <div className="border-t border-white/[0.06]" />

        {/* Trading Parameters */}
        <div>
          <h3 className="text-xs font-medium text-slate-400 mb-3 font-display">Trading Parameters</h3>

          <div className="space-y-3">
            <Input
              type="number"
              label="Initial Wallet (USD)"
              size="sm"
              value={formState.initialWallet}
              onChange={(e) => updateField("initialWallet", e.target.value)}
              min="1"
              step="100"
            />

            <div className="grid grid-cols-2 gap-3">
              <Input
                type="number"
                label="Stop Loss (%)"
                size="sm"
                value={formState.stopLossPercent}
                onChange={(e) => updateField("stopLossPercent", e.target.value)}
                min="0.1"
                max="50"
                step="0.1"
              />
              <Input
                type="number"
                label="Take Profit (%)"
                size="sm"
                value={formState.takeProfitPercent}
                onChange={(e) => updateField("takeProfitPercent", e.target.value)}
                min="0.1"
                max="100"
                step="0.1"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                type="number"
                label="Maker Fee (%)"
                size="sm"
                value={formState.makerFee}
                onChange={(e) => updateField("makerFee", e.target.value)}
                min="0"
                max="1"
                step="0.01"
              />
              <Input
                type="number"
                label="Taker Fee (%)"
                size="sm"
                value={formState.takerFee}
                onChange={(e) => updateField("takerFee", e.target.value)}
                min="0"
                max="1"
                step="0.01"
              />
            </div>

            <Input
              type="number"
              label="Position Size (%)"
              size="sm"
              value={formState.positionSizePercent}
              onChange={(e) => updateField("positionSizePercent", e.target.value)}
              min="1"
              max="100"
              step="1"
            />
          </div>
        </div>

        {/* Indicator Parameters (single mode only) */}
        {!isMulti && currentIndicator && Object.keys(currentIndicator.defaultParameters).length > 0 && (
          <>
            <div className="border-t border-white/[0.06]" />
            <div>
              <h3 className="text-xs font-medium text-slate-400 mb-3 font-display">Indicator Parameters</h3>
              <div className="space-y-3">
                {Object.entries(currentIndicator.defaultParameters).map(([key, defaultValue]) => {
                  const isBoolean = typeof defaultValue === "boolean";
                  const currentValue = formState.parameters[key] ?? String(defaultValue);
                  const label = key.replace(/([A-Z])/g, " $1").trim();

                  return isBoolean ? (
                    <Select
                      key={key}
                      label={label}
                      size="sm"
                      value={currentValue}
                      onChange={(e) => updateParameter(key, e.target.value)}
                      options={[
                        { value: "true", label: "Enabled" },
                        { value: "false", label: "Disabled" },
                      ]}
                    />
                  ) : (
                    <Input
                      key={key}
                      type="number"
                      label={label}
                      size="sm"
                      value={currentValue}
                      onChange={(e) => updateParameter(key, e.target.value)}
                      step={typeof defaultValue === "number" && defaultValue < 1 ? "0.01" : "1"}
                    />
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Run button */}
        <Button
          onClick={onRunBacktest}
          disabled={isLoading || (isMulti && formState.multiStrategies.length < 2)}
          variant={canRunBacktest ? "default" : "secondary"}
          className="w-full"
        >
          {canRunBacktest ? (
            isMulti ? (
              formState.multiStrategies.length < 2
                ? "Select at least 2 strategies"
                : `Run Multi-Indicator Backtest (${formState.multiStrategies.length} strategies)`
            ) : (
              "Run Backtest"
            )
          ) : (
            "Unlock Backtest (Pro/Premium)"
          )}
        </Button>
      </div>
    </div>
  );
}
