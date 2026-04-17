# Frontend Entegrasyon Rehberi
## uAlgoTrade Bot → React Frontend

### API Endpoints Özeti

```
Base URL: https://u2algo-bot.up.railway.app  (veya Railway custom domain)

GET  /health                       → Sistem sağlığı
GET  /api/v1/signals               → Son sinyaller
GET  /api/v1/signals/active        → Aktif sinyaller
GET  /api/v1/signals/latest        → En son sinyal
GET  /api/v1/trades                → Açık pozisyonlar
GET  /api/v1/trades/history        → Trade geçmişi
GET  /api/v1/trades/summary        → Trade istatistikleri
POST /api/v1/trades/{id}/close     → Pozisyon kapat
GET  /api/v1/bot/status            → Bot durumu
POST /api/v1/bot/restart           → Bot restart
POST /api/v1/bot/stop              → Bot durdur
POST /api/v1/bot/start             → Bot başlat
GET  /api/v1/bot/config            → Config oku
POST /api/v1/bot/config/risk       → Risk params güncelle
GET  /api/v1/performance           → Performans özeti
GET  /api/v1/performance/equity    → Equity curve data
GET  /api/v1/performance/daily     → Günlük PnL
WS   /ws/signals                   → Real-time sinyal stream
WS   /ws/trades                    → Real-time trade update
```

### Frontend Klasör Yapısı

```
frontend/src/
├── pages/
│   └── bot/
│       ├── index.tsx              → /bot (Ana dashboard)
│       ├── signals.tsx            → /bot/signals (sinyal geçmişi tablosu)
│       ├── trades.tsx             → /bot/trades (trade journal)
│       └── performance.tsx        → /bot/performance (equity chart + metrikler)
│
├── components/
│   └── bot/
│       ├── BotStatusBadge.tsx     → Yeşil/kırmızı çalışıyor/durdu
│       ├── LiveSignalCard.tsx     → WS ile güncellenen sinyal kartı
│       ├── SignalScoreBar.tsx     → EW / SMC / AI skor çubukları
│       ├── PositionTable.tsx      → Açık pozisyon tablosu
│       ├── TradeHistoryRow.tsx    → Trade log satırı
│       ├── EquityCurve.tsx        → Recharts equity grafiği
│       ├── RiskGauge.tsx          → Risk göstergesi
│       └── DailyPnLChart.tsx      → Günlük PnL bar chart
│
├── hooks/
│   ├── useBotWebSocket.ts        → WS sinyal/trade stream hook
│   └── useBotApi.ts              → REST API hook'ları
│
└── services/
    └── botApi.ts                  → Axios/fetch client
```

### Games Repo Entegrasyonu

Games repo bot API'ye read-only erişir:

```
games/src/
├── modules/
│   └── live-signals/
│       ├── SignalQuiz.tsx         → Bot sinyalini tahmin et oyunu
│       └── WaveCounter.tsx        → Gerçek veriden EW dalga say
└── services/
    └── signalFeed.ts              → GET /api/v1/signals (her 15dk)
```

### School Repo

```
school/src/
├── modules/
│   └── trading-lab/
│       ├── LiveMarketView.tsx     → Bot verisiyle canlı piyasa
│       └── StrategyExplainer.tsx  → EW+SMC sinyal mantığını açıkla
```
