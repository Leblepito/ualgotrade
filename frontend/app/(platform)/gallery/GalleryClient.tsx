"use client";

import { useState } from "react";
import Link from "next/link";
import { ScrollReveal } from "@/components/shared/ScrollReveal";
import { GALLERY_VIDEOS } from "@/lib/config/video-content";

/* ================================================================== */
/*  Types                                                              */
/* ================================================================== */
type Category = "All" | "Indicators" | "Patterns" | "Strategies";

interface ChartCard {
  id: string;
  title: string;
  indicator: string;
  category: Category;
  accentColor: string;
  winRate: number;
  totalReturn: number;
  candles: { o: number; h: number; l: number; c: number }[];
}

interface Tweet {
  avatar: string;
  name: string;
  handle: string;
  text: string;
  likes: string;
  retweets: string;
  replies: number;
  chartId: string;
}

/* ================================================================== */
/*  Static Data                                                        */
/* ================================================================== */
const CATEGORIES: Category[] = [
  "All",
  "Indicators",
  "Patterns",
  "Strategies",
];

const CANDLES_RSI: ChartCard["candles"] = [
  { o: 60, h: 72, l: 55, c: 70 },
  { o: 70, h: 78, l: 66, c: 68 },
  { o: 68, h: 74, l: 58, c: 60 },
  { o: 60, h: 65, l: 50, c: 52 },
  { o: 52, h: 58, l: 42, c: 44 },
  { o: 44, h: 50, l: 38, c: 48 },
  { o: 48, h: 62, l: 46, c: 58 },
  { o: 58, h: 70, l: 56, c: 68 },
  { o: 68, h: 76, l: 64, c: 74 },
];

const CANDLES_MACD: ChartCard["candles"] = [
  { o: 50, h: 58, l: 46, c: 54 },
  { o: 54, h: 60, l: 50, c: 52 },
  { o: 52, h: 56, l: 44, c: 46 },
  { o: 46, h: 52, l: 40, c: 42 },
  { o: 42, h: 48, l: 36, c: 38 },
  { o: 38, h: 44, l: 34, c: 42 },
  { o: 42, h: 56, l: 40, c: 54 },
  { o: 54, h: 64, l: 52, c: 62 },
  { o: 62, h: 72, l: 58, c: 70 },
  { o: 70, h: 78, l: 66, c: 76 },
];

const CANDLES_BB: ChartCard["candles"] = [
  { o: 55, h: 62, l: 50, c: 58 },
  { o: 58, h: 66, l: 54, c: 56 },
  { o: 56, h: 60, l: 48, c: 50 },
  { o: 50, h: 54, l: 40, c: 42 },
  { o: 42, h: 46, l: 34, c: 36 },
  { o: 36, h: 40, l: 30, c: 38 },
  { o: 38, h: 50, l: 36, c: 48 },
  { o: 48, h: 58, l: 44, c: 56 },
  { o: 56, h: 68, l: 54, c: 66 },
  { o: 66, h: 74, l: 62, c: 72 },
  { o: 72, h: 78, l: 68, c: 70 },
];

const CANDLES_SMC: ChartCard["candles"] = [
  { o: 40, h: 48, l: 36, c: 46 },
  { o: 46, h: 56, l: 44, c: 54 },
  { o: 54, h: 62, l: 50, c: 60 },
  { o: 60, h: 68, l: 56, c: 58 },
  { o: 58, h: 64, l: 48, c: 50 },
  { o: 50, h: 54, l: 42, c: 44 },
  { o: 44, h: 52, l: 40, c: 50 },
  { o: 50, h: 60, l: 48, c: 58 },
  { o: 58, h: 70, l: 56, c: 68 },
  { o: 68, h: 76, l: 64, c: 74 },
  { o: 74, h: 80, l: 70, c: 78 },
  { o: 78, h: 82, l: 72, c: 76 },
];

const CANDLES_ELLIOTT: ChartCard["candles"] = [
  { o: 30, h: 38, l: 28, c: 36 },
  { o: 36, h: 46, l: 34, c: 44 },
  { o: 44, h: 50, l: 38, c: 40 },
  { o: 40, h: 48, l: 36, c: 46 },
  { o: 46, h: 60, l: 44, c: 58 },
  { o: 58, h: 68, l: 54, c: 66 },
  { o: 66, h: 72, l: 56, c: 58 },
  { o: 58, h: 64, l: 52, c: 54 },
  { o: 54, h: 62, l: 50, c: 60 },
  { o: 60, h: 78, l: 58, c: 76 },
];

const CANDLES_FIB: ChartCard["candles"] = [
  { o: 75, h: 82, l: 72, c: 80 },
  { o: 80, h: 84, l: 74, c: 76 },
  { o: 76, h: 78, l: 66, c: 68 },
  { o: 68, h: 72, l: 58, c: 60 },
  { o: 60, h: 64, l: 50, c: 52 },
  { o: 52, h: 58, l: 44, c: 46 },
  { o: 46, h: 52, l: 38, c: 40 },
  { o: 40, h: 50, l: 38, c: 48 },
  { o: 48, h: 56, l: 44, c: 54 },
  { o: 54, h: 64, l: 52, c: 62 },
  { o: 62, h: 70, l: 58, c: 68 },
];

const CHARTS: ChartCard[] = [
  {
    id: "rsi-divergence",
    title: "RSI Divergence",
    indicator: "RSI (14)",
    category: "Indicators",
    accentColor: "#00f0ff",
    winRate: 72,
    totalReturn: 184,
    candles: CANDLES_RSI,
  },
  {
    id: "macd-crossover",
    title: "MACD Crossover",
    indicator: "MACD (12,26,9)",
    category: "Indicators",
    accentColor: "#ffaa00",
    winRate: 68,
    totalReturn: 156,
    candles: CANDLES_MACD,
  },
  {
    id: "bollinger-squeeze",
    title: "Bollinger Squeeze",
    indicator: "BB (20,2)",
    category: "Patterns",
    accentColor: "#00ff88",
    winRate: 75,
    totalReturn: 210,
    candles: CANDLES_BB,
  },
  {
    id: "smc-order-block",
    title: "SMC Order Block",
    indicator: "Order Block",
    category: "Strategies",
    accentColor: "#a855f7",
    winRate: 78,
    totalReturn: 241,
    candles: CANDLES_SMC,
  },
  {
    id: "elliott-wave",
    title: "Elliott Wave",
    indicator: "Wave (1-5, A-B-C)",
    category: "Patterns",
    accentColor: "#ff3366",
    winRate: 65,
    totalReturn: 132,
    candles: CANDLES_ELLIOTT,
  },
  {
    id: "fibonacci-retracement",
    title: "Fibonacci Retracement",
    indicator: "Fib Levels",
    category: "Strategies",
    accentColor: "#00f0ff",
    winRate: 71,
    totalReturn: 178,
    candles: CANDLES_FIB,
  },
];

const TWEETS: Tweet[] = [
  {
    avatar: "TP",
    name: "TraderPro",
    handle: "@TraderPro_TR",
    text: "u2Algo'nun AI sinyalleri ile 3 ayda portfoyum %240 buyudu. Swarm consensus gercekten calisiyor \u{1F680}",
    likes: "2.4K",
    retweets: "891",
    replies: 147,
    chartId: "smc-order-block",
  },
  {
    avatar: "CA",
    name: "CryptoAlgoBot",
    handle: "@CryptoAlgoBot",
    text: "Just ran 6-month backtest on u2Algo. RSI+MACD confluence: 78% win rate, 2.41 profit factor. These results are insane \u{1F4CA}",
    likes: "1.8K",
    retweets: "654",
    replies: 89,
    chartId: "rsi-divergence",
  },
  {
    avatar: "AT",
    name: "AI Trading Daily",
    handle: "@AITradingDaily",
    text: "The education hub on u2Algo taught me more about SMC in a week than 6 months of YouTube tutorials. Game changer for beginners \u{1F393}",
    likes: "956",
    retweets: "312",
    replies: 63,
    chartId: "macd-crossover",
  },
];

/* ================================================================== */
/*  SVG Chart Components                                               */
/* ================================================================== */

function CandlestickChart({
  candles,
  width,
  height,
  accentColor,
}: {
  candles: ChartCard["candles"];
  width: number;
  height: number;
  accentColor: string;
}) {
  const padTop = 12;
  const padBottom = 12;
  const chartH = height - padTop - padBottom;
  const allVals = candles.flatMap((c) => [c.h, c.l]);
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  const range = maxV - minV || 1;
  const y = (v: number) => padTop + chartH - ((v - minV) / range) * chartH;

  const gap = 4;
  const candleW = Math.max(4, (width - gap * (candles.length + 1)) / candles.length);

  return (
    <g>
      {[0.25, 0.5, 0.75].map((pct) => {
        const gy = padTop + chartH * (1 - pct);
        return (
          <line
            key={pct}
            x1={0}
            x2={width}
            y1={gy}
            y2={gy}
            stroke="white"
            strokeOpacity={0.04}
            strokeDasharray="4 4"
          />
        );
      })}
      <polyline
        points={candles
          .map((c, i) => `${gap + i * (candleW + gap) + candleW / 2},${y(c.c)}`)
          .join(" ")}
        fill="none"
        stroke={accentColor}
        strokeOpacity={0.25}
        strokeWidth={1.5}
      />
      {candles.map((c, i) => {
        const green = c.c >= c.o;
        const fill = green ? "#00ff88" : "#ff3366";
        const x = gap + i * (candleW + gap);
        const bodyTop = y(Math.max(c.o, c.c));
        const bodyBot = y(Math.min(c.o, c.c));
        const bodyH = Math.max(1, bodyBot - bodyTop);
        return (
          <g key={i}>
            <line
              x1={x + candleW / 2}
              x2={x + candleW / 2}
              y1={y(c.h)}
              y2={y(c.l)}
              stroke={fill}
              strokeOpacity={0.6}
              strokeWidth={1}
            />
            <rect
              x={x}
              y={bodyTop}
              width={candleW}
              height={bodyH}
              rx={1}
              fill={fill}
              fillOpacity={green ? 0.9 : 0.85}
            />
          </g>
        );
      })}
    </g>
  );
}

function RSIOverlay({ candles, width, accentColor }: { candles: ChartCard["candles"]; width: number; accentColor: string }) {
  const h = 40;
  const gap = 4;
  const candleW = Math.max(4, (width - gap * (candles.length + 1)) / candles.length);
  const rsiValues = candles.map((c, i) => {
    const base = ((c.c - c.l) / (c.h - c.l || 1)) * 100;
    return Math.max(10, Math.min(90, base + (i % 2 === 0 ? -5 : 5)));
  });
  const yR = (v: number) => h - (v / 100) * h;
  return (
    <svg width={width} height={h} className="mt-1">
      <rect x={0} y={yR(70)} width={width} height={yR(30) - yR(70)} fill={accentColor} fillOpacity={0.06} />
      <line x1={0} x2={width} y1={yR(70)} y2={yR(70)} stroke={accentColor} strokeOpacity={0.2} strokeDasharray="3 3" />
      <line x1={0} x2={width} y1={yR(30)} y2={yR(30)} stroke={accentColor} strokeOpacity={0.2} strokeDasharray="3 3" />
      <polyline
        points={rsiValues.map((v, i) => `${gap + i * (candleW + gap) + candleW / 2},${yR(v)}`).join(" ")}
        fill="none"
        stroke={accentColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MACDOverlay({ candles, width, accentColor }: { candles: ChartCard["candles"]; width: number; accentColor: string }) {
  const h = 40;
  const gap = 4;
  const candleW = Math.max(4, (width - gap * (candles.length + 1)) / candles.length);
  const mid = h / 2;
  const macdHist = candles.map((c, i) => (c.c - c.o) * 0.8 + (i < candles.length / 2 ? -2 : 2));
  const maxAbs = Math.max(...macdHist.map(Math.abs), 1);
  return (
    <svg width={width} height={h} className="mt-1">
      <line x1={0} x2={width} y1={mid} y2={mid} stroke="white" strokeOpacity={0.08} />
      {macdHist.map((v, i) => {
        const barH = Math.abs((v / maxAbs) * (h / 2 - 4));
        return (
          <rect
            key={i}
            x={gap + i * (candleW + gap)}
            y={v >= 0 ? mid - barH : mid}
            width={candleW}
            height={barH}
            rx={1}
            fill={v >= 0 ? "#00ff88" : "#ff3366"}
            fillOpacity={0.6}
          />
        );
      })}
    </svg>
  );
}

function BollingerOverlay({ candles, width, height, accentColor }: { candles: ChartCard["candles"]; width: number; height: number; accentColor: string }) {
  const padTop = 12;
  const chartH = height - padTop - 12;
  const allVals = candles.flatMap((c) => [c.h, c.l]);
  const minV = Math.min(...allVals) - 8;
  const maxV = Math.max(...allVals) + 8;
  const range = maxV - minV || 1;
  const y = (v: number) => padTop + chartH - ((v - minV) / range) * chartH;
  const gap = 4;
  const candleW = Math.max(4, (width - gap * (candles.length + 1)) / candles.length);
  const closes = candles.map((c) => c.c);
  const sma = closes.map((_, i) => closes.slice(Math.max(0, i - 3), i + 1).reduce((a, b) => a + b, 0) / (i - Math.max(0, i - 3) + 1));
  return (
    <g>
      <polyline
        points={sma.map((v, i) => `${gap + i * (candleW + gap) + candleW / 2},${y(v)}`).join(" ")}
        fill="none"
        stroke={accentColor}
        strokeOpacity={0.6}
        strokeWidth={1.5}
      />
    </g>
  );
}

function ChartSVG({ card, svgWidth, svgHeight }: { card: ChartCard; svgWidth: number; svgHeight: number }) {
  const mainH = card.id === "rsi-divergence" || card.id === "macd-crossover" ? svgHeight - 44 : svgHeight;
  return (
    <div>
      <svg width="100%" viewBox={`0 0 ${svgWidth} ${mainH}`} className="block" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id={`bg-${card.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={card.accentColor} stopOpacity={0.03} />
            <stop offset="100%" stopColor="black" stopOpacity={0} />
          </linearGradient>
        </defs>
        <rect width={svgWidth} height={mainH} fill={`url(#bg-${card.id})`} />
        {card.id === "bollinger-squeeze" && <BollingerOverlay candles={card.candles} width={svgWidth} height={mainH} accentColor={card.accentColor} />}
        <CandlestickChart candles={card.candles} width={svgWidth} height={mainH} accentColor={card.accentColor} />
      </svg>
      {card.id === "rsi-divergence" && <RSIOverlay candles={card.candles} width={svgWidth} accentColor={card.accentColor} />}
      {card.id === "macd-crossover" && <MACDOverlay candles={card.candles} width={svgWidth} accentColor={card.accentColor} />}
    </div>
  );
}

function MiniChart({ chartId }: { chartId: string }) {
  const card = CHARTS.find((c) => c.id === chartId) ?? CHARTS[0];
  return (
    <div className="rounded-lg overflow-hidden bg-black/40 border border-white/[0.04] p-2 mt-3">
      <ChartSVG card={card} svgWidth={280} svgHeight={100} />
    </div>
  );
}

/* ================================================================== */
/*  Main Component                                                     */
/* ================================================================== */
export default function GalleryClient() {
  const [activeCategory, setActiveCategory] = useState<Category>("All");
  const filteredCharts = activeCategory === "All" ? CHARTS : CHARTS.filter((c) => c.category === activeCategory);

  return (
    <div className="min-h-screen bg-black text-white">
      <section className="relative overflow-hidden py-20 lg:py-28">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: "linear-gradient(rgba(0,240,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(0,240,255,0.04) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
            animation: "grid-drift 20s linear infinite",
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,240,255,0.08)_0%,transparent_70%)]" />
        <div className="relative mx-auto max-w-6xl px-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#00f0ff]/20 bg-[#00f0ff]/5 px-4 py-1.5 mb-6">
            <span className="text-xs font-mono text-[#00f0ff] tracking-wider uppercase">Trading Gallery</span>
          </div>
          <h1 className="font-display text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight">
            Chart Gallery & <span className="bg-gradient-to-r from-[#00f0ff] to-[#00ff88] bg-clip-text text-transparent">Trading Insights</span>
          </h1>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`relative px-4 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
                  activeCategory === cat ? "bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 shadow-[0_0_20px_rgba(0,240,255,0.15)]" : "bg-white/[0.03] text-slate-400 border border-white/[0.06] hover:text-white"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredCharts.map((card, idx) => (
            <ScrollReveal key={card.id} delay={idx * 80}>
              <div className="group relative rounded-2xl bg-white/[0.03] border border-white/[0.06] backdrop-blur-md overflow-hidden transition-all duration-300 hover:scale-[1.02] hover:border-white/[0.12]">
                <div className="relative bg-slate-900/60 p-3">
                  <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: `linear-gradient(90deg, transparent, ${card.accentColor}, transparent)` }} />
                  <ChartSVG card={card} svgWidth={320} svgHeight={180} />
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-display text-base font-semibold text-white">{card.title}</h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border" style={{ color: card.accentColor, borderColor: `${card.accentColor}40`, backgroundColor: `${card.accentColor}10` }}>
                      {card.indicator}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 mt-3">
                    <span className="text-xs text-slate-400 font-sans">Win Rate: <span className="text-[#00ff88] font-mono font-bold">{card.winRate}%</span></span>
                    <span className="text-xs text-slate-400 font-sans">Return: <span className="text-[#00f0ff] font-mono font-bold">+{card.totalReturn}%</span></span>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {GALLERY_VIDEOS.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {GALLERY_VIDEOS.map((video, idx) => (
              <ScrollReveal key={idx} delay={idx * 100}>
                <div className="rounded-2xl bg-white/[0.03] border border-white/[0.06] backdrop-blur-md overflow-hidden group hover:border-white/[0.12] transition-all duration-300">
                  <div className="relative w-full" style={{ paddingBottom: "56.25%" }}>
                    <iframe className="absolute inset-0 w-full h-full" src={`https://www.youtube-nocookie.com/embed/${video.id}`} title={video.title} loading="lazy" allowFullScreen />
                  </div>
                  <div className="p-4">
                    <h3 className="font-display text-sm font-semibold text-white mb-1">{video.title}</h3>
                    <p className="text-xs text-slate-400 font-sans leading-relaxed">{video.description}</p>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TWEETS.map((tweet, idx) => (
            <ScrollReveal key={idx} delay={idx * 120}>
              <div className="rounded-2xl bg-white/[0.03] border border-white/[0.06] backdrop-blur-md p-5 hover:border-white/[0.12] transition-all duration-300 flex flex-col">
                <div className="flex items-start gap-3 mb-3">
                  <div className="flex-shrink-0 h-10 w-10 rounded-full bg-gradient-to-br from-slate-700 to-slate-800 flex items-center justify-center border border-white/[0.08]">
                    <span className="text-xs font-bold text-white/80 font-mono">{tweet.avatar}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="font-display text-sm font-semibold text-white truncate">{tweet.name}</span>
                    <p className="text-xs text-slate-500 font-mono">{tweet.handle}</p>
                  </div>
                </div>
                <p className="text-sm text-slate-300 font-sans leading-relaxed mb-1">{tweet.text}</p>
                <MiniChart chartId={tweet.chartId} />
                <div className="flex items-center gap-5 mt-4 pt-3 border-t border-white/[0.04]">
                  <div className="ml-auto flex items-center gap-1 text-xs text-slate-500 cursor-default">
                    <span className="font-mono">Illustrative Tweet</span>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-24">
        <ScrollReveal>
          <div className="relative rounded-2xl bg-white/[0.03] border border-white/[0.06] backdrop-blur-md overflow-hidden py-16 px-6 text-center">
            <div className="relative">
              <h2 className="font-display text-3xl md:text-4xl font-bold mb-4">Ready to Trade <span className="bg-gradient-to-r from-[#00f0ff] to-[#00ff88] bg-clip-text text-transparent">Smarter?</span></h2>
              <p className="text-slate-400 font-sans mb-8 max-w-lg mx-auto">Join thousands of traders using AI-powered signals and backtested strategies.</p>
              <Link href="/auth" className="inline-flex items-center gap-2 rounded-xl px-8 py-3.5 text-sm font-semibold text-black bg-gradient-to-r from-[#00f0ff] to-[#00ff88] transition-all duration-300 hover:scale-105">Get Started →</Link>
            </div>
          </div>
        </ScrollReveal>
      </section>
    </div>
  );
}
