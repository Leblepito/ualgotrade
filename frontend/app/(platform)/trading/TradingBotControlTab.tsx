"use client";

import { useState, useEffect, useCallback } from "react";
import { Bot, Play, Square, AlertTriangle, Settings } from "lucide-react";
import { useTradingHub } from "@/contexts/TradingHubContext";
import {
  startBot,
  stopBot,
  fetchConfig,
} from "@/app/(platform)/bot/bot-types";
import { postApi } from "@/lib/fetcher";
import { fmtUsd, pnlColor } from "@/lib/trading-constants";
import { useI18n } from "@/lib/i18n/useI18n";
import type { BotConfig } from "@/lib/trading-types";

/* ── Config Field ────────────────────────────────────────────────── */

function ConfigField({
  label,
  value,
  sub,
}: {
  label: string;
  value: string | number;
  sub?: string;
}) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0">
      <div>
        <span className="text-xs text-slate-400">{label}</span>
        {sub && <p className="text-[10px] text-slate-500">{sub}</p>}
      </div>
      <span className="text-sm font-bold text-white tabular-nums">{value}</span>
    </div>
  );
}

/* ── Bot Control Tab ─────────────────────────────────────────────── */

export default function TradingBotControlTab() {
  const hub = useTradingHub();
  const { t } = useI18n();
  const status = hub.botStatus;
  const isRunning = hub.isBotRunning;

  const [config, setConfig] = useState<BotConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    fetchConfig().then(setConfig);
  }, []);

  const handleStart = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    const ok = await startBot({});
    setMessage(ok ? { text: t("trading.bot.startedSuccess"), type: "success" } : { text: t("trading.bot.startFailed"), type: "error" });
    setLoading(false);
  }, [t]);

  const handleStop = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    const result = await stopBot();
    setMessage(result ? { text: t("trading.bot.stoppedSuccess"), type: "success" } : { text: t("trading.bot.stopFailed"), type: "error" });
    setLoading(false);
  }, [t]);

  const handleEmergencyStop = useCallback(async () => {
    if (!confirm(t("trading.bot.emergencyConfirm"))) return;
    setLoading(true);
    try {
      await postApi("/api/bot?action=emergency-stop", {});
      setMessage({ text: t("trading.bot.emergencySuccess"), type: "success" });
    } catch {
      setMessage({ text: t("trading.bot.emergencyFailed"), type: "error" });
    }
    setLoading(false);
  }, [t]);

  return (
    <div className="space-y-6">
      {/* ── Status Message ── */}
      {message && (
        <div
          className={`rounded-xl border p-3 text-sm ${
            message.type === "success"
              ? "bg-[#00ff88]/10 border-[#00ff88]/20 text-[#00ff88]"
              : "bg-[#ff3366]/10 border-[#ff3366]/20 text-[#ff3366]"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* ── Bot Control Panel ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Status & Controls */}
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.06] flex items-center gap-2">
            <Bot className="w-4 h-4 text-[#00f0ff]" />
            <span className="text-sm font-semibold text-white">{t("trading.bot.status")}</span>
          </div>

          <div className="p-4 space-y-4">
            {/* Running state */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`w-3 h-3 rounded-full ${
                    isRunning ? "bg-[#00ff88] animate-pulse" : "bg-slate-500"
                  }`}
                />
                <span className="text-sm font-semibold text-white">
                  {isRunning ? t("trading.bot.running") : t("trading.bot.stopped")}
                </span>
              </div>
              <span className="text-xs text-slate-400">
                {t("trading.bot.mode", { mode: status?.mode ?? "—" })}
              </span>
            </div>

            {/* Quick stats */}
            {status && (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-white/[0.02] border border-white/[0.04] p-3">
                  <p className="text-[10px] text-slate-500 uppercase">{t("trading.bot.totalPnl")}</p>
                  <p className={`text-lg font-bold tabular-nums ${pnlColor(status.total_pnl ?? 0)}`}>
                    ${fmtUsd(Math.abs(status.total_pnl ?? 0))}
                  </p>
                </div>
                <div className="rounded-lg bg-white/[0.02] border border-white/[0.04] p-3">
                  <p className="text-[10px] text-slate-500 uppercase">{t("trading.bot.winRate")}</p>
                  <p className="text-lg font-bold text-white tabular-nums">
                    {(status.win_rate ?? 0).toFixed(1)}%
                  </p>
                </div>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex gap-3">
              {!isRunning ? (
                <button
                  type="button"
                  onClick={handleStart}
                  disabled={loading || hub.killSwitch}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-sm font-bold text-black hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  <Play className="w-4 h-4" />
                  {t("trading.bot.startBot")}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStop}
                  disabled={loading}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.1] text-sm font-bold text-white hover:bg-white/[0.1] transition-colors disabled:opacity-50"
                >
                  <Square className="w-4 h-4" />
                  {t("trading.bot.stopBot")}
                </button>
              )}

              <button
                type="button"
                onClick={handleEmergencyStop}
                disabled={loading}
                className="px-4 py-2.5 rounded-xl bg-[#ff3366]/10 border border-[#ff3366]/30 text-sm font-bold text-[#ff3366] hover:bg-[#ff3366]/20 transition-colors disabled:opacity-50"
              >
                <AlertTriangle className="w-4 h-4" />
              </button>
            </div>

            {/* Kill switch warning */}
            {hub.killSwitch && (
              <div className="rounded-lg bg-[#ff3366]/10 border border-[#ff3366]/20 p-3">
                <p className="text-xs font-bold text-[#ff3366]">{t("trading.bot.killSwitchActive")}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  {status?.kill_switch_reason || t("trading.bot.tradingHalted")}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Configuration */}
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.06] flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#00f0ff]" />
            <span className="text-sm font-semibold text-white">{t("trading.bot.configuration")}</span>
          </div>

          {config ? (
            <div className="px-4 py-2">
              <ConfigField label={t("trading.bot.modeLabel")} value={config.mode} />
              <ConfigField label={t("trading.bot.minConfidence")} value={`${((config.min_confidence ?? 0) * 100).toFixed(0)}%`} />
              <ConfigField label={t("trading.bot.minRiskReward")} value={`1:${(config.min_risk_reward ?? 0).toFixed(1)}`} />
              <ConfigField label={t("trading.bot.maxRiskTrade")} value={`${config.max_risk_per_trade_pct}%`} />
              <ConfigField label={t("trading.bot.maxDailyTrades")} value={config.max_daily_trades} />
              <ConfigField label={t("trading.bot.maxOpenPositions")} value={config.max_open_positions} />
              <ConfigField label={t("trading.bot.leverageLabel")} value={`${config.leverage}x`} />
              <ConfigField label={t("trading.bot.killSwitchLabel")} value={`${config.max_drawdown_pct}% drawdown`} />
              <ConfigField label={t("trading.bot.symbolsLabel")} value={`${config.symbols.length} coins`} />
              <ConfigField label={t("trading.bot.timeframesLabel")} value={config.timeframes.join(", ")} />
              <ConfigField label={t("trading.bot.confluenceLabel")} value={`${config.confluence_mode} (min ${config.min_confluence})`} />
              <ConfigField label={t("trading.bot.hedgeModeLabel")} value={config.hedge_mode ? t("trading.bot.enabled") : t("trading.bot.disabled")} />
            </div>
          ) : (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-500">{t("trading.bot.loadingConfig")}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
