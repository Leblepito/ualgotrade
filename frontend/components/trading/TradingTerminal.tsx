"use client";

import { useState } from "react";
import {
  ChevronDown,
  TrendingUp,
  TrendingDown,
  Activity,
  BarChart2,
  ChevronUp,
  Layers,
} from "lucide-react";
import OrderBookWidget from "./OrderBookWidget";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Position {
  symbol: string;
  side: "LONG" | "SHORT";
  entry: number | null | undefined;
  current: number | null | undefined;
  pnl: number | null | undefined;
  pnlPercent: number | null | undefined;
  size: number;
  leverage: number;
  sl: number | null | undefined;
  tp: number | null | undefined;
}

interface TradingTerminalProps {
  symbol?: string;
  price?: number;
  priceChange?: number;
  priceChangePercent?: number;
  positions?: Position[];
  children?: React.ReactNode;
}

// ─── Mock Data ─────────────────────────────────────────────────────────────────

const MOCK_SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT"];

const MOCK_POSITIONS: Position[] = [
  {
    symbol: "BTCUSDT",
    side: "LONG",
    entry: 66800.0,
    current: 67432.18,
    pnl: 126.44,
    pnlPercent: 0.95,
    size: 0.02,
    leverage: 10,
    sl: 65500.0,
    tp: 69000.0,
  },
  {
    symbol: "ETHUSDT",
    side: "LONG",
    entry: 3420.5,
    current: 3512.0,
    pnl: 91.5,
    pnlPercent: 2.67,
    size: 0.5,
    leverage: 5,
    sl: 3300.0,
    tp: 3700.0,
  },
  {
    symbol: "SOLUSDT",
    side: "SHORT",
    entry: 182.4,
    current: 178.9,
    pnl: 17.5,
    pnlPercent: 1.92,
    size: 5.0,
    leverage: 3,
    sl: 190.0,
    tp: 168.0,
  },
  {
    symbol: "BNBUSDT",
    side: "SHORT",
    entry: 598.0,
    current: 612.3,
    pnl: -71.5,
    pnlPercent: -2.39,
    size: 1.0,
    leverage: 5,
    sl: 625.0,
    tp: 555.0,
  },
];

const MOCK_STATS = {
  volume24h: "2.84B",
  high24h: "68,210.00",
  low24h: "65,890.00",
};

// ─── Sub-components ─────────────────────────────────────────────────────────────

function SymbolSelectorDropdown({
  value,
  onChange,
}: {
  value: string;
  onChange: (s: string) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.08] hover:bg-white/[0.1] transition-colors"
      >
        <span className="text-sm font-bold text-white">{value}</span>
        <ChevronDown size={13} className="text-slate-400" />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 w-36 bg-slate-900 border border-white/[0.1] rounded-xl overflow-hidden z-50 shadow-2xl">
          {MOCK_SYMBOLS.map((sym) => (
            <button
              key={sym}
              onClick={() => {
                onChange(sym);
                setOpen(false);
              }}
              className={`w-full text-left px-3 py-2 text-xs hover:bg-white/[0.06] transition-colors ${
                sym === value ? "text-[#00f0ff]" : "text-slate-300"
              }`}
            >
              {sym}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-start">
      <span className="text-[10px] text-slate-500">{label}</span>
      <span className="text-xs font-mono text-slate-300 tabular-nums">{value}</span>
    </div>
  );
}

function PositionRow({
  pos,
  onClose,
}: {
  pos: Position;
  onClose: (sym: string) => void;
}) {
  const pnlPos = (pos.pnl ?? 0) >= 0;

  return (
    <tr className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors">
      <td className="px-3 py-2 text-xs font-mono text-white whitespace-nowrap">{pos.symbol}</td>
      <td className="px-3 py-2">
        <span
          className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold border"
          style={
            pos.side === "LONG"
              ? {
                  color: "#00ff88",
                  backgroundColor: "rgba(0,255,136,0.1)",
                  borderColor: "rgba(0,255,136,0.25)",
                }
              : {
                  color: "#ff3366",
                  backgroundColor: "rgba(255,51,102,0.1)",
                  borderColor: "rgba(255,51,102,0.25)",
                }
          }
        >
          {pos.side === "LONG" ? <TrendingUp size={9} /> : <TrendingDown size={9} />}
          {pos.side}
        </span>
      </td>
      <td className="px-3 py-2 text-xs font-mono text-slate-300 text-right tabular-nums">
        {pos.size}
      </td>
      <td className="px-3 py-2 text-xs font-mono text-right tabular-nums">
        <span className="text-[#ffaa00]">{pos.leverage}x</span>
      </td>
      <td className="px-3 py-2 text-xs font-mono text-slate-300 text-right tabular-nums">
        {(pos.entry ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
      </td>
      <td className="px-3 py-2 text-xs font-mono text-right tabular-nums">
        <span className="text-white">
          {(pos.current ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
        </span>
      </td>
      <td className="px-3 py-2 text-right">
        <div className="flex flex-col items-end">
          <span
            className="text-xs font-mono tabular-nums font-semibold"
            style={{ color: pnlPos ? "#00ff88" : "#ff3366" }}
          >
            {pnlPos ? "+" : ""}${(pos.pnl ?? 0).toFixed(2)}
          </span>
          <span
            className="text-[10px] font-mono tabular-nums"
            style={{ color: pnlPos ? "#00ff88" : "#ff3366" }}
          >
            {pnlPos ? "+" : ""}
            {(pos.pnlPercent ?? 0).toFixed(2)}%
          </span>
        </div>
      </td>
      <td className="px-3 py-2 text-xs font-mono text-right tabular-nums">
        <span style={{ color: "#ff3366" }}>
          {(pos.sl ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
        </span>
      </td>
      <td className="px-3 py-2 text-xs font-mono text-right tabular-nums">
        <span style={{ color: "#00ff88" }}>
          {(pos.tp ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
        </span>
      </td>
      <td className="px-3 py-2 text-right">
        <button
          onClick={() => onClose(pos.symbol)}
          className="px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors hover:opacity-80"
          style={{
            color: "#ff3366",
            borderColor: "rgba(255,51,102,0.3)",
            backgroundColor: "rgba(255,51,102,0.1)",
          }}
        >
          Close
        </button>
      </td>
    </tr>
  );
}

function OrderEntryPanel({ symbol: _symbol, side, onSideChange }: {
  symbol: string;
  side: "buy" | "sell";
  onSideChange: (s: "buy" | "sell") => void;
}) {
  const [price, setPrice] = useState("67432.18");
  const [amount, setAmount] = useState("0.001");
  const leverage = 10;

  const isBuy = side === "buy";
  const btnColor = isBuy ? "#00ff88" : "#ff3366";
  const btnBg = isBuy
    ? "rgba(0,255,136,0.15)"
    : "rgba(255,51,102,0.15)";
  const btnBorder = isBuy
    ? "rgba(0,255,136,0.3)"
    : "rgba(255,51,102,0.3)";

  const total = parseFloat(price.replace(",", "") || "0") * parseFloat(amount || "0");

  return (
    <div className="p-3 border-t border-white/[0.06] space-y-2">
      {/* Buy / Sell tabs */}
      <div className="flex rounded-lg overflow-hidden border border-white/[0.08]">
        <button
          onClick={() => onSideChange("buy")}
          className="flex-1 py-1.5 text-xs font-semibold transition-colors"
          style={
            isBuy
              ? { backgroundColor: "rgba(0,255,136,0.15)", color: "#00ff88" }
              : { color: "#475569" }
          }
        >
          Buy
        </button>
        <button
          onClick={() => onSideChange("sell")}
          className="flex-1 py-1.5 text-xs font-semibold transition-colors"
          style={
            !isBuy
              ? { backgroundColor: "rgba(255,51,102,0.15)", color: "#ff3366" }
              : { color: "#475569" }
          }
        >
          Sell
        </button>
      </div>

      {/* Price input */}
      <div className="space-y-1">
        <label className="text-[10px] text-slate-500">Price (USDT)</label>
        <input
          type="text"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-2 py-1.5 text-xs font-mono text-white placeholder-slate-600 focus:outline-none focus:border-[#00f0ff]/40 transition-colors"
          placeholder="0.00"
        />
      </div>

      {/* Amount input */}
      <div className="space-y-1">
        <label className="text-[10px] text-slate-500">Amount (BTC)</label>
        <input
          type="text"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-2 py-1.5 text-xs font-mono text-white placeholder-slate-600 focus:outline-none focus:border-[#00f0ff]/40 transition-colors"
          placeholder="0.000"
        />
      </div>

      {/* Leverage + Total row */}
      <div className="flex justify-between text-[10px]">
        <span className="text-slate-500">
          Leverage:{" "}
          <span className="font-mono" style={{ color: "#ffaa00" }}>
            {leverage}x
          </span>
        </span>
        <span className="text-slate-500">
          Total:{" "}
          <span className="font-mono text-slate-300">
            ${isNaN(total) ? "0.00" : total.toFixed(2)}
          </span>
        </span>
      </div>

      {/* Place order button */}
      <button
        className="w-full py-2 rounded-xl text-xs font-bold transition-opacity hover:opacity-80 border"
        style={{
          color: btnColor,
          backgroundColor: btnBg,
          borderColor: btnBorder,
        }}
      >
        {isBuy ? "Place Buy Order" : "Place Sell Order"}
      </button>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────────

export default function TradingTerminal({
  symbol: propSymbol,
  price = 67432.18,
  priceChange = 1234.56,
  priceChangePercent = 1.87,
  positions: propPositions,
  children,
}: TradingTerminalProps) {
  const [symbol, setSymbol] = useState(propSymbol ?? "BTCUSDT");
  const [positions, setPositions] = useState<Position[]>(propPositions ?? MOCK_POSITIONS);
  const [orderSide, setOrderSide] = useState<"buy" | "sell">("buy");
  const [positionsExpanded, setPositionsExpanded] = useState(true);

  const priceUp = (priceChangePercent ?? 0) >= 0;

  const handleClosePosition = (sym: string) => {
    setPositions((prev) => prev.filter((p) => p.symbol !== sym));
  };

  const totalPnl = positions.reduce((acc, p) => acc + (p.pnl ?? 0), 0);
  const totalPnlPos = totalPnl >= 0;

  return (
    <div className="flex flex-col bg-white/[0.02] border border-white/[0.06] rounded-xl overflow-hidden w-full">
      {/* ── Header ── */}
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-white/[0.06] bg-white/[0.02]">
        {/* Symbol selector */}
        <SymbolSelectorDropdown value={symbol} onChange={setSymbol} />

        {/* Price */}
        <div className="flex items-baseline gap-2">
          <span className="text-xl font-bold text-white font-mono tabular-nums">
            $
            {price.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </span>
          <span
            className="flex items-center gap-0.5 text-sm font-mono tabular-nums"
            style={{ color: priceUp ? "#00ff88" : "#ff3366" }}
          >
            {priceUp ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {priceUp ? "+" : ""}${Math.abs(priceChange ?? 0).toFixed(2)} ({priceUp ? "+" : ""}
            {(priceChangePercent ?? 0).toFixed(2)}%)
          </span>
        </div>

        {/* 24h stats */}
        <div className="flex items-center gap-4 ml-auto flex-wrap">
          <StatChip label="24h Vol" value={MOCK_STATS.volume24h} />
          <StatChip label="24h High" value={`$${MOCK_STATS.high24h}`} />
          <StatChip label="24h Low" value={`$${MOCK_STATS.low24h}`} />
        </div>
      </div>

      {/* ── Main split panel ── */}
      <div className="flex flex-col lg:flex-row min-h-0">
        {/* Chart area (~65%) */}
        <div className="flex-1 lg:w-[65%] border-b lg:border-b-0 lg:border-r border-white/[0.06]">
          {children ? (
            <div className="w-full h-full min-h-[400px]">{children}</div>
          ) : (
            <div className="flex flex-col items-center justify-center h-[400px] gap-3">
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-dashed border-white/[0.12]">
                <BarChart2 size={36} className="text-slate-400" />
              </div>
              <div className="text-center">
                <p className="text-sm text-slate-500">Chart Area</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Pass <code className="text-slate-500">children</code> to render a chart
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right panel: Order book + Order entry (~35%) */}
        <div className="flex flex-col lg:w-[35%] min-w-0">
          {/* Order book — grows to fill available space */}
          <div className="flex-1 min-h-0 overflow-hidden">
            <OrderBookWidget
              symbol={symbol}
              lastPrice={price}
              priceChange={priceChangePercent}
            />
          </div>
          {/* Order entry form */}
          <OrderEntryPanel
            symbol={symbol}
            side={orderSide}
            onSideChange={setOrderSide}
          />
        </div>
      </div>

      {/* ── Positions panel ── */}
      <div className="border-t border-white/[0.06]">
        {/* Positions header */}
        <button
          onClick={() => setPositionsExpanded((e) => !e)}
          className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-white/[0.02] transition-colors"
        >
          <div className="flex items-center gap-2">
            <Layers size={14} className="text-slate-400" />
            <span className="text-xs font-semibold text-slate-300">
              Open Positions
            </span>
            <span className="px-1.5 py-0.5 rounded-md text-[10px] bg-white/[0.06] text-slate-400 border border-white/[0.06]">
              {positions.length}
            </span>
            {/* Total PnL summary */}
            <span
              className="text-[11px] font-mono font-semibold ml-1 tabular-nums"
              style={{ color: totalPnlPos ? "#00ff88" : "#ff3366" }}
            >
              {totalPnlPos ? "+" : ""}${(totalPnl ?? 0).toFixed(2)} unrealized
            </span>
          </div>
          <div className="flex items-center gap-1 text-slate-500">
            <Activity size={12} />
            {positionsExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </div>
        </button>

        {positionsExpanded && (
          <>
            {positions.length === 0 ? (
              <div className="flex items-center justify-center py-8 text-slate-400 text-sm">
                No open positions
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px]">
                  <thead>
                    <tr className="border-b border-white/[0.04]">
                      {[
                        "Symbol",
                        "Side",
                        "Size",
                        "Lev.",
                        "Entry",
                        "Current",
                        "PnL",
                        "SL",
                        "TP",
                        "",
                      ].map((h) => (
                        <th
                          key={h}
                          className="px-3 py-1.5 text-[10px] font-medium text-slate-500 text-right first:text-left"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {positions.map((pos) => (
                      <PositionRow
                        key={`${pos.symbol}-${pos.side}`}
                        pos={pos}
                        onClose={handleClosePosition}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
