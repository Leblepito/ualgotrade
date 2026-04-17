"use client";

import { useState, useCallback, useEffect } from "react";
import { postApi, fetcher } from "@/lib/fetcher";
import { cn } from "@/lib/cn";

/** Convert Binance symbol (BTCUSDT) → CCXT perpetual futures symbol (BTC/USDT:USDT) */
function toCCXTSymbol(sym: string): string {
  const isUSDT = sym.endsWith("USDT");
  const base = sym.replace(/USDT$|BUSD$/, "");
  const quote = isUSDT ? "USDT" : "BUSD";
  return `${base}/${quote}:${quote}`;
}

const SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT", "DOGEUSDT", "ADAUSDT", "AVAXUSDT"];

interface GridLevel {
  index: number;
  price: number;
  order_size_usdt: number;
  quantity: number;
}

interface ProfitEstimate {
  grid_spacing_usdt: number;
  grid_spacing_pct: number;
  order_size_usdt: number;
  profit_per_grid_usdt: number;
  est_daily_pnl_usdt: number;
  est_weekly_pnl_usdt: number;
  est_monthly_pnl_usdt: number;
  est_daily_roi_pct: number;
  est_monthly_roi_pct: number;
  note: string;
}

interface CalcResult {
  symbol: string;
  grid_count: number;
  grid_levels: GridLevel[];
  profit_estimate: ProfitEstimate;
}

interface BotState {
  bot_id: string;
  status: string;
  is_paper: boolean;
  total_pnl: number;
  triggered_count: number;
  orders_placed: number;
  uptime_seconds: number;
}

const inputCls =
  "w-full rounded-xl bg-white/5 border border-white/10 text-white text-xs px-3 py-2 focus:outline-none focus:border-cyan-500/50 focus:bg-white/[0.07] transition-colors placeholder:text-slate-600";

const labelCls = "block text-[10px] text-slate-500 uppercase tracking-widest mb-1";

function formatUptime(s: number): string {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

export function GridBotPanel() {
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [lowerPrice, setLowerPrice] = useState("");
  const [upperPrice, setUpperPrice] = useState("");
  const [gridCount, setGridCount] = useState(10);
  const [investment, setInvestment] = useState("");
  const [leverage, setLeverage] = useState(1);
  const [isPaper, setIsPaper] = useState(true);

  const [loading, setLoading] = useState(false);
  const [startLoading, setStartLoading] = useState(false);
  const [calcResult, setCalcResult] = useState<CalcResult | null>(null);
  const [botState, setBotState] = useState<BotState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [livePrice, setLivePrice] = useState<number | null>(null);

  // Poll live testnet price from Binance proxy
  useEffect(() => {
    let cancelled = false;
    const fetchPrice = async () => {
      try {
        const data = await fetcher<{ price?: string; lastPrice?: string }>(
          `/api/binance?action=price&symbol=${symbol}`
        );
        const p = parseFloat(data.price ?? data.lastPrice ?? "0");
        if (!cancelled && p > 0) setLivePrice(p);
      } catch { /* silent */ }
    };
    fetchPrice();
    const id = setInterval(fetchPrice, 5000);
    return () => { cancelled = true; clearInterval(id); };
  }, [symbol]);

  const buildPayload = useCallback(() => ({
    symbol,
    lower_price: parseFloat(lowerPrice),
    upper_price: parseFloat(upperPrice),
    grid_count: gridCount,
    total_investment: parseFloat(investment),
    leverage,
    is_paper: isPaper,
  }), [symbol, lowerPrice, upperPrice, gridCount, investment, leverage, isPaper]);

  const handleCalculate = useCallback(async () => {
    setError(null);
    const lower = parseFloat(lowerPrice);
    const upper = parseFloat(upperPrice);
    const inv = parseFloat(investment);
    if (!lower || !upper || !inv || upper <= lower) {
      setError("Geçerli fiyat aralığı ve yatırım miktarı girin (upper > lower).");
      return;
    }
    setLoading(true);
    try {
      const data = await postApi<CalcResult>("/api/grid-bot?action=calculate", buildPayload());
      setCalcResult(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Hesaplama başarısız");
    } finally {
      setLoading(false);
    }
  }, [buildPayload, lowerPrice, upperPrice, investment]);

  const handleStart = useCallback(async () => {
    // Validate inputs before sending
    const lower = parseFloat(lowerPrice);
    const upper = parseFloat(upperPrice);
    const inv = parseFloat(investment);
    if (!lower || !upper || !inv || upper <= lower) {
      setError("Geçerli fiyat aralığı ve yatırım miktarı girin (upper > lower).");
      return;
    }

    setError(null);
    setStartLoading(true);
    try {
      if (!isPaper) {
        // Live mode: route to grid-bot-live (Binance Testnet via CCXT)
        const payload = {
          symbol: toCCXTSymbol(symbol),
          lower_price: lower,
          upper_price: upper,
          grid_count: gridCount,
          total_investment: inv,
          leverage,
        };
        const data = await postApi<{
          bot_id?: string; symbol: string; current_price?: number;
          placed_buy_orders?: number; placed_sell_orders?: number;
          total_orders?: number; is_testnet?: boolean;
        }>("/api/grid-bot-live?action=start", payload);
        setBotState({
          bot_id: data.bot_id ?? `live-${symbol}-${Date.now()}`,
          status: "running",
          is_paper: false,
          total_pnl: 0,
          triggered_count: 0,
          orders_placed: data.total_orders ?? 0,
          uptime_seconds: 0,
        });
      } else {
        // Paper mode: simulation (no real orders)
        const data = await postApi<{ bot_id: string; status: string; is_paper: boolean }>(
          "/api/grid-bot?action=start",
          buildPayload()
        );
        setBotState({
          bot_id: data.bot_id,
          status: data.status,
          is_paper: data.is_paper,
          total_pnl: 0,
          triggered_count: 0,
          orders_placed: 0,
          uptime_seconds: 0,
        });
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Bot başlatılamadı";
      // Friendly error for missing API keys
      const detail = msg.includes("BINANCE_TRADE_API_KEY") || msg.includes("not set")
        ? "Testnet API anahtarları yapılandırılmamış. Railway → AI Engine → BINANCE_TRADE_API_KEY ayarlayın."
        : msg;
      setError(detail);
    } finally {
      setStartLoading(false);
    }
  }, [buildPayload, isPaper, symbol, lowerPrice, upperPrice, gridCount, investment, leverage]);

  const handleStop = useCallback(async () => {
    if (!botState) return;
    setStartLoading(true);
    try {
      if (!botState.is_paper) {
        await postApi("/api/grid-bot-live?action=stop", {});
      } else {
        await postApi("/api/grid-bot?action=stop", { bot_id: botState.bot_id });
      }
      setBotState(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Bot durdurulamadı");
    } finally {
      setStartLoading(false);
    }
  }, [botState]);

  const isRunning = botState?.status === "running";

  return (
    <div className="rounded-xl border border-cyan-500/20 bg-white/[0.02] overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.04] flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold text-white">Grid Bot</h3>
          <p className="text-[10px] text-slate-500 mt-0.5">
            Fiyat aralığında otomatik al-sat — grid'den spread kazanır
          </p>
        </div>
        <div className="flex items-center gap-2">
          {livePrice !== null && (
            <span className="text-[10px] text-slate-300 font-mono-nums bg-white/[0.03] border border-white/[0.06] rounded px-2 py-0.5">
              {symbol.replace("USDT", "")} <span className="text-cyan-400 font-bold">${livePrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </span>
          )}
          {isRunning && (
            <span className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-bold">
              <span className="relative flex h-2 w-2">
                <span className="absolute inset-0 rounded-full bg-emerald-400" style={{ animation: "orb-pulse 1.5s ease-in-out infinite" }} />
                <span className="relative inline-block w-2 h-2 rounded-full bg-emerald-400" />
              </span>
              CALISIYOR
            </span>
          )}
          <span className={cn(
            "text-[9px] px-2 py-0.5 rounded border font-bold uppercase",
            isPaper
              ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
              : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
          )}>
            {isPaper ? "PAPER" : "TESTNET LIVE"}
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

          {/* Price range */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Alt Fiyat (USDT)</label>
              <input
                type="number"
                value={lowerPrice}
                onChange={(e) => setLowerPrice(e.target.value)}
                placeholder="90000"
                min={0}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Ust Fiyat (USDT)</label>
              <input
                type="number"
                value={upperPrice}
                onChange={(e) => setUpperPrice(e.target.value)}
                placeholder="110000"
                min={0}
                className={inputCls}
              />
            </div>
          </div>

          {/* Grid count */}
          <div>
            <label className={labelCls}>Grid Sayisi: {gridCount}</label>
            <input
              type="range"
              min={2}
              max={100}
              value={gridCount}
              onChange={(e) => setGridCount(parseInt(e.target.value, 10))}
              className="w-full h-1.5 appearance-none rounded-full bg-white/10 accent-cyan-500 cursor-pointer"
            />
            <div className="flex justify-between text-[9px] text-slate-600 mt-0.5">
              <span>2</span>
              <span>50</span>
              <span>100</span>
            </div>
          </div>

          {/* Investment */}
          <div>
            <label className={labelCls}>Toplam Yatirim (USDT)</label>
            <input
              type="number"
              value={investment}
              onChange={(e) => setInvestment(e.target.value)}
              placeholder="1000"
              min={10}
              className={inputCls}
            />
          </div>

          {/* Leverage */}
          <div>
            <label className={labelCls}>Kaldirac</label>
            <div className="flex gap-1 flex-wrap">
              {[1, 2, 3, 5, 10].map((lev) => (
                <button
                  key={lev}
                  type="button"
                  onClick={() => setLeverage(lev)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all",
                    leverage === lev
                      ? "bg-cyan-500/20 text-cyan-400 border-cyan-500/40"
                      : "bg-white/5 text-slate-400 border-white/10 hover:border-white/20"
                  )}
                >
                  {lev}x
                </button>
              ))}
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
                  ? "bg-cyan-500/30 border-cyan-500/50"
                  : "bg-white/10 border-white/20"
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 left-0.5 w-4 h-4 rounded-full transition-all",
                  isPaper ? "translate-x-4 bg-cyan-400" : "bg-slate-500"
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
                className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black transition-all disabled:opacity-50"
              >
                {startLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-3 w-3 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                    Baslatiliyor
                  </span>
                ) : isPaper ? (
                  "Paper Grid Bot Baslat"
                ) : (
                  "Grid Bot Baslat"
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
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 space-y-2">
              <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest mb-2">
                Aktif Bot
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ["Bot ID", botState.bot_id.split("-").slice(-1)[0]],
                  ["Uptime", formatUptime(botState.uptime_seconds)],
                  ["Tetiklenen", String(botState.triggered_count)],
                  ["Emirler", String(botState.orders_placed)],
                  ["PnL", `${botState.total_pnl >= 0 ? "+" : ""}$${botState.total_pnl.toFixed(2)}`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-white/[0.02] border border-white/[0.06] px-2 py-1.5">
                    <div className="text-[9px] text-slate-500">{k}</div>
                    <div className="text-[11px] text-white font-bold font-mono-nums">{v}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Calculation results */}
          {calcResult && (
            <>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-2">
                  Tahmini Kar
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    ["Gunluk", `$${calcResult.profit_estimate.est_daily_pnl_usdt.toFixed(2)}`],
                    ["Haftalik", `$${calcResult.profit_estimate.est_weekly_pnl_usdt.toFixed(2)}`],
                    ["Aylik", `$${calcResult.profit_estimate.est_monthly_pnl_usdt.toFixed(2)}`],
                  ].map(([label, val]) => (
                    <div key={label} className="rounded-lg bg-emerald-500/5 border border-emerald-500/15 px-2 py-2 text-center">
                      <div className="text-[9px] text-slate-500">{label}</div>
                      <div className="text-xs text-emerald-400 font-bold font-mono-nums">{val}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {[
                    ["Grid Aralik", `$${calcResult.profit_estimate.grid_spacing_usdt} (${calcResult.profit_estimate.grid_spacing_pct}%)`],
                    ["Emir Boyutu", `$${calcResult.profit_estimate.order_size_usdt}`],
                    ["Grid Basi Kar", `$${calcResult.profit_estimate.profit_per_grid_usdt}`],
                    ["Gunluk ROI", `${calcResult.profit_estimate.est_daily_roi_pct}%`],
                    ["Aylik ROI", `${calcResult.profit_estimate.est_monthly_roi_pct}%`],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between rounded-lg bg-white/[0.02] px-2 py-1.5 text-[10px]">
                      <span className="text-slate-500">{k}</span>
                      <span className="text-white font-mono-nums">{v}</span>
                    </div>
                  ))}
                </div>

                <p className="mt-2 text-[9px] text-slate-600 italic">{calcResult.profit_estimate.note}</p>
              </div>

              {/* Grid levels preview */}
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-2">
                  Grid Seviyeleri ({calcResult.grid_levels.length})
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                  {calcResult.grid_levels.map((l) => (
                    <div
                      key={l.index}
                      className="flex items-center justify-between text-[10px] rounded-lg bg-white/[0.02] border border-white/[0.04] px-2 py-1"
                    >
                      <span className="text-slate-500">#{l.index}</span>
                      <span className="text-white font-mono-nums">${l.price.toLocaleString()}</span>
                      <span className="text-slate-500 font-mono-nums">${l.order_size_usdt.toFixed(1)}</span>
                      <span className="text-cyan-400/70 font-mono-nums">{l.quantity.toFixed(6)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {!calcResult && !isRunning && (
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-6 text-center">
              <p className="text-[10px] text-slate-600">
                Fiyat araligi ve yatirim miktarini girerek hesapla tusuna basin.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
