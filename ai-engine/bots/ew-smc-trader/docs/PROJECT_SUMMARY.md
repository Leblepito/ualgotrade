# Project Summary - uAlgoTrade Bot

## 📋 Proje Özeti

**uAlgoTrade Bot**, Elliott Wave teorisi ve Smart Money Concepts (SMC) analizini birleştiren otomatik bir cryptocurrency trading botu MVP'sidir.

### Temel Bilgiler

| Özellik | Değer |
|---------|-------|
| **Versiyon** | 1.0.0 (MVP) |
| **Dil** | Python 3.9+ |
| **Exchange** | Binance (simülasyon) |
| **Trading Modu** | Paper Trading |
| **Lisans** | MIT |

---

## 🏗️ Mimari Diyagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         MAIN.PY                                 │
│                    (Orchestrator)                               │
└───────────────────────────┬─────────────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        │                   │                   │
        ▼                   ▼                   ▼
┌───────────────┐   ┌───────────────┐   ┌───────────────┐
│     CORE      │   │   ANALYSIS    │   │   TRADING     │
│               │   │               │   │               │
│ • Exchange    │   │ • EW Analyzer │   │ • Position    │
│ • Data Mgr   │   │ • SMC Analyzer│   │ • Risk Mgr    │
│ • Logger     │   │ • Signal Gen  │   │ • Paper Trader│
└───────┬───────┘   └───────┬───────┘   └───────┬───────┘
        │                   │                   │
        └───────────────────┴───────────────────┘
                            │
                            ▼
                    ┌───────────────┐
                    │    UTILS      │
                    │               │
                    │ • Indicators  │
                    │ • Helpers     │
                    └───────────────┘
                            │
        ┌───────────────────┴───────────────────┐
        │                                       │
        ▼                                       ▼
┌───────────────┐                       ┌───────────────┐
│    CONFIG     │                       │     DATA      │
│               │                       │               │
│ • config.yaml │                       │ • trade_hist  │
│ • rules.yaml  │                       │ • perf_log    │
│ • .env        │                       │ • state.json  │
└───────────────┘                       └───────────────┘
```

---

## 📦 Modül Açıklamaları

### Core Modülleri

| Modül | Dosya | Açıklama |
|-------|-------|----------|
| **Logger** | `core/logger.py` | Loguru tabanlı structured logging. Daily rotation, error separation. |
| **Exchange Manager** | `core/exchange.py` | Binance API wrapper (ccxt). Simulation mode, paper balance tracking. |
| **Data Manager** | `core/data_manager.py` | OHLCV fetch, preprocessing, caching, indicator calculation. |

### Analysis Modülleri

| Modül | Dosya | Açıklama |
|-------|-------|----------|
| **Elliott Wave** | `analysis/elliott_wave.py` | 5-wave impulse detection, hard rule validation, wave signals. |
| **SMC** | `analysis/smc.py` | Order Blocks, FVG, BOS/CHOCH, premium/discount zones. |
| **Signal Generator** | `analysis/signal_generator.py` | Score combination, entry validation, SL/TP calculation. |

### Trading Modülleri

| Modül | Dosya | Açıklama |
|-------|-------|----------|
| **Position** | `trading/position.py` | Position dataclass, PnL tracking, exit conditions. |
| **Risk Manager** | `trading/risk_manager.py` | Trade validation, position sizing, daily limits. |
| **Paper Trader** | `trading/paper_trader.py` | Simulated execution, performance tracking, state persistence. |

### Utility Modülleri

| Modül | Dosya | Açıklama |
|-------|-------|----------|
| **Indicators** | `utils/indicators.py` | ATR, RSI, ADX, EMA, ZigZag, Fibonacci, swing detection. |
| **Helpers** | `utils/helpers.py` | Config loading, formatting, validation, calculations. |

---

## 🔄 Veri Akışı

```
1. Data Fetch
   Exchange → DataManager → OHLCV DataFrame
                              │
                              ▼
2. Analysis
   DataFrame → ElliottWaveAnalyzer → EW Result (score, waves, signals)
   DataFrame → SMCAnalyzer → SMC Result (score, OB, FVG, signals)
                              │
                              ▼
3. Signal Generation
   EW Result + SMC Result → SignalGenerator → Trading Signal
                                                │
                                                ▼
4. Trade Execution
   Signal → RiskManager (validate) → PaperTrader (execute)
                                          │
                                          ▼
5. Position Management
   Open Position → Update PnL → Check SL/TP → Close if triggered
                                                    │
                                                    ▼
6. Logging & Persistence
   Trade → trade_history.json
   Performance → performance_log.csv
   State → paper_trader_state.json
```

---

## 🛠️ Kullanılan Teknolojiler

### Core Dependencies

| Paket | Versiyon | Kullanım |
|-------|----------|----------|
| `ccxt` | Latest | Exchange API wrapper |
| `pandas` | Latest | Data manipulation |
| `numpy` | Latest | Numerical operations |
| `pyyaml` | Latest | Config parsing |
| `python-dotenv` | Latest | Environment variables |
| `loguru` | Latest | Logging |
| `aiohttp` | Latest | Async HTTP (future) |

### Development

| Araç | Kullanım |
|------|----------|
| `pytest` | Testing |
| `git` | Version control |

---

## 📊 Sinyal Üretim Formülü

### Final Score Hesaplama

```python
final_score = (EW_score × 0.40) + (SMC_score × 0.35) + (AI_confidence × 100 × 0.25)
```

### Entry Koşulları

```python
entry_conditions = {
    'final_score': >= 65,
    'ew_score': >= 50,
    'smc_score': >= 40,
    'ai_confidence': >= 0.70
}
```

### SMC Confluence Tiers

| Tier | Min Score | Gerekli Elementler |
|------|-----------|--------------------|
| Tier 1 | 80 | OB + FVG + BOS |
| Tier 2 | 60 | OB + FVG veya OB + BOS |
| Tier 3 | 40 | OB veya FVG |
| Tier 4 | < 40 | Herhangi biri |

---

## ⚙️ Risk Yönetimi Parametreleri

| Parametre | Varsayılan | Açıklama |
|-----------|------------|----------|
| `max_risk_per_trade` | 2% | Trade başına maksimum risk |
| `max_daily_loss` | 5% | Günlük maksimum kayıp |
| `max_open_positions` | 3 | Maksimum eşzamanlı pozisyon |
| `default_stop_loss` | 2% | Varsayılan stop-loss |
| `default_take_profit` | 6% | Varsayılan take-profit (1:3 RR) |
| `max_position_size` | 30% | Maksimum pozisyon boyutu |

---

## 📁 Çıktı Dosyaları

### trade_history.json
```json
{
  "export_time": "2026-03-01T12:00:00",
  "total_trades": 10,
  "performance_summary": {...},
  "trades": [
    {
      "id": "pos_xxx",
      "symbol": "BTC/USDT",
      "side": "LONG",
      "entry_price": 50000,
      "exit_price": 51500,
      "pnl": 150,
      "pnl_pct": 3.0,
      ...
    }
  ]
}
```

### performance_log.csv
```csv
timestamp,balance,total_pnl,total_trades,win_rate,max_drawdown
2026-03-01T12:00:00,10150,150,10,0.6,0.02
```

---

## 🛣️ MVP Kapsamı

### ✅ MVP'de Var

- [x] Elliott Wave analizi (temel)
- [x] SMC analizi (OB, FVG, BOS/CHOCH)
- [x] Signal generation
- [x] Paper trading
- [x] Risk management
- [x] Performance tracking
- [x] State persistence
- [x] Binance entegrasyonu (simülasyon)
- [x] Comprehensive logging
- [x] Unit/integration tests

### ❌ MVP'de Yok (Sonraki Fazlar)

- [ ] Live trading
- [ ] Backtest modu
- [ ] Gate.io entegrasyonu
- [ ] ML model (gerçek AI)
- [ ] Web dashboard
- [ ] Telegram alerts
- [ ] Multi-account
- [ ] Trailing stop

---

## 📈 Performans Beklentileri

### Sistem Gereksinimleri

| Metrik | Değer |
|--------|-------|
| Memory | ~100-200 MB |
| CPU | < 5% (idle) |
| Network | ~1 MB/dakika |
| Disk (logs) | ~10 MB/gün |

### Analiz Süreleri

| İşlem | Süre |
|-------|------|
| Data fetch | ~1-2s |
| EW Analysis | ~0.5s |
| SMC Analysis | ~0.5s |
| Signal generation | ~0.1s |
| Total cycle | ~3-4s |

---

## 🔮 Gelecek Geliştirmeler

### Faz 2 (Kısa Vadeli)
1. Gate.io entegrasyonu
2. Backtest modu
3. Multi-timeframe analiz
4. Gelişmiş EW kuralları

### Faz 3 (Orta Vadeli)
1. ML model entegrasyonu
2. Live trading (dikkatli!)
3. Web dashboard
4. Advanced alerts

### Faz 4 (Uzun Vadeli)
1. Portfolio optimization
2. Social trading features
3. Strategy marketplace
4. Mobile app

---

## 📞 Destek

Sorularınız için:
- GitHub Issues
- Documentation
- Code comments

---

**Son Güncelleme**: 2026-03-01
**Versiyon**: 1.0.0 MVP
