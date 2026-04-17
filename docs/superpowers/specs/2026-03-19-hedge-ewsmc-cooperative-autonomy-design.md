# Hedge Bot & EW-SMC Bot Cooperative Autonomy Enhancement

**Date:** 2026-03-19
**Status:** Approved
**Approach:** B — Cooperative Autonomy (bağımsız ama koordineli)

## Problem Statement

Hedge Bot ve EW-SMC Bot şu an tamamen izole çalışıyor. Hedge Bot basit range tespiti yapıyor (20-bar high/low + ATR), EW-SMC Bot kendi sinyallerini üretip kendi başına trade açıyor. Hedge Agent sadece reaktif pozisyon savunması yapıyor. Aralarında koordinasyon yok, paylaşılan risk yönetimi yok, birbirlerinin analizlerinden yararlanmıyorlar.

## Solution: 3-Phase Enhancement

### Phase 1: Bot Güçlendirme (Bireysel Kalite)

#### 1A. Hedge Bot Algoritma İyileştirmesi

**Market Rejim Filtresi** (yeni modül: `market_regime.py`):
- ADX(14) > 25 → TRENDING → Hedge Bot range trade YAPMAZ
- ADX(14) < 20 → RANGING → Hedge Bot aktif (full position)
- ADX 20-25 arası → TRANSITION → küçük pozisyon (normal %50'si)
- ADX threshold'lar configurable (backtest ile optimize edilecek)
- Rejim kontrolü her scan cycle'da (5 dakika) yapılır

**Gelişmiş Range Tespiti:**
- Multi-TF onay: 4h range + 1h S/R zone confluence
- Volume profile: Yüksek hacim zone'ları = güçlü S/R
- OB/FVG entegrasyonu: Mevcut SMC indikatöründen S/R olarak yararlan
- Dinamik threshold: ATR bazlı touch threshold (sabit %0.3 yerine `ATR × 0.15`)

**Akıllı TP Hesaplama:**
- Dar range (<2%): Sadece TP1 (%100 qty), TP2 yok
- Normal range (2-5%): TP1 %60, TP2 %40 (mevcut)
- Geniş range (>5%): TP1 %50, TP2 %30, TP3 %20

**Dosyalar:**
- `ai-engine/src/services/hedge_bot.py` — Ana hedge bot
- `ai-engine/src/indicators/market_regime.py` — Yeni: ADX bazlı rejim tespiti
- `ai-engine/src/indicators/smc.py` — OB/FVG S/R olarak kullanım

#### 1B. EW-SMC Bot Sinyal Kalitesi

**Setup Kalite Sınıflandırması:**
- A+ Setup (confidence ≥ 0.80): Full position (%10 of balance)
- A Setup (confidence ≥ 0.65): Normal position (%7)
- B Setup (confidence ≥ 0.55): Küçük position (%4)
- C Setup (confidence < 0.55): SKIP

**Wave Kalite Skoru İyileştirmesi:**
- Fib uyumu: W2 retrace %50-61.8 arası = bonus +0.10
- Wave 3 extension ≥ 2.618 = bonus +0.05
- Multi-TF alignment: 4h ve 1h aynı yönde = bonus +0.15
- Volume confirmation: Wave 3'te artan hacim = bonus +0.10

**Confidence Hesaplama:**
- Base confidence = confluence_score (mevcut elliott_smc_setup.py'dan)
- Bonuslar base confidence'a eklenir → final_confidence
- Setup grade, final_confidence'a göre belirlenir (bonuslar dahil)
- min_confidence threshold: 0.50 → 0.55 (C-grade altı filtrelenir, bonuslar dahil)

**Dosyalar:**
- `ai-engine/src/services/bot/scanner.py` — Setup sınıflandırma
- `ai-engine/src/services/bot/executor.py` — Position sizing by grade
- `ai-engine/src/indicators/elliott_wave.py` — Wave kalite skoru
- `ai-engine/src/indicators/elliott_smc_setup.py` — Confluence scoring

#### 1C. Hedge Agent → Proaktif Hedge Engine

**Proaktif Tetikleyiciler:**

1. **Wave Context Hedge:** (Phase 1C'de sadece internal flag, Phase 3'te cross-bot event)
   - EW-SMC wave 5 tespit etti → "Zirve yaklaşıyor"
   - Mevcut LONG pozisyonlar için %30 koruyucu SHORT **otomatik** açar (urgency=high ise)
   - urgency=medium ise sadece log + Telegram uyarı (manual karar)

2. **Range Break Hedge:**
   - Hedge Bot range kırılması tespit etti
   - Kırılma yönünün tersindeki pozisyonları %50 azalt

3. **Correlation Hedge:**
   - BTC düşerken ALT LONG pozisyonları varsa
   - BTC SHORT ile portfolio hedge öner

4. **Funding Rate Proactive:**
   - Funding > +0.03% ve LONG pozisyon var
   - TP'yi sıkılaştır (mevcut TP × 0.8), SL'yi BE'ye yaklaştır

**Dosyalar:**
- `ai-engine/src/agents/hedge_agent.py` — Proaktif tetikleyiciler eklenir
- `ai-engine/src/services/bot/hedge_coord.py` — Hedge execution loop

---

### Phase 2: Koordinasyon Katmanı (MessageBus Entegrasyonu)

#### 2A. Cross-Bot MessageBus Events

**Yeni Topic'ler:**

| Topic | Publisher | Subscriber | Payload |
|-------|-----------|------------|---------|
| `position.opened` | EW-SMC | Hedge | symbol, direction, qty, entry, sl, tp |
| `position.tp1_hit` | EW-SMC | Hedge | symbol, new_sl (BE), remaining_qty |
| `position.closed` | EW-SMC | Hedge | symbol, direction, pnl, exit_reason |
| `hedge.opened` | Hedge | EW-SMC | symbol, direction, qty, range_high, range_low |
| `hedge.closed` | Hedge | EW-SMC | symbol, direction, pnl |
| `hedge.range_update` | Hedge | EW-SMC | symbol, new_support, new_resistance |
| `portfolio.snapshot` | Both | Both | total_balance, used_margin, open_pnl, drawdown_pct |

**Senkronizasyon Garantileri:**
- In-memory event dispatch (no network hop) — tüm bot'lar aynı asyncio event loop'ta
- Monotonic event sequence counter (per-topic, gap detection ile)
- OrderSealGuard: sembol bazlı atomic lock (acquire → publish → release)
- Event delivery: fire-and-forget (async callback), timeout 100ms, fallback: log + continue
- Crash recovery: bot restart'ta son sequence number'ı DB'den yükle, gap varsa re-sync
- `hedge.range_update` throttle: aynı sembol için max 1 event / 5 dakika

**Dosyalar:**
- `ai-engine/src/core/message_bus.py` — Yeni topic'ler + sequence counter
- `ai-engine/src/services/bot/orchestrator_core.py` — Event publish
- `ai-engine/src/services/hedge_bot.py` — Event subscribe + publish

#### 2B. Shared Portfolio Risk Budget

**PortfolioRiskManager** (yeni modül: `portfolio_risk.py`):
- `total_risk_budget = available_balance × max_portfolio_risk_pct`
- Default allocation: EW-SMC %60 / Hedge %40
- Dinamik rebalance (market rejime göre, her 5 dakika kontrol):
  - ADX > 25 (trending): EW-SMC %75 / Hedge %25
  - ADX 20-25 (transition): Default %60/%40 korunur
  - ADX < 20 (ranging): EW-SMC %35 / Hedge %65
- Circuit breaker:
  - Portfolio drawdown > %3 (peak-to-trough, unrealized+realized) → yeni pozisyon yasak
  - Portfolio drawdown > %5 → kill switch: tüm pozisyonlar market order ile kapatılır
  - Kill switch recovery: sadece manual deactivation (admin endpoint)
  - Drawdown hesaplama: session başından itibaren peak equity tracking

**Dosyalar:**
- `ai-engine/src/core/portfolio_risk.py` — Yeni: Risk budget manager
- `ai-engine/src/services/bot/executor.py` — Risk budget kontrolü
- `ai-engine/src/services/hedge_bot.py` — Risk budget kontrolü

#### 2C. SharedWalletService

**Mevcut:** Her bot kendi wallet cache → 60s polling
**Yeni:** Tek SharedWalletService → 5s WebSocket update

- Tek Binance bağlantısı (rate limit koruması)
- Event-driven güncelleme (order fill → anında wallet update)
- Her iki bot aynı cache'i okur — aynı asyncio process içinde module-level singleton
- Thread-safety: asyncio Lock ile korunan dict (GIL yetmez, explicit lock gerekli)
- Concurrency model: Tek process, asyncio tasks (thread yok)

**Dosyalar:**
- `ai-engine/src/services/shared_wallet.py` — Yeni: Singleton wallet service
- `ai-engine/src/services/bot/orchestrator_core.py` — SharedWallet kullanımı
- `ai-engine/src/services/hedge_bot.py` — SharedWallet kullanımı

---

### Phase 3: Akıllı Sinerji (Birbirlerini Güçlendirme)

#### 3A. Wave-Aware Hedge

EW-SMC wave context bilgisini Hedge Bot'a aktarır:
- Bullish wave → LONG pozisyon büyüt, SHORT küçült
- Wave 5 zirvesi → Proaktif SHORT hedge hazırla
- Wave 2 correction → Range desteğinde agresif LONG

**Event:** `ew.wave_context` → `{symbol, wave_count, w1_high, w1_low, w2_low, w3_high, w4_low, target, trend, confidence, fibonacci_levels}`

#### 3B. Range-Informed EW-SMC

Hedge Bot range bilgisini EW-SMC'ye aktarır:
- Wave 2 correction hedefi range desteğiyle örtüşüyorsa → confidence +0.15
- Range kırılması → Wave 3 başlangıcı olabilir → tarama önceliği artır
- Range EQ noktası → Potansiyel FVG midpoint confluence

**Event:** `hedge.range_update` → `{symbol, support, resistance, strength, volume_profile}`

#### 3C. Birleşik Backtest Engine

- Aynı tarih aralığında iki bot simüle et
- Paylaşılan balance ile portfolio etkisini ölç
- Metrikler: Combined Sharpe, Max Drawdown, Correlation
- Sinerji skoru: Combined PnL vs (EW-SMC alone + Hedge alone)
- UI: Karşılaştırmalı equity curve grafik

**Dosyalar:**
- `ai-engine/src/services/combined_backtest.py` — Yeni: İkili bot simülasyonu
- `backend/src/FinancePlatform.Infrastructure/Services/BacktestEngineService.cs` — Combined mode endpoint
- `frontend/app/backtest/page.tsx` — Combined backtest UI

---

## File Impact Summary

### New Files
| File | Phase | Purpose |
|------|-------|---------|
| `ai-engine/src/indicators/market_regime.py` | 1A | ADX bazlı market rejim tespiti |
| `ai-engine/src/core/portfolio_risk.py` | 2B | Paylaşılan risk budget yönetimi |
| `ai-engine/src/services/shared_wallet.py` | 2C | Singleton wallet cache |
| `ai-engine/src/services/combined_backtest.py` | 3C | İkili bot backtest simülasyonu |

### Modified Files
| File | Phase | Changes |
|------|-------|---------|
| `ai-engine/src/services/hedge_bot.py` | 1A, 2A, 2B, 2C | Rejim filtresi, OB/FVG S/R, events, risk budget |
| `ai-engine/src/services/bot/scanner.py` | 1B | Setup kalite sınıflandırması |
| `ai-engine/src/services/bot/executor.py` | 1B, 2B | Position sizing by grade, risk budget |
| `ai-engine/src/indicators/elliott_wave.py` | 1B | Wave kalite skoru iyileştirmesi |
| `ai-engine/src/indicators/elliott_smc_setup.py` | 1B | Confluence scoring güçlendirmesi |
| `ai-engine/src/agents/hedge_agent.py` | 1C | Proaktif tetikleyiciler |
| `ai-engine/src/services/bot/hedge_coord.py` | 1C, 2A | Wave context hedge, event subscribe |
| `ai-engine/src/core/message_bus.py` | 2A | Yeni topic'ler, sequence counter |
| `ai-engine/src/services/bot/orchestrator_core.py` | 2A, 2C | Event publish, SharedWallet |

---

## Risk & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Market rejim yanlış tespiti | Hedge Bot trending markette çalışmaz | ADX threshold'lar backtest ile optimize |
| MessageBus event kaybı | Bot'lar arası senkronizasyon bozulur | Sequence counter + retry + fallback polling |
| SharedWallet race condition | İki bot aynı anda trade açar, balance yetersiz | OrderSealGuard + atomic balance check |
| Proaktif hedge yanlış tetiklenme | Gereksiz pozisyon açılması | min_urgency threshold + 60s cooldown + conflict priority matrix |
| Çoklu hedge trigger çakışması | Double-hedge, overexposure | Priority sırası + sembol bazlı cooldown |
| EW-SMC henüz sinyal üretmedi | Hedge Bot wave context'siz kalır | Fallback: mevcut bağımsız range trade davranışı korunur |
| Combined backtest karmaşıklığı | Yanlış sinerji skoru | Faz 3 sadece Faz 1+2 tamamen test edildikten sonra |

## Success Criteria

**Phase 1 (backtest parametreleri: 2025-01 → 2026-03, $10K başlangıç, BTC+ETH+SOL):**
- Hedge Bot win rate ≥ %55 (ranging market dönemleri)
- EW-SMC C-grade sinyal oranı < %20 (tüm sinyallerin yüzdesi, rolling 30 gün)
- Market rejim filtresi: trending dönemde Hedge Bot sıfır trade açmış olmalı

**Phase 2:**
- Cross-bot event latency < 50ms (in-process async dispatch)
- Shared wallet sync delta < 5s (Binance fill → cache update)
- Portfolio risk budget: iki bot toplam allocation > %100 olamaz (hard constraint)

**Phase 3:**
- Combined Sharpe > arithmetic mean(EW-SMC Sharpe, Hedge Sharpe)
- Sinerji skoru: Combined PnL ≥ sum(individual PnLs) × 0.95 (sinerji zarar vermemeli)

## Hedge Trigger Conflict Resolution

Birden fazla tetikleyici aynı anda fire ederse:
1. **Kill switch** → en yüksek öncelik (her şeyi durdur)
2. **Wave Context Hedge** → ikinci öncelik (stratejik)
3. **Range Break Hedge** → üçüncü (taktiksel)
4. **Correlation Hedge** → dördüncü (portfolio seviyesi)
5. **Funding Rate** → en düşük (pasif TP/SL ayarlaması)

Aynı sembolde 60 saniye cooldown: bir tetikleyici çalıştıktan sonra diğerleri bekler.

## Implementation Order

```
1A (Market Regime + Range Tespiti)
  → 1B (EW-SMC Sinyal Kalitesi)
    → 1C (Proaktif Hedge Engine)
      → 2A (MessageBus Events)
        → 2B (Portfolio Risk Budget)
          → 2C (SharedWalletService)
            → 3A (Wave-Aware Hedge)
              → 3B (Range-Informed EW-SMC)
                → 3C (Birleşik Backtest)
```

Her adım tamamlandıktan sonra:
- Unit test + integration test
- Mevcut backtest'lerle regresyon kontrolü
- Paper mode'da 24 saat çalıştırma (Phase 2-3 için)

## Dependencies

- Phase 2 → Phase 1 tamamlanmalı
- Phase 3 → Phase 2 tamamlanmalı
- Backend değişikliği minimal (sadece Phase 3C backtest endpoint)
- Frontend değişikliği minimal (sadece Phase 3C backtest UI)
