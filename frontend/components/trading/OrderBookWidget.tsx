"use client";

import { useState, useMemo } from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface OrderBookLevel {
  price: number;
  quantity: number;
  total: number;
}

interface OrderBookWidgetProps {
  symbol?: string;
  bids?: OrderBookLevel[];
  asks?: OrderBookLevel[];
  lastPrice?: number;
  priceChange?: number;
  spread?: number;
}

// ─── Mock Data ─────────────────────────────────────────────────────────────────

function generateMockOrderBook(midPrice: number, groupSize: number): {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
} {
  const bids: OrderBookLevel[] = [];
  const asks: OrderBookLevel[] = [];
  const tickSpread = groupSize;

  let bidTotal = 0;
  let askTotal = 0;

  // Generate bids (below mid price)
  for (let i = 0; i < 12; i++) {
    const price = parseFloat((midPrice - groupSize * 0.5 - tickSpread * i).toFixed(2));
    const qty = parseFloat((0.2 + Math.random() * 3.8).toFixed(3));
    bidTotal += qty;
    bids.push({ price, quantity: qty, total: parseFloat(bidTotal.toFixed(3)) });
  }

  // Generate asks (above mid price)
  for (let i = 0; i < 12; i++) {
    const price = parseFloat((midPrice + groupSize * 0.5 + tickSpread * i).toFixed(2));
    const qty = parseFloat((0.2 + Math.random() * 3.8).toFixed(3));
    askTotal += qty;
    asks.push({ price, quantity: qty, total: parseFloat(askTotal.toFixed(3)) });
  }

  // Sort: asks low→high, bids high→low
  asks.sort((a, b) => a.price - b.price);
  bids.sort((a, b) => b.price - a.price);

  return { bids, asks };
}

// ─── Constants ─────────────────────────────────────────────────────────────────

const GROUP_SIZES = [0.01, 0.1, 1, 10] as const;
const MOCK_LAST_PRICE = 67432.18;
const MOCK_PRICE_CHANGE = 1.87;

// ─── Sub-components ─────────────────────────────────────────────────────────────

function OrderRow({
  level,
  maxTotal,
  side,
}: {
  level: OrderBookLevel;
  maxTotal: number;
  side: "bid" | "ask";
}) {
  const barWidth = maxTotal > 0 ? (level.total / maxTotal) * 100 : 0;
  const priceColor = side === "bid" ? "#00ff88" : "#ff3366";
  const barColor = side === "bid" ? "rgba(0,255,136,0.12)" : "rgba(255,51,102,0.12)";

  return (
    <div className="relative flex items-center h-[22px] text-xs font-mono overflow-hidden">
      {/* Depth bar growing from right */}
      <div
        className="absolute right-0 top-0 h-full"
        style={{
          width: `${barWidth}%`,
          backgroundColor: barColor,
          transition: "width 0.2s ease",
        }}
      />
      {/* Price */}
      <span
        className="relative z-10 w-[38%] pl-2 tabular-nums"
        style={{ color: priceColor }}
      >
        {level.price.toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      </span>
      {/* Quantity */}
      <span className="relative z-10 w-[30%] text-right tabular-nums text-slate-300">
        {level.quantity.toFixed(3)}
      </span>
      {/* Total */}
      <span className="relative z-10 w-[32%] pr-2 text-right tabular-nums text-slate-400">
        {level.total.toFixed(3)}
      </span>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────────

export default function OrderBookWidget({
  symbol = "BTCUSDT",
  bids: propBids,
  asks: propAsks,
  lastPrice = MOCK_LAST_PRICE,
  priceChange = MOCK_PRICE_CHANGE,
  spread: propSpread,
}: OrderBookWidgetProps) {
  const [groupSize, setGroupSize] = useState<number>(1);

  const { bids: mockBids, asks: mockAsks } = useMemo(
    () => generateMockOrderBook(lastPrice, groupSize),
    [lastPrice, groupSize]
  );

  const bids = propBids ?? mockBids;
  const asks = propAsks ?? mockAsks;

  const displayBids = bids.slice(0, 10);
  const displayAsks = asks.slice(0, 10);

  // Asks displayed low→high in the visual, but rendered so lowest ask is closest to spread
  // We reverse for rendering so the cheapest ask is at the bottom (nearest spread)
  const reversedAsks = [...displayAsks].reverse();

  const maxBidTotal = displayBids.length > 0 ? displayBids[displayBids.length - 1].total : 1;
  const maxAskTotal = displayAsks.length > 0 ? displayAsks[displayAsks.length - 1].total : 1;

  const bestBid = displayBids[0]?.price ?? 0;
  const bestAsk = displayAsks[0]?.price ?? 0;
  const spread = propSpread ?? parseFloat((bestAsk - bestBid).toFixed(2));
  const spreadPct = bestBid > 0 ? ((spread / bestBid) * 100).toFixed(3) : "0.000";

  const priceUp = priceChange >= 0;

  return (
    <div className="flex flex-col bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/[0.06]">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-white">Order Book</span>
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/[0.06] text-[#00f0ff] border border-[#00f0ff]/20">
            {symbol}
          </span>
        </div>
        {/* Group size selector */}
        <div className="flex items-center gap-0.5">
          {GROUP_SIZES.map((size) => (
            <button
              key={size}
              onClick={() => setGroupSize(size)}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition-colors ${
                groupSize === size
                  ? "bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/30"
                  : "text-slate-500 hover:text-slate-300 hover:bg-white/[0.04]"
              }`}
            >
              {size}
            </button>
          ))}
        </div>
      </div>

      {/* Column headers */}
      <div className="flex text-[10px] text-slate-500 font-medium px-0 py-1 border-b border-white/[0.04]">
        <span className="w-[38%] pl-2">Price (USDT)</span>
        <span className="w-[30%] text-right">Qty (BTC)</span>
        <span className="w-[32%] pr-2 text-right">Total</span>
      </div>

      {/* Asks — reversed so lowest ask is closest to spread */}
      <div className="flex flex-col">
        {reversedAsks.map((ask, i) => (
          <OrderRow key={`ask-${i}`} level={ask} maxTotal={maxAskTotal} side="ask" />
        ))}
      </div>

      {/* Last price + Spread row */}
      <div className="flex items-center justify-between px-3 py-1.5 my-0.5 bg-[#00f0ff]/[0.08] border-y border-[#00f0ff]/20">
        <div className="flex items-center gap-1.5">
          {priceUp ? (
            <TrendingUp size={13} style={{ color: "#00ff88" }} />
          ) : (
            <TrendingDown size={13} style={{ color: "#ff3366" }} />
          )}
          <span
            className="text-sm font-bold font-mono tabular-nums"
            style={{ color: priceUp ? "#00ff88" : "#ff3366" }}
          >
            {lastPrice.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </span>
        </div>
        <div className="flex items-center gap-1 text-[10px]">
          <Minus size={10} className="text-[#00f0ff]" />
          <span className="text-[#00f0ff] font-mono tabular-nums">
            {spread.toFixed(2)}
          </span>
          <span className="text-slate-500">({spreadPct}%)</span>
        </div>
      </div>

      {/* Bids */}
      <div className="flex flex-col">
        {displayBids.map((bid, i) => (
          <OrderRow key={`bid-${i}`} level={bid} maxTotal={maxBidTotal} side="bid" />
        ))}
      </div>

      {/* Footer stats */}
      <div className="flex items-center justify-between px-3 py-2 mt-auto border-t border-white/[0.04]">
        <div className="flex gap-3">
          <span className="text-[10px] text-slate-500">
            Best Bid:{" "}
            <span className="font-mono" style={{ color: "#00ff88" }}>
              {bestBid.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </span>
          </span>
          <span className="text-[10px] text-slate-500">
            Best Ask:{" "}
            <span className="font-mono" style={{ color: "#ff3366" }}>
              {bestAsk.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </span>
          </span>
        </div>
        <span
          className="text-[10px] font-mono"
          style={{ color: priceUp ? "#00ff88" : "#ff3366" }}
        >
          {priceUp ? "+" : ""}
          {priceChange.toFixed(2)}%
        </span>
      </div>
    </div>
  );
}
