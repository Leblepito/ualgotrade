import React from "react";

export type OHLCData = {
  open: number;
  high: number;
  low: number;
  close: number;
  change: number;
  changePercent: number;
} | null;

interface ChartControlsProps {
  symbol: string;
  interval: string;
  ohlcData: OHLCData;
  wsConnected: boolean;
}

function formatPrice(value: number): string {
  if (!Number.isFinite(value)) return "0";
  if (value >= 1000) return value.toFixed(2);
  if (value >= 1) return value.toFixed(4);
  return value.toFixed(6);
}

export const ChartControls: React.FC<ChartControlsProps> = ({ symbol, interval, ohlcData, wsConnected }) => {
  return (
    <>
      {/* WS Connection Badge */}
      <div className="absolute top-1 right-1 sm:top-2 sm:right-14 z-20 pointer-events-none">
        <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold ${
          wsConnected
            ? "bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20"
            : "bg-slate-800/50 text-slate-500 border border-slate-700/30"
        }`}>
          <span className={`h-1.5 w-1.5 rounded-full ${wsConnected ? "bg-[#00ff88] animate-pulse" : "bg-slate-600"}`} />
          {wsConnected ? "WS" : "REST"}
        </div>
      </div>

      {/* OHLC Data Display */}
      {ohlcData && (
        <div
          className="absolute top-1 left-1 sm:top-2 sm:left-2 pointer-events-none z-20 max-w-[calc(100%-0.5rem)] sm:max-w-[calc(100%-1rem)]"
          style={{ fontFamily: 'ui-monospace, SFMono-Regular, SF Mono, Menlo, Consolas, Liberation Mono, monospace' }}
        >
          <div className="flex flex-wrap items-center gap-x-1 sm:gap-x-2 text-[10px] sm:text-xs">
            <span className="text-slate-400 font-medium">{symbol}</span>
            <span className="text-slate-400">{"\u2022"}</span>
            <span className="text-slate-400">{interval}</span>
            <span className="text-slate-400 ml-1">O</span>
            <span className={ohlcData.close >= ohlcData.open ? "text-[#00ff88]" : "text-[#ff3366]"}>
              {formatPrice(ohlcData.open)}
            </span>
            <span className="text-slate-400">H</span>
            <span className={ohlcData.close >= ohlcData.open ? "text-[#00ff88]" : "text-[#ff3366]"}>
              {formatPrice(ohlcData.high)}
            </span>
            <span className="text-slate-400">L</span>
            <span className={ohlcData.close >= ohlcData.open ? "text-[#00ff88]" : "text-[#ff3366]"}>
              {formatPrice(ohlcData.low)}
            </span>
            <span className="text-slate-400">C</span>
            <span className={ohlcData.close >= ohlcData.open ? "text-[#00ff88]" : "text-[#ff3366]"}>
              {formatPrice(ohlcData.close)}
            </span>
            <span className={ohlcData.change >= 0 ? "text-[#00ff88]" : "text-[#ff3366]"}>
              {ohlcData.change >= 0 ? "+" : ""}{formatPrice(ohlcData.change)} ({(ohlcData.changePercent ?? 0) >= 0 ? "+" : ""}{(ohlcData.changePercent ?? 0).toFixed(2)}%)
            </span>
          </div>
        </div>
      )}
    </>
  );
};
