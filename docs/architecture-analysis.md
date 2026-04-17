# u2Algo Platform — Mimari Analiz ve Entegrasyon Raporu

## 1. Mevcut Railway Servisleri

### Servis Haritası

```
┌─────────────────────────────────────────────────────────────────────┐
│                         u2algo.com (frontend)                        │
│                     Next.js — Kullanıcı Arayüzü                      │
│  /bot  /signals  /analysis  /backtest  /indicators  /games  /school  │
└────────┬──────────────────┬──────────────────────────┬──────────────┘
         │                  │                          │
         ▼                  ▼                          ▼
┌─────────────┐   ┌─────────────────┐        ┌──────────────┐
│   backend   │   │   ai-engine     │        │  [...proxy]  │
│   C# .NET   │   │  Python FastAPI │        │  catch-all   │
│             │   │                 │        └──────────────┘
│ • Backtest  │   │ • EW+SMC Bot   │
│ • Auth/JWT  │   │ • 5 AI Agents  │
│ • Market    │   │ • Orchestrator │
│   Data API  │   │ • Binance API  │
│ • Indicators│   │ • WS Stream    │
└──────┬──────┘   └───────┬────────┘
       │                  │
       ▼                  ▼
┌──────────────────────────────────┐
│           PostgreSQL             │
│  • ualgo_signal (sinyaller)      │
│  • bot_trade (trade state)       │
│  • ualgo_position                │
│  • daily_analysis                │
│  • ualgo_agent_heartbeat         │
└──────────────────────────────────┘

┌──────────────┐   ┌──────────────┐   ┌──────────────┐
│    bots      │   │    games     │   │    school    │
│ (AYRI SERVİS)│   │  (BAĞIMSIZ)  │   │  (BAĞIMSIZ)  │
│              │   │              │   │              │
│ ew-smc-trader│   │ Bull vs Bear │   │ Trading      │
│ arbitrage-bot│   │ EW Game      │   │ Education    │
│ hedge-bot    │   │              │   │              │
└──────────────┘   └──────────────┘   └──────────────┘
```

## 2. Sorun: `bots` ve `ai-engine` Duplikasyon

### Mevcut Durum
- **ai-engine**: EW+SMC bot, 5 AI agent, orchestrator, Binance entegrasyonu — TÜM BOT LOGİĞİ BURADA
- **bots**: 3 ayrı bot (ew-smc-trader, arbitrage-bot, hedge-bot) — ESKİ, KULLANILMIYOR

### Analiz
`bots/ew-smc-trader` ve `ai-engine` aynı işi yapıyor — EW+SMC trading. Ama:
- `ai-engine` güncel ve aktif (tüm geliştirmeler burada)
- `bots/ew-smc-trader` eski ve muhtemelen çalışmıyor
- İkisi aynı Binance hesabına bağlanırsa pozisyon çakışması olur

### Öneri: bots servisini ai-engine'e birleştir
```
bots (mevcut)              →  ai-engine (hedef)
├── ew-smc-trader          →  Zaten ai-engine'de ✅
├── arbitrage-bot          →  Yeni agent olarak eklenebilir
└── hedge-bot              →  Yeni agent olarak eklenebilir
```

## 3. Entegre Mimari Önerisi

### Hedef: Her şey ai-engine üzerinden, Binance entegrasyonu tek noktadan

```
                    ┌──────────────────────────┐
                    │      Binance API          │
                    │  REST + WebSocket         │
                    │  (Testnet / Live)         │
                    └────────────┬─────────────┘
                                 │
                    ┌────────────▼─────────────┐
                    │      ai-engine           │
                    │   MERKEZ KONTROL NOKTASI │
                    │                          │
                    │  ┌─────────────────────┐ │
                    │  │   Trading Client    │ │
                    │  │ • REST API (orders) │ │
                    │  │ • WebSocket (stream)│ │
                    │  │ • User Data Stream  │ │
                    │  └──────────┬──────────┘ │
                    │             │             │
                    │  ┌──────────▼──────────┐ │
                    │  │    EW+SMC Bot       │ │
                    │  │ • Scan loop (60s)   │ │
                    │  │ • Verify loop (15s) │ │
                    │  │ • DCA/Pyramid       │ │
                    │  │ • Position mgmt     │ │
                    │  └──────────┬──────────┘ │
                    │             │             │
                    │  ┌──────────▼──────────┐ │
                    │  │   AI Agent Swarm    │ │
                    │  │ • alpha_scout       │ │
                    │  │ • technical_analyst  │ │
                    │  │ • risk_sentinel     │ │
                    │  │ • quant_lab         │ │
                    │  │ • orchestrator      │ │
                    │  └──────────┬──────────┘ │
                    │             │             │
                    │  ┌──────────▼──────────┐ │
                    │  │   PostgreSQL        │ │
                    │  │ • bot_trade         │ │
                    │  │ • ualgo_signal      │ │
                    │  │ • agent_heartbeat   │ │
                    │  └─────────────────────┘ │
                    │                          │
                    │  API Endpoints:           │
                    │  /setups/bot/*            │
                    │  /signals/*               │
                    │  /agents/*                │
                    │  /orchestrate/*           │
                    └────────────┬─────────────┘
                                 │
                    ┌────────────▼─────────────┐
                    │      frontend            │
                    │  /api/bot → ai-engine    │
                    │  /api/swarm → ai-engine  │
                    │  /api/Backtest → backend  │
                    │                          │
                    │  Binance WS (fiyat):     │
                    │  wss://stream.binance.com│
                    └──────────────────────────┘
```

## 4. Veri Akışı (Tam Entegrasyon)

### A. Trade Açılma Akışı
```
1. AI Agents analiz yapar (her 60s)
   alpha_scout     → Haber/sentiment analizi
   technical_analyst → EW+SMC setup taraması
   quant_lab       → İstatistiksel doğrulama
   risk_sentinel   → Risk değerlendirmesi

2. Orchestrator sinyal üretir
   → Tüm agent sonuçlarını birleştirir
   → Consensus voting (çoğunluk onayı)
   → confidence >= %70 ve R:R >= 3x → APPROVED
   → DB'ye kaydet (ualgo_signal tablosu)

3. Bot sinyal execute eder
   → Approved sinyalleri okur
   → Position sizing (%10 bakiye, %5 risk)
   → Binance MARKET order gönderir
   → SL + TP emirleri koyar (entry qty ile)
   → bot_trade tablosuna kaydet (reasoning dahil)

4. Frontend gösterir
   → /bot Trades tab: setup_type, reasoning, entries
   → /signals: sinyal akışı
   → /analysis: EW+SMC scan sonuçları
```

### B. DCA Akışı (Farklı Timeframe)
```
1. BTCUSDT 15m'de LONG sinyal → 0.010 BTC giriş
   SL1(0.010 @ $68k) + TP1(0.010 @ $72k)

2. BTCUSDT 1h'de LONG sinyal → 0.008 BTC ekleme (DCA)
   SL2(0.008 @ $69k) + TP2(0.008 @ $73k)

3. Position: 0.018 BTC
   Open Orders: 4 emir
   SL total: 0.010 + 0.008 = 0.018 = position ✓
   TP total: 0.010 + 0.008 = 0.018 = position ✓
```

### C. Verify Loop (15 saniye)
```
Her 15 saniyede:
1. Binance'den canlı pozisyonları çek
2. Bot state'teki trade'lerle karşılaştır
3. Pozisyon Binance'de yoksa → trade'i sil
4. Wallet cache güncelle
```

## 5. bots + ai-engine Birleştirme Planı

### Adım 1: bots servisini devre dışı bırak
Railway'de `bots` servisini durdur. ai-engine zaten tüm bot fonksiyonlarını yürütüyor.

### Adım 2: arbitrage-bot stratejisini agent olarak ekle
```python
# ai-engine/src/agents/arbitrage_agent.py
class ArbitrageAgent(BaseAgent):
    """Cross-exchange arbitrage fırsatlarını tarar."""
    async def analyze(self, symbol):
        # Binance vs diğer exchange fiyat farkı
        pass
```

### Adım 3: hedge-bot stratejisini agent olarak ekle
```python
# ai-engine/src/agents/hedge_agent.py
class HedgeAgent(BaseAgent):
    """Hedge pozisyon önerileri üretir."""
    async def analyze(self, symbol):
        # Korrelasyon analizi + hedge önerisi
        pass
```

## 6. Frontend-Backend Entegrasyon Matrisi

| Frontend Sayfa | Backend Servis | Binance Entegrasyon | DB Tablo |
|----------------|---------------|---------------------|----------|
| /bot Dashboard | ai-engine | REST: wallet, positions | bot_trade |
| /bot Trades | ai-engine | REST: trade history | bot_trade |
| /bot Scan | ai-engine | WS: candles | ualgo_signal |
| /bot Signals | ai-engine | - | ualgo_signal |
| /signals | ai-engine | WS: prices | ualgo_signal |
| /analysis | ai-engine | WS: candles + prices | daily_analysis |
| /indicators | ai-engine | WS: funding rates | - |
| /backtest | backend (C#) | REST: klines | - |
| /games | games | - | - |
| /school | school | - | - |

## 7. Sonuç ve Öneriler

### Hemen Yapılması Gerekenler
1. ✅ ai-engine → Postgres bağlantısı (YAPILDI)
2. ✅ bot_trade tablosu (YAPILDI)
3. ✅ Trade reasoning DB'ye kayıt (YAPILDI)
4. ⬜ bots servisini durdur (gereksiz kaynak tüketiyor)

### Kısa Vadede
5. ⬜ State'i tamamen DB'ye taşı (bot_state.json kaldır)
6. ⬜ User Data Stream'i production'da aktif et
7. ⬜ Frontend Trades tab gerçek zamanlı polling (5s)

### Orta Vadede
8. ⬜ arbitrage + hedge stratejilerini agent olarak ekle
9. ⬜ games ve school'u Binance demo ile entegre et
10. ⬜ Mobile app (Expo) push notification entegrasyonu
