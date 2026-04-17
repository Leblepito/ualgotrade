# u2Algo v2 — Faz 3B: Gelişmiş Chart Sistemi

**Tarih:** 2026-03-18
**Durum:** Onaylandı
**Yaklaşım:** Chart Core + Essential Indicators

## Bağlam

u2Algo frontend'inde FinancialChart.tsx (1290 satır) mevcut — candlestick, SMC overlay'ler (OB, BB, MSB), Elliott Wave, S/R, drawing tools çalışıyor. Ancak volume histogram, moving average, RSI, Bollinger Bands yok. Chart REST polling kullanıyor (3s/15s), WebSocket yok. Sadece 5 hardcoded sembol var. Drawing'ler persist edilmiyor. Analysis sayfası chart render etmiyor.

## Hedef

Chart'ı temel trading aracı seviyesine çıkarmak: volume, MA, RSI, BB indicator'lar + WebSocket live updates + dinamik sembol listesi + drawing persistence + analysis chart entegrasyonu.

## Mimari Kararlar

- **Indicator hesaplama:** Frontend'de yapılır (kline data mevcut, backend gereksiz)
- **WebSocket:** Binance kline stream, fallback REST polling
- **Drawing persistence:** localStorage (DB opsiyonel, YAGNI)
- **Indicator dosyaları:** Her indicator ayrı dosya (`components/indicators/`)
- **Chart hooks:** WebSocket ve drawing persistence ayrı custom hook'lar

---

## Modül 1: Volume Histogram

lightweight-charts v5 `addSeries(HistogramSeries, options)` ile candlestick altına volume barları eklenir.

**Implementasyon:**
- `FinancialChart.tsx`'de candlestick series'den sonra histogram series oluştur
- Ayrı price scale (right → `priceScaleId: 'volume'`, `scaleMargins: {top: 0.8, bottom: 0}`)
- Renklendirme: `close > open → hsl(var(--success))`, `close <= open → hsl(var(--destructive))`
- Veri: mevcut kline array'inden `{time, value: kline[5], color}` mapping

**Yeni dosya:** `frontend/components/indicators/volume.ts`
```typescript
export function mapVolumeData(klines: any[]): {time: number, value: number, color: string}[]
```

---

## Modül 2: Moving Averages (SMA/EMA)

Frontend'de hesaplanıp `LineSeries` overlay olarak eklenir.

**Implementasyon:**
- `frontend/components/indicators/moving-average.ts`: `computeSMA(closes, period)`, `computeEMA(closes, period)`
- FinancialChart'a MA series ekleme: configurable period (7/20/50/100/200), type (SMA/EMA), color
- Birden fazla MA aynı anda aktif olabilir (farklı renklerle)
- IndicatorPopup'a `moving-average` indicator eklenir (parameters: period, type, color)

**Indicator config (`types/indicators.ts`) — uses existing ParameterDefinition[] array format:**
```typescript
{
  id: "moving-average",
  name: "Moving Average",
  category: "overlay",
  parameters: [
    { key: "period", label: "Period", type: "number", default: 20, min: 2, max: 500 },
    { key: "maType", label: "Type", type: "select", options: ["SMA", "EMA"], default: "SMA" },
  ],
}
```

---

## Modül 3: WebSocket Live Updates

REST polling → Binance kline WebSocket stream.

**Yeni hook:** `frontend/components/chart/useWebSocket.ts`
```typescript
export function useKlineWebSocket(symbol: string, interval: string, onUpdate: (kline) => void): {
  connected: boolean;
  reconnect: () => void;
}
```

- URL: `wss://stream.binance.com:9443/ws/{symbol.toLowerCase()}@kline_{interval}`
- Mesaj parse: `{k: {t, o, h, l, c, v, x}}` → candlestick update
- `x === true` → candle closed, yeni candle başladı
- Reconnection: 3 deneme, exponential backoff (1s, 3s, 9s)
- Fallback: WS başarısız → mevcut REST polling aktif kalır
- Cleanup: component unmount'ta WS kapatılır

**FinancialChart entegrasyonu:**
- Mevcut polling interval'leri (`priceIntervalRef`, `candleIntervalRef`) WS bağlandığında durdurulur
- WS disconnect'te polling'e geri dönülür
- Bağlantı durumu UI'da küçük badge ile gösterilir (yeşil dot = WS, sarı = polling)

---

## Modül 4: Dinamik Sembol Listesi

Mevcut 5 hardcoded sembol → Binance'den çekilir.

**SymbolSelector.tsx yeniden yazılır:**
- İlk yüklemede: `GET /api/MarketData/symbols` (backend) veya `GET https://fapi.binance.com/fapi/v1/exchangeInfo` (direkt)
- Filtre: sadece `status === "TRADING"` ve `quoteAsset === "USDT"`
- UI: shadcn `Popover` + arama inputu + kategori (favoriler, son kullanılanlar, tümü)
- Favoriler: `localStorage` key `u2algo-favorite-symbols`
- Son kullanılanlar: son 10 sembol otomatik kaydedilir
- Mevcut 5 sembol varsayılan favoriler olarak gelir

---

## Modül 5: RSI Indicator (Alt Panel)

Oscillator tipi indicator — chart'ın altında ayrı panelde render edilir.

**Yeni dosya:** `frontend/components/indicators/rsi.ts`
```typescript
export function computeRSI(closes: number[], period: number): number[]
```

**Render:**
- FinancialChart'ta ayrı bölüm: chart height'ın %75'i candlestick, %25'i RSI panel
- `LineSeries` ile RSI çizgisi (0-100 scale)
- Horizontal reference lines: 70 (overbought, kırmızı dashed), 30 (oversold, yeşil dashed)
- Configurable period (default 14)
- IndicatorPopup'a eklenir

**Indicator config (ParameterDefinition[] array format):**
```typescript
{
  id: "rsi",
  name: "RSI",
  category: "oscillator",
  parameters: [
    { key: "period", label: "Period", type: "number", default: 14, min: 2, max: 100 },
  ],
}
```

**Not:** RSI hesaplamasında Wilder's smoothing (SMMA/RMA) kullanılmalı — TradingView ile tutarlı sonuç için.

---

## Modül 6: Bollinger Bands (Price Overlay)

Price overlay — ana chart üzerinde render edilir.

**Yeni dosya:** `frontend/components/indicators/bollinger.ts`
```typescript
export function computeBollingerBands(closes: number[], period: number, stdDev: number): {
  upper: number[], middle: number[], lower: number[]
}
```

**Render:**
- 3 `LineSeries`: upper (kırmızı-turuncu), middle/SMA (beyaz), lower (yeşil-mavi)
- Semi-transparent fill alanı (opsiyonel — lightweight-charts v5'te `AreaSeries` ile)
- Configurable: period (default 20), stdDev multiplier (default 2)
- IndicatorPopup'a eklenir

**Indicator config (ParameterDefinition[] array format):**
```typescript
{
  id: "bollinger-bands",
  name: "Bollinger Bands",
  category: "overlay",
  parameters: [
    { key: "period", label: "Period", type: "number", default: 20, min: 5, max: 200 },
    { key: "stdDev", label: "Std Dev", type: "number", default: 2, min: 0.5, max: 5, step: 0.5 },
  ],
}
```

---

## Modül 7: Drawing Persistence + Undo/Delete

**Drawing persistence:** `frontend/components/chart/useDrawingPersist.ts`
```typescript
export function useDrawingPersist(symbol: string, timeframe: string): {
  drawings: Drawing[];
  addDrawing: (d: Drawing) => void;
  removeDrawing: (index: number) => void;
  undo: () => void;
  clearAll: () => void;
}
```

- Storage key: `u2algo-drawings-{symbol}-{timeframe}`
- localStorage ile persist (page refresh'te korunur)
- Undo: basit history stack (son N drawing geri alınabilir)
- Delete: her çizimin üzerinde hover'da X butonu (DrawingToolbar'da)

**drawings.ts güncelleme:**
- `deleteDrawing(index)` fonksiyonu eklenir
- Her çizimde küçük delete butonu çizilir (hover state)

**DrawingToolbar güncelleme:**
- Undo butonu (Ctrl+Z shortcut)
- Çizim sayısı badge

---

## Modül 8: Analysis Sayfasına Chart Entegrasyonu

**`frontend/app/analysis/page.tsx` güncelleme:**
- Yeni tab: "Chart" — mevcut Scan ve Signal tab'larının yanına
- Chart tab'ında `FinancialChart` component'i render edilir
- Seçili sembol ve timeframe chart'a prop olarak geçer
- SMC Switch toggle'ları (Order Blocks, FVG, Breaker Blocks) chart'ın indicator parametrelerine bağlanır
- Mobilde: chart tam genişlik, tab'lar üstte

---

## Yeni Dosyalar

| Dosya | Amaç |
|-------|------|
| `components/indicators/volume.ts` | Volume data mapping |
| `components/indicators/moving-average.ts` | SMA/EMA hesaplama |
| `components/indicators/rsi.ts` | RSI hesaplama |
| `components/indicators/bollinger.ts` | Bollinger Bands hesaplama |
| `components/chart/useWebSocket.ts` | Binance kline WS hook |
| `components/chart/useDrawingPersist.ts` | Drawing localStorage persistence |

## Güncellenen Dosyalar

| Dosya | Değişiklik |
|-------|-----------|
| `components/FinancialChart.tsx` | Volume series, MA/BB overlay, RSI panel, WS entegrasyon |
| `components/DrawingToolbar.tsx` | Undo butonu, delete per-drawing |
| `components/IndicatorPopup.tsx` | MA, RSI, BB indicator tanımları |
| `components/SymbolSelector.tsx` | Dinamik sembol listesi, arama, favoriler |
| `lib/drawings.ts` | Delete fonksiyonu, hover delete butonu |
| `types/indicators.ts` | MA, RSI, BB indicator type tanımları |
| `app/analysis/page.tsx` | Chart tab eklenmesi |

## Kapsam Dışı

- MACD indicator (ilerideki faz)
- Volume Profile (ilerideki faz)
- Multi-timeframe synchronized view (ilerideki faz)
- Order book görüntüleme (ilerideki faz)
- Alert/notification system (ilerideki faz)
- Drawing backend persistence (localStorage yeterli)
- Stochastic, Ichimoku, divergence scanner (ilerideki faz)
