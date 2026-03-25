"use client";

import { useEffect, useRef } from "react";
import { ScrollReveal } from "@/components/shared/ScrollReveal";
import {
  TrendingUp,
  TrendingDown,
  Bot,
  ShieldCheck,
  Activity,
  Crosshair,
} from "lucide-react";

/* ─── Mock candle data ───────────────────────────────── */
interface Candle {
  open: number;
  close: number;
  high: number;
  low: number;
  volume: number;
}

const CANDLES: Candle[] = [
  { open: 42, close: 56, high: 62, low: 38, volume: 0.6 },
  { open: 56, close: 48, high: 60, low: 44, volume: 0.4 },
  { open: 48, close: 62, high: 68, low: 46, volume: 0.8 },
  { open: 62, close: 58, high: 66, low: 54, volume: 0.3 },
  { open: 58, close: 70, high: 74, low: 56, volume: 0.7 },
  { open: 70, close: 64, high: 76, low: 60, volume: 0.5 },
  { open: 64, close: 72, high: 78, low: 62, volume: 0.6 },
  { open: 72, close: 80, high: 84, low: 68, volume: 0.9 },
  { open: 80, close: 74, high: 86, low: 70, volume: 0.4 },
  { open: 74, close: 82, high: 88, low: 72, volume: 0.7 },
  { open: 82, close: 76, high: 86, low: 72, volume: 0.3 },
  { open: 76, close: 84, high: 90, low: 74, volume: 0.8 },
  { open: 84, close: 78, high: 88, low: 74, volume: 0.5 },
  { open: 78, close: 88, high: 94, low: 76, volume: 0.9 },
  { open: 88, close: 82, high: 92, low: 78, volume: 0.4 },
  { open: 82, close: 90, high: 96, low: 80, volume: 0.7 },
  { open: 90, close: 86, high: 94, low: 82, volume: 0.3 },
  { open: 86, close: 94, high: 100, low: 84, volume: 0.8 },
  { open: 94, close: 88, high: 98, low: 84, volume: 0.5 },
  { open: 88, close: 96, high: 102, low: 86, volume: 0.9 },
];

const POSITIONS = [
  {
    symbol: "BTCUSDT",
    side: "LONG" as const,
    entry: "65,200",
    pnl: "+$432.80",
    pnlPositive: true,
    sl: "64,100",
    tp: "68,500",
  },
  {
    symbol: "ETHUSDT",
    side: "SHORT" as const,
    entry: "3,450",
    pnl: "-$28.15",
    pnlPositive: false,
    sl: "3,520",
    tp: "3,200",
  },
  {
    symbol: "SOLUSDT",
    side: "LONG" as const,
    entry: "142.50",
    pnl: "+$87.40",
    pnlPositive: true,
    sl: "138.00",
    tp: "155.00",
  },
];

/* ─── Scan line animation ────────────────────────────── */
function ScanLine() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl z-[5]">
      <div
        className="absolute left-0 right-0 h-[1px] opacity-[0.04]"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, #00f0ff 30%, #00f0ff 70%, transparent 100%)",
          animation: "scanline 4s linear infinite",
        }}
      />
      <style>{`
        @keyframes scanline {
          0% { top: -1px; }
          100% { top: 100%; }
        }
      `}</style>
    </div>
  );
}

/* ─── AI Signal floating badge ───────────────────────── */
function AISignalBadge() {
  return (
    <div className="absolute top-4 right-4 z-10">
      <div className="relative">
        {/* Pulse rings */}
        <div className="absolute -inset-1 rounded-xl bg-[#00ff88]/20 animate-ping opacity-30" />
        <div className="absolute -inset-0.5 rounded-xl bg-[#00ff88]/10 animate-pulse" />

        <div className="relative flex items-center gap-2 px-3 py-2 rounded-xl bg-[#00ff88]/[0.08] border border-[#00ff88]/20 backdrop-blur-sm">
          <Bot className="w-3.5 h-3.5 text-[#00ff88]" />
          <span className="text-[10px] font-bold text-[#00ff88] tracking-wide uppercase">
            AI Signal
          </span>
          <span className="text-[10px] font-mono text-white/80">
            BUY BTC
          </span>
          <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-[#00ff88]/15 text-[#00ff88] font-bold">
            87%
          </span>
        </div>
      </div>
    </div>
  );
}

/* ─── Candlestick chart SVG ──────────────────────────── */
function CandlestickChart() {
  const width = 560;
  const height = 220;
  const padding = { top: 10, right: 10, bottom: 40, left: 10 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const allValues = CANDLES.flatMap((c) => [c.high, c.low]);
  const minVal = Math.min(...allValues);
  const maxVal = Math.max(...allValues);
  const range = maxVal - minVal || 1;

  const yScale = (v: number) =>
    padding.top + chartH - ((v - minVal) / range) * chartH;

  const candleWidth = chartW / CANDLES.length;
  const bodyWidth = candleWidth * 0.55;
  const supportLevel = 52;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id="bullGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#00ff88" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#00ff88" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id="bearGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff3366" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ff3366" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id="volBullGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#00ff88" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#00ff88" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id="volBearGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff3366" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#ff3366" stopOpacity="0.05" />
        </linearGradient>
        {/* Glow filter */}
        <filter id="glowGreen" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Grid lines */}
      {[0.2, 0.4, 0.6, 0.8].map((ratio) => {
        const y = padding.top + chartH * ratio;
        return (
          <line
            key={ratio}
            x1={padding.left}
            y1={y}
            x2={width - padding.right}
            y2={y}
            stroke="white"
            strokeOpacity="0.03"
            strokeWidth="0.5"
          />
        );
      })}

      {/* Support/Resistance level */}
      <line
        x1={padding.left}
        y1={yScale(supportLevel)}
        x2={width - padding.right}
        y2={yScale(supportLevel)}
        stroke="#ffaa00"
        strokeOpacity="0.4"
        strokeWidth="0.8"
        strokeDasharray="6 4"
      />
      <rect
        x={width - padding.right - 72}
        y={yScale(supportLevel) - 9}
        width="68"
        height="18"
        rx="4"
        fill="#ffaa00"
        fillOpacity="0.12"
        stroke="#ffaa00"
        strokeOpacity="0.3"
        strokeWidth="0.5"
      />
      <text
        x={width - padding.right - 38}
        y={yScale(supportLevel) + 4}
        textAnchor="middle"
        fill="#ffaa00"
        fontSize="8"
        fontFamily="monospace"
        opacity="0.8"
      >
        S/R 65,200
      </text>

      {/* Candle bodies + wicks */}
      {CANDLES.map((candle, i) => {
        const isBullish = candle.close >= candle.open;
        const x = padding.left + i * candleWidth + candleWidth / 2;
        const bodyTop = yScale(Math.max(candle.open, candle.close));
        const bodyBottom = yScale(Math.min(candle.open, candle.close));
        const bodyH = Math.max(bodyBottom - bodyTop, 1);

        return (
          <g key={i}>
            {/* Wick */}
            <line
              x1={x}
              y1={yScale(candle.high)}
              x2={x}
              y2={yScale(candle.low)}
              stroke={isBullish ? "#00ff88" : "#ff3366"}
              strokeWidth="1"
              strokeOpacity="0.6"
            />
            {/* Body */}
            <rect
              x={x - bodyWidth / 2}
              y={bodyTop}
              width={bodyWidth}
              height={bodyH}
              fill={isBullish ? "url(#bullGrad)" : "url(#bearGrad)"}
              rx="1"
            />
          </g>
        );
      })}

      {/* Volume bars */}
      {CANDLES.map((candle, i) => {
        const isBullish = candle.close >= candle.open;
        const x = padding.left + i * candleWidth + candleWidth / 2;
        const volH = candle.volume * 28;
        const volY = height - padding.bottom + 4;

        return (
          <rect
            key={`vol-${i}`}
            x={x - bodyWidth / 2}
            y={volY - volH}
            width={bodyWidth}
            height={volH}
            fill={isBullish ? "url(#volBullGrad)" : "url(#volBearGrad)"}
            rx="0.5"
          />
        );
      })}
    </svg>
  );
}

/* ─── Order Panel ────────────────────────────────────── */
function OrderPanel() {
  return (
    <div className="flex flex-col gap-3">
      {/* Buy/Sell tabs */}
      <div className="flex rounded-lg overflow-hidden border border-white/[0.06]">
        <button className="flex-1 py-2 text-xs font-bold bg-[#00ff88]/[0.12] text-[#00ff88] border-r border-white/[0.06] tracking-wide">
          BUY
        </button>
        <button className="flex-1 py-2 text-xs font-bold bg-white/[0.02] text-white/30 tracking-wide">
          SELL
        </button>
      </div>

      {/* Mock inputs */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.02] border border-white/[0.05]">
          <span className="text-[10px] text-white/30 uppercase tracking-wider">
            Price
          </span>
          <span className="text-xs font-mono text-white/70">67,432.18</span>
        </div>
        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.02] border border-white/[0.05]">
          <span className="text-[10px] text-white/30 uppercase tracking-wider">
            Amount
          </span>
          <span className="text-xs font-mono text-white/70">0.0250 BTC</span>
        </div>
        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.02] border border-white/[0.05]">
          <span className="text-[10px] text-white/30 uppercase tracking-wider">
            Total
          </span>
          <span className="text-xs font-mono text-white/70">$1,685.80</span>
        </div>
      </div>

      {/* Place order button */}
      <button className="w-full py-2.5 rounded-xl text-xs font-bold text-black bg-gradient-to-r from-[#00ff88] to-[#00cc66] shadow-lg shadow-[#00ff88]/10 tracking-wide cursor-default">
        Place Buy Order
      </button>

      {/* Risk info */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-3 h-3 text-[#00f0ff]/50" />
          <span className="text-[9px] text-white/30 font-mono">
            Risk: 1.5%
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Crosshair className="w-3 h-3 text-[#ffaa00]/50" />
          <span className="text-[9px] text-white/30 font-mono">R:R 1:2.5</span>
        </div>
      </div>
    </div>
  );
}

/* ─── Positions table ────────────────────────────────── */
function PositionsList() {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-white/[0.05]">
            {["Symbol", "Side", "Entry", "PnL", "SL", "TP"].map((h) => (
              <th
                key={h}
                className="pb-2 px-2 text-[9px] font-semibold text-white/20 uppercase tracking-[0.15em]"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {POSITIONS.map((pos) => (
            <tr
              key={pos.symbol}
              className="border-b border-white/[0.03] last:border-0"
            >
              <td className="py-2 px-2 text-[11px] font-mono font-medium text-white/80">
                {pos.symbol}
              </td>
              <td className="py-2 px-2">
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                    pos.side === "LONG"
                      ? "bg-[#00ff88]/10 text-[#00ff88]"
                      : "bg-[#ff3366]/10 text-[#ff3366]"
                  }`}
                >
                  {pos.side}
                </span>
              </td>
              <td className="py-2 px-2 text-[11px] font-mono text-white/50">
                {pos.entry}
              </td>
              <td
                className={`py-2 px-2 text-[11px] font-mono font-medium ${
                  pos.pnlPositive ? "text-[#00ff88]" : "text-[#ff3366]"
                }`}
              >
                {pos.pnl}
              </td>
              <td className="py-2 px-2 text-[11px] font-mono text-[#ff3366]/50">
                {pos.sl}
              </td>
              <td className="py-2 px-2 text-[11px] font-mono text-[#00ff88]/50">
                {pos.tp}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ─── Floating particles canvas ──────────────────────── */
function FloatingParticles() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let particles: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      opacity: number;
    }[] = [];

    function resize() {
      if (!canvas) return;
      canvas.width = canvas.offsetWidth * devicePixelRatio;
      canvas.height = canvas.offsetHeight * devicePixelRatio;
      ctx!.scale(devicePixelRatio, devicePixelRatio);
    }

    function init() {
      if (!canvas) return;
      particles = Array.from({ length: 30 }, () => ({
        x: Math.random() * canvas.offsetWidth,
        y: Math.random() * canvas.offsetHeight,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        r: Math.random() * 1.5 + 0.5,
        opacity: Math.random() * 0.3 + 0.05,
      }));
    }

    function draw() {
      if (!canvas || !ctx) return;
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 240, 255, ${p.opacity})`;
        ctx.fill();
      }

      animId = requestAnimationFrame(draw);
    }

    resize();
    init();
    draw();

    window.addEventListener("resize", () => {
      resize();
      init();
    });

    return () => {
      cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-[4]"
    />
  );
}

/* ═══════════════════════════════════════════════════════
   DashboardPreview — Main export
   ═══════════════════════════════════════════════════════ */

export function DashboardPreview() {
  return (
    <section className="py-24 px-4 overflow-hidden">
      <div className="mx-auto max-w-6xl">
        {/* Section header */}
        <ScrollReveal>
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-4 uppercase tracking-[0.2em]">
              <Activity className="w-3 h-3" />
              Live Dashboard
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold text-white/90 tracking-tight">
              Professional Trading Dashboard
            </h2>
            <p className="text-slate-400 mt-3 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
              AI-powered analysis, real-time signals, and institutional-grade
              execution — all in one interface built for serious traders.
            </p>
          </div>
        </ScrollReveal>

        {/* Dashboard frame */}
        <ScrollReveal delay={150}>
          <div className="relative group">
            {/* Outer glow */}
            <div className="absolute -inset-[1px] rounded-2xl bg-gradient-to-b from-[#00f0ff]/20 via-[#00f0ff]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 blur-sm" />
            <div className="absolute -inset-px rounded-2xl bg-gradient-to-b from-[#00f0ff]/10 via-transparent to-transparent" />

            {/* Shadow underneath */}
            <div className="absolute -bottom-8 left-[10%] right-[10%] h-16 bg-[#00f0ff]/[0.04] blur-2xl rounded-full" />

            {/* Main container — 3D perspective */}
            <div
              className="relative rounded-2xl border border-white/[0.08] overflow-hidden"
              style={{
                background:
                  "linear-gradient(180deg, rgba(15,23,42,0.95) 0%, rgba(2,6,23,0.98) 100%)",
                transform: "perspective(2000px) rotateX(2deg)",
                transformOrigin: "center bottom",
              }}
            >
              {/* Particles & scan line */}
              <FloatingParticles />
              <ScanLine />

              {/* Browser chrome / title bar */}
              <div className="relative z-10 flex items-center gap-3 px-5 py-3 border-b border-white/[0.06] bg-white/[0.02]">
                {/* Window dots */}
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
                  <div className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
                  <div className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
                </div>
                {/* URL bar mock */}
                <div className="flex-1 flex justify-center">
                  <div className="flex items-center gap-2 px-4 py-1 rounded-lg bg-white/[0.03] border border-white/[0.05] max-w-xs w-full">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#00ff88]/40" />
                    <span className="text-[10px] text-white/25 font-mono">
                      app.u2algo.com/dashboard
                    </span>
                  </div>
                </div>
                {/* Right side status */}
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#00ff88] animate-pulse" />
                  <span className="text-[9px] text-white/20 font-mono">
                    LIVE
                  </span>
                </div>
              </div>

              {/* Dashboard content */}
              <div className="relative z-10 p-4 sm:p-5">
                {/* AI Signal Badge — overlay */}
                <AISignalBadge />

                {/* Main layout: chart + order panel */}
                <div className="flex flex-col lg:flex-row gap-4">
                  {/* ── Chart area (left ~60%) ── */}
                  <div className="lg:w-[62%] flex flex-col gap-3">
                    {/* Chart header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center">
                            <span className="text-[7px] font-black text-white">
                              B
                            </span>
                          </div>
                          <span className="text-sm font-bold text-white tracking-tight">
                            BTCUSDT
                          </span>
                        </div>
                        <span className="text-sm font-mono font-bold text-[#00ff88]">
                          $67,432.18
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#00ff88]/10 text-[#00ff88]">
                          <TrendingUp className="w-2.5 h-2.5 inline mr-0.5 -mt-px" />
                          +2.34%
                        </span>
                      </div>
                      <div className="hidden sm:flex items-center gap-2">
                        {["1m", "5m", "15m", "1H", "4H", "1D"].map((tf) => (
                          <button
                            key={tf}
                            className={`px-2 py-0.5 rounded text-[9px] font-mono ${
                              tf === "4H"
                                ? "bg-[#00f0ff]/10 text-[#00f0ff] font-bold"
                                : "text-white/20 hover:text-white/40"
                            } cursor-default`}
                          >
                            {tf}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Chart container */}
                    <div className="rounded-xl bg-white/[0.02] border border-white/[0.05] p-3 overflow-hidden">
                      <CandlestickChart />
                    </div>

                    {/* Indicator badges */}
                    <div className="flex flex-wrap gap-2">
                      {[
                        {
                          label: "RSI(14)",
                          value: "58.4",
                          color: "text-[#00f0ff]",
                        },
                        {
                          label: "MACD",
                          value: "Bullish",
                          color: "text-[#00ff88]",
                        },
                        {
                          label: "BB",
                          value: "Mid-band",
                          color: "text-[#ffaa00]",
                        },
                        {
                          label: "Vol",
                          value: "1.2B",
                          color: "text-white/50",
                        },
                      ].map((ind) => (
                        <div
                          key={ind.label}
                          className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/[0.02] border border-white/[0.04]"
                        >
                          <span className="text-[8px] text-white/25 uppercase tracking-wider font-semibold">
                            {ind.label}
                          </span>
                          <span
                            className={`text-[10px] font-mono font-medium ${ind.color}`}
                          >
                            {ind.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* ── Order panel (right ~38%) ── */}
                  <div className="lg:w-[38%] flex flex-col gap-4">
                    {/* Order card */}
                    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold text-white/70 tracking-wide">
                          Place Order
                        </span>
                        <span className="text-[9px] px-2 py-0.5 rounded-full bg-[#00f0ff]/10 text-[#00f0ff] font-mono">
                          Spot
                        </span>
                      </div>
                      <OrderPanel />
                    </div>

                    {/* Mini stats */}
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        {
                          label: "Win Rate",
                          value: "73.2%",
                          color: "text-[#00ff88]",
                          icon: TrendingUp,
                        },
                        {
                          label: "Profit Factor",
                          value: "2.41",
                          color: "text-[#00f0ff]",
                          icon: Activity,
                        },
                        {
                          label: "Avg. RR",
                          value: "1:2.8",
                          color: "text-[#ffaa00]",
                          icon: Crosshair,
                        },
                        {
                          label: "Max DD",
                          value: "-4.2%",
                          color: "text-[#ff3366]",
                          icon: TrendingDown,
                        },
                      ].map((stat) => (
                        <div
                          key={stat.label}
                          className="rounded-xl bg-white/[0.02] border border-white/[0.04] p-3 flex flex-col gap-1"
                        >
                          <div className="flex items-center gap-1.5">
                            <stat.icon className="w-2.5 h-2.5 text-white/15" />
                            <span className="text-[8px] text-white/20 uppercase tracking-wider font-semibold">
                              {stat.label}
                            </span>
                          </div>
                          <span
                            className={`text-sm font-mono font-bold ${stat.color}`}
                          >
                            {stat.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* ── Positions table (bottom) ── */}
                <div className="mt-4 rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white/70 tracking-wide">
                        Open Positions
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-white/[0.06] text-white/30 font-mono">
                        3
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#00ff88]" />
                      <span className="text-[9px] text-white/25 font-mono">
                        Synced
                      </span>
                    </div>
                  </div>
                  <PositionsList />
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>

        {/* Bottom CTA */}
        <ScrollReveal delay={300}>
          <div className="text-center mt-10">
            <p className="text-slate-500 text-xs mb-4">
              No credit card required. Start with free tier.
            </p>
            <button className="px-8 py-3 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-[#00f0ff] to-[#0080ff] shadow-lg shadow-[#00f0ff]/10 hover:shadow-[#00f0ff]/20 hover:brightness-110 transition-all cursor-default">
              Try the Dashboard Free
            </button>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
