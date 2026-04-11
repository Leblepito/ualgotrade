"use client";

import { TrendingUp, TrendingDown, Wallet, Radio, Activity, Zap } from "lucide-react";
import { useTradingHub } from "@/contexts/TradingHubContext";
import { fmtUsd, pnlColor } from "@/lib/trading-constants";
import { useI18n } from "@/lib/i18n/useI18n";

/* ── KPI Card ────────────────────────────────────────────────────── */

function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  accent = "text-[#00f0ff]",
}: {
  label: string;
  value: string;
  sub?: string;
  icon: typeof TrendingUp;
  accent?: string;
}) {
  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-slate-400 uppercase tracking-wider">{label}</span>
        <div className={`w-8 h-8 rounded-lg bg-white/[0.04] flex items-center justify-center`}>
          <Icon className={`w-4 h-4 ${accent}`} />
        </div>
      </div>
      <p className={`text-xl font-bold ${accent} tabular-nums`}>{value}</p>
      {sub && <p className="text-[11px] text-slate-500 mt-1">{sub}</p>}
    </div>
  );
}

/* ── Signal Row ──────────────────────────────────────────────────── */

function SignalRow({
  symbol,
  direction,
  confidence,
  timeframe,
}: {
  symbol: string;
  direction: string;
  confidence: number;
  timeframe: string;
}) {
  const isLong = direction === "LONG";
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-white/[0.04] last:border-0">
      <div className="flex items-center gap-2.5">
        <div
          className={`w-1.5 h-6 rounded-full ${
            isLong ? "bg-[#00ff88]" : "bg-[#ff3366]"
          }`}
        />
        <div>
          <span className="text-sm font-semibold text-white">{symbol}</span>
          <span className="text-xs text-slate-500 ml-2">{timeframe}</span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span
          className={`text-xs font-bold ${isLong ? "text-[#00ff88]" : "text-[#ff3366]"}`}
        >
          {direction}
        </span>
        <span className="text-xs text-[#00f0ff] font-bold tabular-nums">
          {Math.round(confidence)}%
        </span>
      </div>
    </div>
  );
}

/* ── Position Row ────────────────────────────────────────────────── */

function PositionRow({
  symbol,
  side,
  unrealizedPnl = 0,
  roe = 0,
}: {
  symbol: string;
  side: string;
  unrealizedPnl: number;
  roe: number;
}) {
  const isLong = side === "LONG" || side === "BUY";
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-white/[0.04] last:border-0">
      <div className="flex items-center gap-2.5">
        <div
          className={`w-1.5 h-6 rounded-full ${
            isLong ? "bg-[#00ff88]" : "bg-[#ff3366]"
          }`}
        />
        <span className="text-sm font-semibold text-white">{symbol}</span>
      </div>
      <div className="text-right">
        <p className={`text-sm font-bold tabular-nums ${pnlColor(unrealizedPnl)}`}>
          {unrealizedPnl >= 0 ? "+" : ""}${fmtUsd(Math.abs(unrealizedPnl))}
        </p>
        <p className={`text-[10px] tabular-nums ${pnlColor(roe)}`}>
          {roe >= 0 ? "+" : ""}{roe.toFixed(2)}%
        </p>
      </div>
    </div>
  );
}

/* ── Overview Tab ────────────────────────────────────────────────── */

export default function TradingOverviewTab() {
  const hub = useTradingHub();
  const { t } = useI18n();
  const status = hub.botStatus;

  const totalPnl = status?.total_pnl ?? 0;
  const dailyPnl = status?.daily_pnl ?? 0;
  const winRate = status?.win_rate ?? 0;
  const drawdown = status?.current_drawdown_pct ?? 0;

  return (
    <div className="space-y-6">
      {/* ── KPI Row ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label={t("trading.overview.totalPnl")}
          value={`${totalPnl >= 0 ? "+" : ""}$${fmtUsd(Math.abs(totalPnl))}`}
          sub={t("trading.overview.closedTrades", { count: status?.closed_trades ?? 0 })}
          icon={totalPnl >= 0 ? TrendingUp : TrendingDown}
          accent={pnlColor(totalPnl)}
        />
        <KpiCard
          label={t("trading.overview.dailyPnl")}
          value={`${dailyPnl >= 0 ? "+" : ""}$${fmtUsd(Math.abs(dailyPnl))}`}
          sub={t("trading.overview.tradesToday", { count: status?.daily_trades ?? 0 })}
          icon={Activity}
          accent={pnlColor(dailyPnl)}
        />
        <KpiCard
          label={t("trading.overview.winRate")}
          value={`${winRate.toFixed(1)}%`}
          sub={`${status?.win_count ?? 0}W / ${status?.loss_count ?? 0}L`}
          icon={Zap}
          accent={winRate >= 50 ? "text-[#00ff88]" : "text-[#ffaa00]"}
        />
        <KpiCard
          label={t("trading.overview.drawdown")}
          value={`${drawdown.toFixed(1)}%`}
          sub={t("trading.overview.maxKillSwitch")}
          icon={Wallet}
          accent={drawdown > 10 ? "text-[#ff3366]" : drawdown > 5 ? "text-[#ffaa00]" : "text-[#00ff88]"}
        />
      </div>

      {/* ── Two-Column: Active Signals + Open Positions ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Signals */}
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#00f0ff]" />
              <span className="text-sm font-semibold text-white">{t("trading.overview.activeSignals")}</span>
            </div>
            {hub.signalCount > 0 && (
              <span className="text-[10px] text-slate-400 tabular-nums">
                {t("trading.overview.total", { count: hub.signalCount })}
              </span>
            )}
          </div>
          <div className="px-4 py-2 max-h-72 overflow-y-auto">
            {hub.signals.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">
                {t("trading.overview.noSignals")}
              </p>
            ) : (
              hub.signals.slice(0, 8).map((s) => (
                <SignalRow
                  key={s.id}
                  symbol={s.symbol}
                  direction={s.direction}
                  confidence={s.confidence}
                  timeframe={s.timeframe}
                />
              ))
            )}
          </div>
        </div>

        {/* Open Positions */}
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#00ff88]" />
              <span className="text-sm font-semibold text-white">{t("trading.overview.openPositions")}</span>
            </div>
            {hub.openPositionCount > 0 && (
              <span className="text-[10px] text-slate-400 tabular-nums">
                {t("trading.overview.open", { count: hub.openPositionCount })}
              </span>
            )}
          </div>
          <div className="px-4 py-2 max-h-72 overflow-y-auto">
            {hub.activePositions.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">
                {t("trading.overview.noPositions")}
              </p>
            ) : (
              hub.activePositions.map((p) => (
                <PositionRow
                  key={`${p.symbol}-${p.side}`}
                  symbol={p.symbol}
                  side={p.side || ((p.position_amt ?? 0) >= 0 ? "LONG" : "SHORT")}
                  unrealizedPnl={p.unrealized_pnl ?? 0}
                  roe={p.roe_pct ?? 0}
                />
              ))
            )}
          </div>
        </div>
      </div>

      {/* ── Bot Summary Bar ── */}
      {status && (
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 text-xs">
            <div>
              <span className="text-slate-500">{t("trading.overview.portfolio")}</span>
              <span className="ml-2 font-bold text-white tabular-nums">
                ${fmtUsd(status.portfolio_usdt ?? 0)}
              </span>
            </div>
            <div>
              <span className="text-slate-500">{t("trading.overview.profitFactor")}</span>
              <span className="ml-2 font-bold text-white tabular-nums">
                {(status.profit_factor ?? 0).toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-slate-500">{t("trading.overview.avgWin")}</span>
              <span className="ml-2 font-bold text-[#00ff88] tabular-nums">
                ${fmtUsd(status.avg_win ?? 0)}
              </span>
            </div>
            <div>
              <span className="text-slate-500">{t("trading.overview.avgLoss")}</span>
              <span className="ml-2 font-bold text-[#ff3366] tabular-nums">
                ${fmtUsd(Math.abs(status.avg_loss ?? 0))}
              </span>
            </div>
            <div>
              <span className="text-slate-500">{t("trading.overview.signalsLabel")}</span>
              <span className="ml-2 font-bold text-white tabular-nums">
                {status.signals_generated ?? 0}
              </span>
            </div>
            {hub.isDemo && (
              <span className="px-2 py-0.5 rounded bg-[#ffaa00]/10 text-[#ffaa00] text-[10px] font-bold border border-[#ffaa00]/20">
                {t("trading.overview.testnet")}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
