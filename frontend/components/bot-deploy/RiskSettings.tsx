"use client";

interface RiskConfig {
  maxPositionSize: number;
  stopLossPct: number;
  takeProfitPct: number;
  maxDailyLoss: number;
  maxOpenPositions: number;
  symbol: string;
  timeframe: string;
}

interface RiskSettingsProps {
  settings: RiskConfig;
  onChange: (s: RiskConfig) => void;
  isPaper: boolean;
  onBack: () => void;
  onDeploy: () => void;
}

const SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT"];
const TIMEFRAMES = ["1m", "5m", "15m", "1h", "4h", "1d"];

function Slider({ label, value, min, max, step, unit, onChange }: {
  label: string; value: number; min: number; max: number; step: number; unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="text-xs text-slate-400 font-medium">{label}</label>
        <span className="text-sm font-bold text-white">{value}{unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[#00f0ff] bg-white/[0.08]"
      />
      <div className="flex justify-between text-[10px] text-slate-600 mt-1">
        <span>{min}{unit}</span>
        <span>{max}{unit}</span>
      </div>
    </div>
  );
}

export default function RiskSettings({ settings, onChange, isPaper, onBack, onDeploy }: RiskSettingsProps) {
  const update = (key: keyof RiskConfig, val: number | string) =>
    onChange({ ...settings, [key]: val });

  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-6 space-y-6">
      <h2 className="text-lg font-bold text-white font-display">Risk Settings</h2>

      {/* Symbol & Timeframe */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-slate-400 mb-1.5 font-medium">Symbol</label>
          <select
            value={settings.symbol}
            onChange={(e) => update("symbol", e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white text-sm focus:outline-none focus:border-[#00f0ff]/40"
          >
            {SYMBOLS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5 font-medium">Timeframe</label>
          <select
            value={settings.timeframe}
            onChange={(e) => update("timeframe", e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white text-sm focus:outline-none focus:border-[#00f0ff]/40"
          >
            {TIMEFRAMES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </div>

      {/* Sliders */}
      <Slider label="Max Position Size" value={settings.maxPositionSize} min={10} max={500} step={10} unit=" USDT" onChange={(v) => update("maxPositionSize", v)} />
      <Slider label="Stop Loss" value={settings.stopLossPct} min={1} max={10} step={0.5} unit="%" onChange={(v) => update("stopLossPct", v)} />
      <Slider label="Take Profit" value={settings.takeProfitPct} min={1} max={20} step={0.5} unit="%" onChange={(v) => update("takeProfitPct", v)} />
      <Slider label="Max Daily Loss" value={settings.maxDailyLoss} min={10} max={200} step={10} unit=" USDT" onChange={(v) => update("maxDailyLoss", v)} />

      {/* Max Open Positions */}
      <div>
        <label className="block text-xs text-slate-400 mb-2 font-medium">Max Open Positions</label>
        <div className="flex gap-2">
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => update("maxOpenPositions", n)}
              className={`px-5 py-2 rounded-lg text-sm font-bold transition-all ${
                settings.maxOpenPositions === n
                  ? "bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/30"
                  : "bg-white/[0.04] text-slate-400 border border-white/[0.06] hover:bg-white/[0.06]"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {/* Warnings */}
      <div className="rounded-xl bg-[#ffaa00]/5 border border-[#ffaa00]/15 p-4 space-y-2">
        <p className="text-xs text-[#ffaa00]">
          ⚠️ First 7 days: Testnet/Paper trade is MANDATORY. Live trading will be unlocked after 7 days of successful paper trading.
        </p>
        <p className="text-xs text-[#ffaa00]/70">
          Automated trading carries risk of financial loss. Only trade with funds you can afford to lose.
        </p>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition-colors"
        >
          Back
        </button>
        <button
          type="button"
          onClick={onDeploy}
          className="flex-1 px-5 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
        >
          {isPaper ? "Start Paper Trade" : "Start Bot"}
        </button>
      </div>
    </div>
  );
}
