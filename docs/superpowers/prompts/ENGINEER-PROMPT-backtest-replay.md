# Engineer Prompt: Backtest Trade Replay Component

u2Algo'nun `/backtest` sayfasına trade-by-trade animated replay özelliği ekliyoruz. Backtest sonuçları geldikten sonra kullanıcı "Replay" butonuna tıklayıp tüm trade'leri chart üzerinde animasyonlu şekilde izleyebilecek.

---

## Oluşturulacak Dosyalar

### 1. `components/backtest/TradeReplay.tsx` (Ana Component)

**"use client"** — Tüm animasyon client-side.

**Props:**
```tsx
interface TradeReplayProps {
  trades: {
    date: string;
    side: "BUY" | "SELL" | "LONG" | "SHORT";
    entry: number;
    exit: number;
    pnl: number;
    pnl_pct: number;
    duration: string;
    exit_reason?: string;
    indicators?: string[];
    sl?: number;
    tp?: number;
  }[];
  equityCurve: { i: number; equity: number }[];
  symbol: string;
  timeframe: string;
  initialCapital: number;
}
```

**Yapı — 3 bölümlü layout:**

```
┌─────────────────────────────────────────────┐
│  Controls Bar (Play/Pause, Speed, Progress) │
├───────────────────────────┬─────────────────┤
│                           │  Trade Info     │
│   Candlestick Chart       │  Panel          │
│   (lightweight-charts)    │  (current trade │
│   + Trade Markers         │   details)      │
│                           │                 │
├───────────────────────────┴─────────────────┤
│  Mini Equity Curve (animated, SVG)          │
│  + Running P&L Counter                      │
└─────────────────────────────────────────────┘
```

### 2. Controls Bar

**Elemanlar (soldan sağa):**
- Play/Pause toggle button (Lucide: `Play`, `Pause`)
- Skip back button (`SkipBack`) — önceki trade'e git
- Skip forward button (`SkipForward`) — sonraki trade'e git
- Speed selector: `1x` | `2x` | `4x` | `8x` (button group, active olanı highlight)
- Progress bar — tüm trade sayısı üzerinden ilerleme, tıklanabilir (belirli trade'e atla)
- Trade counter: `Trade 14 / 142`
- Toplam elapsed time display

**Tasarım:**
- Glass panel: `bg-white/[0.03] border border-white/[0.06] backdrop-blur-md rounded-xl`
- Button'lar: `bg-white/[0.06] hover:bg-white/[0.1] rounded-lg p-2`
- Active speed: `bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/30`
- Progress bar: arka plan `bg-white/[0.06]`, dolum `bg-gradient-to-r from-[#00f0ff] to-[#00ff88]`

### 3. Candlestick Chart Bölümü

**Lightweight-charts kullan** (zaten proje dependency'sinde var: `lightweight-charts@^5.1.0`)

```tsx
import { createChart, CandlestickSeries, LineSeries } from 'lightweight-charts';
```

**Davranış:**
- Chart boş başlar
- Her "tick"te (speed'e göre 500ms-2s arası) sıradaki trade'i chart'a ekle:
  1. Trade entry noktasında yeşil (BUY/LONG) veya kırmızı (SELL/SHORT) marker ekle
  2. Trade exit noktasında karşı renk marker ekle
  3. Entry-Exit arası yatay çizgi çiz (kazanç: yeşil çizgi, kayıp: kırmızı çizgi)
  4. SL/TP seviyeleri varsa kesikli yatay çizgi olarak göster
- Chart auto-scroll: her yeni trade eklendiğinde chart sağa kayar

**Marker formatı (lightweight-charts):**
```tsx
series.setMarkers([
  {
    time: tradeTime,
    position: 'belowBar', // BUY
    color: '#00ff88',
    shape: 'arrowUp',
    text: `BUY $${entry.toFixed(0)}`
  },
  {
    time: exitTime,
    position: 'aboveBar', // SELL
    color: '#ff3366',
    shape: 'arrowDown',
    text: `+${pnl_pct.toFixed(1)}%`
  }
]);
```

**Candlestick data:** Backtest trades'den synthetic candlestick oluştur. Her trade'in entry/exit fiyatlarını kullanarak OHLC data üret:
```tsx
// Her trade için 2 candle: entry candle + exit candle
const candle = {
  time: timestamp,
  open: entry,
  high: Math.max(entry, exit, tp || exit),
  low: Math.min(entry, exit, sl || entry),
  close: exit
};
```

**Chart config:**
```tsx
const chart = createChart(containerRef.current, {
  width: containerWidth,
  height: 400,
  layout: {
    background: { type: ColorType.Solid, color: 'transparent' },
    textColor: '#94a3b8',
    fontFamily: 'JetBrains Mono, monospace',
    fontSize: 11,
  },
  grid: {
    vertLines: { color: 'rgba(255,255,255,0.03)' },
    horzLines: { color: 'rgba(255,255,255,0.03)' },
  },
  crosshair: { mode: CrosshairMode.Normal },
  timeScale: { borderColor: 'rgba(255,255,255,0.06)' },
  rightPriceScale: { borderColor: 'rgba(255,255,255,0.06)' },
});
```

### 4. Trade Info Panel (Sağ taraf)

Her trade animasyonla göründüğünde güncellenir.

**İçerik:**
```
┌─────────────────┐
│ Trade #14        │
│ ───────────────  │
│ Side:   LONG  ▲  │  (yeşil bg badge)
│ Entry:  $67,230  │
│ Exit:   $68,450  │
│ P&L:    +$1,220  │  (yeşil renk)
│ P&L%:   +1.81%   │
│ Duration: 4h     │
│ Exit:   TP Hit   │
│ ───────────────  │
│ Indicators:      │
│ ● RSI  ● MACD   │
│ ───────────────  │
│ SL: $66,890      │  (kırmızı, kesikli çizgi ikonu)
│ TP: $68,500      │  (yeşil, kesikli çizgi ikonu)
└─────────────────┘
```

**Animasyon:** Her yeni trade geldiğinde panel `animate-slide-up` ile kayarak güncellenir.

**Win/Loss görseli:** P&L pozitifse panel border sol kenarı yeşil glow, negatifse kırmızı glow.

### 5. Mini Equity Curve (Alt bölüm)

- SVG polyline ile çizilen mini equity curve (yükseklik: 80px)
- Trade eklendikçe curve noktaları birer birer eklenir (animasyonlu)
- Son nokta pulsing dot (mevcut equity)
- Sol: "Initial: $10,000" | Sağ: "Current: $14,230" (animasyonlu sayaç)
- Arka plan gradient fill: yeşil (kâr) veya kırmızı (zarar — son equity < initial ise)

### 6. State Management

```tsx
const [isPlaying, setIsPlaying] = useState(false);
const [currentTradeIndex, setCurrentTradeIndex] = useState(0);
const [speed, setSpeed] = useState(1); // 1x, 2x, 4x, 8x
const [displayedTrades, setDisplayedTrades] = useState<Trade[]>([]);
const [currentEquity, setCurrentEquity] = useState(initialCapital);

// Timer ref for play/pause
const timerRef = useRef<NodeJS.Timeout | null>(null);

// Chart ref
const chartContainerRef = useRef<HTMLDivElement>(null);
const chartRef = useRef<IChartApi | null>(null);
const candlestickSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
```

**Play loop:**
```tsx
useEffect(() => {
  if (!isPlaying) return;
  
  const interval = 1000 / speed; // 1x=1s, 2x=500ms, 4x=250ms, 8x=125ms
  
  timerRef.current = setInterval(() => {
    setCurrentTradeIndex(prev => {
      if (prev >= trades.length - 1) {
        setIsPlaying(false);
        return prev;
      }
      return prev + 1;
    });
  }, interval);
  
  return () => {
    if (timerRef.current) clearInterval(timerRef.current);
  };
}, [isPlaying, speed, trades.length]);
```

### 7. BacktestPageClient.tsx Entegrasyonu

Backtest sonuçları göründükten sonra bir "Replay" butonu ekle:

```tsx
// Sonuç bölümünün başına (equity curve üstüne)
{result && (
  <div className="flex items-center gap-3 mb-4">
    <button
      onClick={() => setShowReplay(!showReplay)}
      className="inline-flex items-center gap-2 px-4 py-2 bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[#00f0ff] rounded-lg hover:bg-[#00f0ff]/20 transition-all text-sm font-display font-bold"
    >
      <Play className="w-4 h-4" />
      {showReplay ? "Close Replay" : "Trade Replay"}
    </button>
    <span className="text-xs text-slate-500">
      {result.trades.length} trades • {result.timeframe}
    </span>
  </div>
)}

{showReplay && result && (
  <TradeReplay
    trades={result.trades}
    equityCurve={result.equity_curve}
    symbol={result.symbol}
    timeframe={result.timeframe}
    initialCapital={result.initial_capital}
  />
)}
```

**Dynamic import** kullan (ağır component):
```tsx
const TradeReplay = dynamic(() => import("@/components/backtest/TradeReplay").then(m => m.TradeReplay), {
  ssr: false,
  loading: () => <div className="h-[500px] rounded-xl bg-white/[0.02] animate-pulse" />
});
```

---

## Tasarım Detayları

**Renkler:**
- BUY/LONG: `#00ff88`
- SELL/SHORT: `#ff3366`
- Nötr/UI: `#00f0ff`
- Uyarı: `#ffaa00`

**Glass panel:** `bg-white/[0.03] border border-white/[0.06] backdrop-blur-md rounded-xl`

**Font:**
- Fiyatlar: `font-mono` (JetBrains Mono)
- Label'lar: `font-display` (Outfit)
- Body: `font-sans`

**Responsive:**
- Desktop: 3-bölüm layout (chart 70%, info panel 30%)
- Mobile: stack (chart full width, info panel altına, controls küçülür)

**Erişilebilirlik:**
- Play/Pause butonlarında `aria-label`
- Chart'a `aria-hidden="true"` (dekoratif)
- Speed butonlarına `aria-pressed`
- Progress bar'a `role="progressbar"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`

---

## lightweight-charts Import Notu

Proje zaten `lightweight-charts` kullanıyor. Mevcut pattern'ı takip et:
```tsx
// Bakınız: components/EquityChart.tsx
import { createChart, ColorType, CrosshairMode } from 'lightweight-charts';
```

CandlestickSeries ve markers API için:
```tsx
const candlestickSeries = chart.addCandlestickSeries({
  upColor: '#00ff88',
  downColor: '#ff3366',
  borderUpColor: '#00ff88',
  borderDownColor: '#ff3366',
  wickUpColor: '#00ff88',
  wickDownColor: '#ff3366',
});
```

---

## Doğrulama Adımları

1. `npx next build` — hatasız geçmeli
2. localhost:3001/backtest → bir backtest çalıştır → sonuçlarda "Trade Replay" butonu görmeli
3. Replay açıldığında:
   - Play'e bas → trade'ler birer birer chart'ta belirmeli
   - Speed değiştir → hızlanmalı/yavaşlamalı
   - Pause → durmalı
   - Skip → önceki/sonraki trade'e atlamalı
   - Progress bar tıkla → o trade'e gitmal
   - Sağdaki panel her trade'te güncellenmeli
   - Alt equity curve büyümeli
4. Mobile'da responsive çalışmalı

---

**Önce TradeReplay.tsx'i yaz, sonra BacktestPageClient.tsx'e entegre et.**
