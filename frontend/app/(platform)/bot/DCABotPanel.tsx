"use client";

import { useState, useCallback } from "react";
import { postApi } from "@/lib/fetcher";
import { cn } from "@/lib/cn";

const SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT", "DOGEUSDT", "ADAUSDT", "AVAXUSDT"];
const INTERVALS = [
  { value: "1h", label: "1 Saat" },
  { value: "4h", label: "4 Saat" },
  { value: "1d", label: "1 Gun" },
  { value: "1w", label: "1 Hafta" },
];

interface DCAProjection {
  projection_days: number;
  total_cycles: number;
  base_orders: number;
  safety_orders_est: number;
  total_orders: number;
  base_invested_usdt: number;
  safety_invested_usdt: number;
  total_invested_usdt: number;
  total_commission_usdt: number;
  interval: string;
  order_amount_usdt: number;
  take_profit_pct: number;
  note: string;
}

interface CalcResult {
  symbol: string;
  config: Record<string, unknown>;
  projection: DCAProjection;
}

interface BotState {
  bot_id: string;
  status: string;
  is_paper: boolean;
  total_pnl: number;
  cycles_completed: number;
  average_entry_price: number;
  unrealized_pnl: number;
  unrealized_pnl_pct: number;
  safety_order_count: number;
  entry_count: number;
  uptime_seconds: number;
}

const inputCls =
  "w-full rounded-xl bg-white/5 border border-white/10 text-white text-xs px-3 py-2 focus:outline-none focus:border-emerald-500/50 focus:bg-white/[0.07] transition-colors placeholder:text-slate-600";

const labelCls = "block text-[10px] text-slate-500 uppercase tracking-widest mb-1";

function formatUptime(s: number): string {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

export function DCABotPanel() {
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [orderAmount, setOrderAmount] = useState("");
  const [dcaInterval, setDcaInterval] = useState("1d");
  const [deviationThreshold, setDeviationThreshold] = useState("3");
  const [deviationMultiplier, setDeviationMultiplier] = useState("2");
  const [maxSafetyOrders, setMaxSafetyOrders] = useState("3");
  const [takeProfit, setTakeProfit] = useState("5");
  const [projectionDays, setProjectionDays] = useState(30);
  const [isPaper, setIsPaper] = useState(true);

  const [loading, setLoading] = useState(false);
  const [startLoading, setStartLoading] = useState(false);
  const [calcResult, setCalcResult] = useState<CalcResult | null>(null);
  const [botState, setBotState] = useState<BotState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const buildBasePayload = useCallback(() => ({
    symbol,
    order_amount: parseFloat(orderAmount),
    interval: dcaInterval,
    deviation_threshold: parseFloat(deviationThreshold),
    deviation_multiplier: parseFloat(deviationMultiplier),
    max_safety_orders: parseInt(maxSafetyOrders, 10),
    take_profit: parseFloat(takeProfit),
    is_paper: isPaper,
  }), [symbol, orderAmount, dcaInterval, deviationThreshold, deviationMultiplier, maxSafetyOrders, takeProfit, isPaper]);

  const handleCalculate = useCallback(async () => {
    setError(null);
    const amt = parseFloat(orderAmount);
    if (!amt || amt < 5) {
      setError("Minimum emir miktari 5 USDT.");
      return;
    }
    setLoading(true);
    try {
      const data = await postApi<CalcResult>("/api/dca-bot?action=calculate", {
        ...buildBasePayload(),
        projection_days: projectionDays,
      });
      setCalcResult(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Hesaplama basarisiz");
    } finally {
      setLoading(false);
    }
  }, [buildBasePayload, orderAmount, projectionDays]);

  const handleStart = useCallback(async () => {
    setError(null);
    setStartLoading(true);
    try {
      const data = await postApi<{ bot_id: string; status: string; is_paper: boolean }>(
        "/api/dca-bot?action=start",
        buildBasePayload()
      );
      setBotState({
        bot_id: data.bot_id,
        status: data.status,
        is_paper: data.is_paper,
        total_pnl: 0,
        cycles_completed: 0,
        average_entry_price: 0,
        unrealized_pnl: 0,
        unrealized_pnl_pct: 0,
        safety_order_count: 0,
        entry_count: 0,
        uptime_seconds: 0,
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Bot baslatılamadi");
    } finally {
      setStartLoading(false);
    }
  }, [buildBasePayload]);

  const handleStop = useCallback(async () => {
    if (!botState) return;
    setStartLoading(true);
    try {
      await postApi("/api/dca-bot?action=stop", { bot_id: botState.bot_id });
      setBotState(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Bot durdurulamadi");
    } finally {
      setStartLoading(false);
    }
  }, [botState]);

  const isRunning = botState?.status === "running";

  return (
    <div className="rounded-xl border border-emerald-500/20 bg-white/[0.02] overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.04] flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold text-white">DCA Bot</h3>
          <p className="text-[10px] text-slate-500 mt-0.5">
            Duzenli aralikta veya fiyat dususunde otomatik alim — ortalama maliyet dusurmek
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isRunning && (
            <span className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-bold">
              <span className="relative flex h-2 w-2">
                <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-40" />
                <span className="relative inline-block w-2 h-2 rounded-full bg-emerald-400" />
              </span>
              CALISIYOR
            </span>
          )}
          <span className="text-[9px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold uppercase">
            {isPaper ? "PAPER" : "LIVE"}
          </span>
        </div>
      </div>

      <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Config form */}
        <div className="space-y-3">
          {/* Symbol */}
          <div>
            <label className={labelCls}>Symbol</label>
            <select
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className={inputCls}
            >
              {SYMBOLS.map((s) => (
                <option key={s} value={s} className="bg-slate-900">
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Order amount */}
          <div>
            <label className={labelCls}>Emir Miktari (USDT)</label>
            <input
              type="number"
              value={orderAmount}
              onChange={(e) => setOrderAmount(e.target.value)}
              placeholder="100"
              min={5}
              className={inputCls}
            />
          </div>

          {/* Interval */}
          <div>
            <label className={labelCls}>Alim Araliği</label>
            <div className="flex gap-1">
              {INTERVALS.map((iv) => (
                <button
                  key={iv.value}
                  type="button"
                  onClick={() => setDcaInterval(iv.value)}
                  className={cn(
                    "flex-1 py-2 rounded-xl text-[10px] font-bold border transition-all",
                    dcaInterval === iv.value
                      ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                      : "bg-white/5 text-slate-400 border-white/10 hover:border-white/20"
                  )}
                >
                  {iv.label}
                </button>
              ))}
            </div>
          </div>

          {/* Deviation settings */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Sapma Esigi (%)</label>
              <input
                type="number"
                value={deviationThreshold}
                onChange={(e) => setDeviationThreshold(e.target.value)}
                placeholder="3"
                min={0.5}
                max={50}
                step={0.5}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Sapma Carpani</label>
              <input
                type="number"
                value={deviationMultiplier}
                onChange={(e) => setDeviationMultiplier(e.target.value)}
                placeholder="2"
                min={1}
                max={10}
                step={0.5}
                className={inputCls}
              />
            </div>
          </div>

          {/* Safety orders & take profit */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Max Guvenlik Emri</label>
              <input
                type="number"
                value={maxSafetyOrders}
                onChange={(e) => setMaxSafetyOrders(e.target.value)}
                placeholder="3"
                min={0}
                max={10}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Kar Al (%)</label>
              <input
                type="number"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                placeholder="5"
                min={0.1}
                step={0.5}
                className={inputCls}
              />
            </div>
          </div>

          {/* Projection days */}
          <div>
            <label className={labelCls}>Projeksiyon: {projectionDays} gun</label>
            <input
              type="range"
              min={7}
              max={365}
              step={7}
              value={projectionDays}
              onChange={(e) => setProjectionDays(parseInt(e.target.value, 10))}
              className="w-full h-1.5 appearance-none rounded-full bg-white/10 accent-emerald-500 cursor-pointer"
            />
            <div className="flex justify-between text-[9px] text-slate-600 mt-0.5">
              <span>7g</span>
              <span>90g</span>
              <span>365g</span>
            </div>
          </div>

          {/* Paper toggle */}
          <div className="flex items-center justify-between rounded-xl bg-white/[0.02] border border-white/[0.06] px-3 py-2">
            <span className="text-[10px] text-slate-400">Paper Trading Modu</span>
            <button
              type="button"
              onClick={() => setIsPaper(!isPaper)}
              className={cn(
                "relative w-9 h-5 rounded-full border transition-all",
                isPaper
                  ? "bg-emerald-500/30 border-emerald-500/50"
                  : "bg-white/10 border-white/20"
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 left-0.5 w-4 h-4 rounded-full transition-all",
                  isPaper ? "translate-x-4 bg-emerald-400" : "bg-slate-500"
                )}
              />
            </button>
          </div>

          {/* Error */}
          {error && (
            <p className="text-[10px] text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCalculate}
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-xs font-bold border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 transition-all disabled:opacity-50"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="h-3 w-3 border-2 border-slate-400/40 border-t-slate-300 rounded-full animate-spin" />
                  Hesaplaniyor
                </span>
              ) : (
                "Hesapla"
              )}
            </button>
            {!isRunning ? (
              <button
                type="button"
                onClick={handleStart}
                disabled={startLoading}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-black transition-all disabled:opacity-50"
              >
                {startLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-3 w-3 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                    Baslatiliyor
                  </span>
                ) : isPaper ? (
                  "Paper DCA Baslat"
                ) : (
                  "DCA Bot Baslat"
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStop}
                disabled={startLoading}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition-all disabled:opacity-50"
              >
                Durdur
              </button>
            )}
          </div>
        </div>

        {/* Results */}
        <div className="space-y-3">
          {/* Active bot status */}
          {isRunning && botState && (
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
              <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest mb-2">
                Aktif DCA Bot
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ["Bot ID", botState.bot_id.split("-").slice(-1)[0]],
                  ["Uptime", formatUptime(botState.uptime_seconds)],
                  ["Toplam Alim", String(botState.entry_count)],
                  ["Guvenlik Emri", String(botState.safety_order_count)],
                  ["Tamamlanan", `${botState.cycles_completed}x`],
                  [
                    "Realized PnL",
                    `${botState.total_pnl >= 0 ? "+" : ""}$${botState.total_pnl.toFixed(2)}`,
                  ],
                  [
                    "Unrealized",
                    `${botState.unrealized_pnl >= 0 ? "+" : ""}$${botState.unrealized_pnl.toFixed(2)}`,
                  ],
                  [
                    "Avg Giris",
                    botState.average_entry_price > 0
                      ? `$${botState.average_entry_price.toLocaleString()}`
                      : "—",
                  ],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-white/[0.02] border border-white/[0.06] px-2 py-1.5">
                    <div className="text-[9px] text-slate-500">{k}</div>
                    <div className="text-[11px] text-white font-bold font-mono-nums">{v}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Projection results */}
          {calcResult && (
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-2">
              <div className="text-[10px] text-slate-500 uppercase tracking-widest">
                {calcResult.projection.projection_days} Gunluk Projeksiyon
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  ["Toplam Yatirim", `$${calcResult.projection.total_invested_usdt.toFixed(0)}`],
                  ["Toplam Emir", String(calcResult.projection.total_orders)],
                  ["Base Alim", String(calcResult.projection.base_orders)],
                  ["Guvenlik Alim", String(calcResult.projection.safety_orders_est)],
                  ["Komisyon", `$${calcResult.projection.total_commission_usdt.toFixed(2)}`],
                  ["Kar Al Hedefi", `+${calcResult.projection.take_profit_pct}%`],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between rounded-lg bg-white/[0.02] border border-white/[0.06] px-2 py-1.5 text-[10px]">
                    <span className="text-slate-500">{k}</span>
                    <span className="text-white font-mono-nums">{v}</span>
                  </div>
                ))}
              </div>

              {/* Cost breakdown */}
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
                <div className="text-[9px] text-slate-500 mb-1.5">Yatirim Dagilimi</div>
                <div className="flex gap-1 h-3 rounded overflow-hidden">
                  {calcResult.projection.total_invested_usdt > 0 && (
                    <>
                      <div
                        style={{
                          width: `${(calcResult.projection.base_invested_usdt / calcResult.projection.total_invested_usdt) * 100}%`,
                        }}
                        className="bg-emerald-500/60 rounded-l"
                        title="Base orders"
                      />
                      <div
                        style={{
                          width: `${(calcResult.projection.safety_invested_usdt / calcResult.projection.total_invested_usdt) * 100}%`,
                        }}
                        className="bg-amber-500/60 rounded-r"
                        title="Safety orders"
                      />
                    </>
                  )}
                </div>
                <div className="flex justify-between text-[9px] mt-1">
                  <span className="text-emerald-400/70">Base ${calcResult.projection.base_invested_usdt.toFixed(0)}</span>
                  <span className="text-amber-400/70">Safety ${calcResult.projection.safety_invested_usdt.toFixed(0)}</span>
                </div>
              </div>

              <p className="text-[9px] text-slate-600 italic">{calcResult.projection.note}</p>
            </div>
          )}

          {!calcResult && !isRunning && (
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-6 text-center">
              <p className="text-[10px] text-slate-600">
                Emir miktari ve araliği girerek projeksiyon hesaplayin.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
