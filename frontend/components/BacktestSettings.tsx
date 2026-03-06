"use client";

import { useEffect, useState } from "react";
import type { BacktestFormState, IndicatorInfo, SymbolInfo, TimeframeInfo } from "@/types/backtest";
import { fetcher } from "@/lib/fetcher";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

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
      .catch(() => {/* silently ignore fetch errors */});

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
    <div className="rounded-xl border border-white/5 bg-slate-900/50 overflow-hidden">
      <div className="px-4 py-3 border-b border-white/5 bg-white/[0.02]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-white">Backtest Settings</h2>
          {backtestLimitText && (
            <span className="text-[11px] font-medium text-slate-500">{backtestLimitText}</span>
          )}
        </div>
      </div>

      <div className="p-4 space-y-5">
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

        <div className="border-t border-white/5" />

        {/* Backtest Mode Toggle */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-2">Backtest Mode</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setFormState((prev) => ({ ...prev, backtestMode: "single" }))}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                !isMulti
                  ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-400 border"
                  : "bg-white/5 border border-white/10 text-slate-400 hover:bg-white/10"
              }`}
            >
              Single Indicator
            </button>
            <button
              type="button"
              onClick={() => setFormState((prev) => ({ ...prev, backtestMode: "multi" }))}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                isMulti
                  ? "bg-purple-500/20 border-purple-500/50 text-purple-400 border"
                  : "bg-white/5 border border-white/10 text-slate-400 hover:bg-white/10"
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
              <label className="block text-xs font-medium text-slate-400 mb-2">Indicator</label>
              <div className="grid grid-cols-1 gap-2">
                {strategies.map((indicator) => (
                  <button
                    key={indicator.id}
                    type="button"
                    onClick={() => handleIndicatorChange(indicator.id)}
                    className={`px-3 py-2.5 rounded-lg text-left text-sm font-medium transition-all ${
                      formState.indicatorType === indicator.id
                        ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-400 border"
                        : "bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    {indicator.name}
                  </button>
                ))}
              </div>
            </div>

            {availableStrategies.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-2">Strategy</label>
                <div className="space-y-2">
                  {availableStrategies.map((strategy) => (
                    <button
                      key={strategy.id}
                      type="button"
                      onClick={() => updateField("signalType", strategy.id)}
                      className={`w-full px-3 py-2.5 rounded-lg text-left transition-all ${
                        formState.signalType === strategy.id
                          ? "bg-cyan-500/10 border-cyan-500/40 border"
                          : "bg-white/[0.03] border border-white/5 hover:bg-white/5"
                      }`}
                    >
                      <div className={`text-sm font-medium ${formState.signalType === strategy.id ? "text-cyan-400" : "text-slate-300"}`}>
                        {strategy.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{strategy.description}</div>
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
              <label className="block text-xs font-medium text-slate-400 mb-2">
                Select Indicators & Algorithms
                <span className="text-slate-500 font-normal ml-1">
                  ({formState.multiStrategies.length} selected)
                </span>
              </label>
              <div className="space-y-3">
                {strategies.map((indicator) => (
                  <div key={indicator.id} className="rounded-lg border border-white/5 bg-white/[0.02] overflow-hidden">
                    <div className="px-3 py-2 bg-white/[0.03] border-b border-white/5">
                      <span className="text-xs font-semibold text-slate-300">{indicator.name}</span>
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
                                ? "bg-purple-500/15 border border-purple-500/30"
                                : "border border-transparent hover:bg-white/5"
                            }`}
                          >
                            <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                              selected
                                ? "bg-purple-500 border-purple-500"
                                : "border-white/20 bg-white/5"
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
                              <div className="text-[10px] text-slate-600 truncate">{strat.description}</div>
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
              <label className="block text-xs font-medium text-slate-400 mb-2">Confluence Mode</label>
              <div className="grid grid-cols-3 gap-2">
                {(["AND", "OR", "THRESHOLD"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setFormState((prev) => ({ ...prev, confluenceMode: mode }))}
                    className={`px-2.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                      formState.confluenceMode === mode
                        ? "bg-purple-500/20 border-purple-500/50 text-purple-400 border"
                        : "bg-white/5 border border-white/10 text-slate-400 hover:bg-white/10"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-slate-600 mt-1.5">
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

        <div className="border-t border-white/5" />

        {/* Trading Parameters */}
        <div>
          <h3 className="text-xs font-medium text-slate-400 mb-3">Trading Parameters</h3>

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
            <div className="border-t border-white/5" />
            <div>
              <h3 className="text-xs font-medium text-slate-400 mb-3">Indicator Parameters</h3>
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
          disabled={isMulti && formState.multiStrategies.length < 2}
          loading={isLoading}
          variant={canRunBacktest ? (isMulti ? "accent" : "primary") : "secondary"}
          className="w-full"
          icon={!canRunBacktest && !isLoading ? (
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11V7a4 4 0 00-8 0v4m0 0h8m-8 0v8a2 2 0 002 2h4a2 2 0 002-2v-8" />
            </svg>
          ) : undefined}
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
