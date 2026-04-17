# 📊 uAlgoTra Trading Bot - MVP Analiz Raporu

**Tarih:** 1 Mart 2026  
**Versiyon:** MVP Faz 1  
**Analiz Kapsamı:** Excel Sistemi + Python Bot + AI Agent Talimatları

---

## 1. Executive Summary

### 🎯 Proje Özeti
uAlgoTra, Elliott Wave (EW) ve Smart Money Concepts (SMC) stratejilerini birleştiren bir kripto/forex trading botudur. Sistem Excel tabanlı parametre yönetimi ve Python execution engine'den oluşur.

### 📈 Mevcut Durum
| Bileşen | Durum | Tamamlanma |
|---------|-------|------------|
| Excel Kural Sistemi | ✅ Tamamlandı | 100% |
| Python Bot (v2.0) | ⚠️ Kısmi | 65% |
| Paper Trading | ✅ Çalışıyor | 90% |
| Risk Management | ⚠️ Temel | 60% |
| ML Integration | ❌ Simülasyon | 20% |
| Arbitrage Bot | ❌ Eksik | 0% |

### 🚀 MVP Önerisi
**Faz 1 Hedefi:** Sadece Binance Futures + Paper Trading + Temel EW-SMC kuralları
- **Süre:** 2-3 hafta
- **Öncelik:** Stabilite > Özellik

---

## 2. Excel Sistem Analizi (Sheet by Sheet)

### 📋 Sheet Listesi (16 Aktif Sheet)

| # | Sheet Adı | Satır | Sütun | Amaç | MVP İçin |
|---|-----------|-------|-------|------|----------|
| 1 | DASHBOARD | 31 | 9 | Ana KPI paneli, bot durumu | ✅ Gerekli |
| 2 | RISK CALC | 56 | 6 | Pozisyon boyutu, SL/TP hesaplama | ✅ Kritik |
| 3 | BACKTEST LOG | 26 | 14 | Geçmiş trade arşivi | ⚠️ Sonra |
| 4 | BOT LIVE LOG | 25 | 16 | Canlı pozisyon takibi | ✅ Gerekli |
| 5 | ML METRICS | 40 | 8 | Model performans metrikleri | ❌ Faz 2 |
| 6 | INDICATOR OPT | 26 | 12 | EW+SMC parametre optimizasyonu | ✅ Kritik |
| 7 | REVENUE | 30 | 10 | Gelir takibi | ❌ İlgisiz |
| 8 | CUSTOMERS | 14 | 10 | Müşteri yönetimi | ❌ İlgisiz |
| 9 | SCHOOL & GAMES | 19 | 8 | Eğitim/oyun metrikleri | ❌ İlgisiz |
| 10 | ML EXPORT | 25 | 15 | AI eğitim verisi formatı | ⚠️ Sonra |
| 11 | EW RULES | 30 | 12 | Elliott Wave kuralları | ✅ Kritik |
| 12 | SMC RULES | 27 | 10 | SMC kuralları | ✅ Kritik |
| 13 | SIGNAL ENGINE | 19 | 14 | Sinyal karar motoru | ✅ Kritik |
| 14 | BOT CODE | 9 | 2 | Python kod referansı | ⚠️ Referans |
| 15 | API CONFIG | 38 | 4 | API key yönetimi | ✅ Gerekli |
| 16 | SETUP GUIDE | 27 | 3 | Kurulum talimatları | ⚠️ Referans |

### 🔑 MVP için Kritik Sheet'ler
1. **RISK CALC** - Position sizing formülleri
2. **INDICATOR OPT** - EW ve SMC parametreleri
3. **EW RULES** - Elliott Wave kuralları
4. **SMC RULES** - Smart Money kuralları
5. **SIGNAL ENGINE** - Sinyal ağırlıkları ve eşik değerleri
6. **API CONFIG** - Exchange bağlantı ayarları

---

## 3. Kritik Elliott Wave Kuralları (MVP Top 10)

### 🔴 HARD RULES (İhlal = Sinyal İptali)

| ID | Kural | Formül | Değer | MVP Öncelik |
|----|-------|--------|-------|-------------|
| **R1** | Wave 2 Limiti | W2_low > W1_start | max 0.618 | ⭐⭐⭐ Kritik |
| **R2** | Wave 3 En Kısa Olamaz | W3_len > W1_len AND W3_len > W5_len | min 1.618x | ⭐⭐⭐ Kritik |
| **R3** | Wave 4 Overlap Yasak | W4_low > W1_high | max 0.382 | ⭐⭐⭐ Kritik |

### 🟡 GUIDELINES (Skor Bonusu)

| ID | Kural | Formül | Değer | MVP Öncelik |
|----|-------|--------|-------|-------------|
| **G1** | W3 Fibonacci Extension | W3_ext ≥ 1.618 * W1_len | 1.618/2.618/3.618 | ⭐⭐⭐ |
| **G2** | W5 = W1 Uzunluğu | W5_len ≈ W1_len | ratio=1.0 | ⭐⭐ |
| **G3** | Alternation | W2_type ≠ W4_type | Sharp vs Flat | ⭐ |
| **G4** | Fib Retrace Seviyeleri | W2: 50-61.8%, W4: 23.6-38.2% | ±2.5% tol | ⭐⭐ |

### 🔧 FILTERS

| ID | Filtre | Parametre | Değer | MVP Öncelik |
|----|--------|-----------|-------|-------------|
| **Z1** | ZigZag Filtre | Depth/Dev/Backstep | 12/5%/3 | ⭐⭐⭐ |
| **Z2** | ADX Trend Filtresi | ADX > min | 25 | ⭐⭐ |
| **Z3** | Min Bars Between | bars_between ≥ | 3 | ⭐⭐ |

### 📊 EW Skor Formülü
```python
EW_Score = (Hard_Rule_Pass × 50) + (Guideline_Match × 30) + (Volume_Confirm × 20)
Min_Entry_Score = 60/100
```

### 🎯 Wave Signal Matrisi (MVP için önemli)

| Dalga | Sinyal | Yön | Güç | SL Pozisyonu | TP Hedefi |
|-------|--------|-----|-----|--------------|-----------|
| Wave 2 Sonu | STRONG BUY | LONG | 90 | W1 başlangıcı altı | W3 = 1.618x W1 |
| Wave 3 İçi | BUY (Trend) | LONG | 85 | W2 dip altı | W3 = 2.618x W1 |
| Wave 5 Sonu | STRONG SELL | SHORT | 90 | W5 zirve üstü | ABC correction |
| Wave C Sonu | REVERSAL BUY | LONG | 85 | C dip altı | Yeni impulse W1 |

---

## 4. Kritik SMC Kuralları (MVP Top 10)

### 🏛️ Order Block (OB) Kuralları

| ID | Konsept | Tespit Koşulu | Skor | MVP Öncelik |
|----|---------|---------------|------|-------------|
| **OB1** | Bullish OB | Son düşüş mumu öncesi yükseliş + 3 mum güç | 25 | ⭐⭐⭐ |
| **OB2** | Bearish OB | Son yükseliş mumu öncesi düşüş + 3 mum güç | 25 | ⭐⭐⭐ |
| **OB3** | OB Mitigation | Fiyat OB'nin %50'sine dokundu | 20 | ⭐⭐ |

### 📊 Fair Value Gap (FVG) Kuralları

| ID | Konsept | Tespit Koşulu | Skor | MVP Öncelik |
|----|---------|---------------|------|-------------|
| **FVG1** | Bullish FVG | candle1_high < candle3_low, gap ≥ 10 pip | 20 | ⭐⭐⭐ |
| **FVG2** | Bearish FVG | candle1_low > candle3_high, gap ≥ 10 pip | 20 | ⭐⭐⭐ |

### 🔄 Yapı Kuralları

| ID | Konsept | Tespit Koşulu | Skor | MVP Öncelik |
|----|---------|---------------|------|-------------|
| **BOS1** | Break of Structure | close > prev_swing_high, swing ≥ 30 pip | 15 | ⭐⭐⭐ |
| **CHOCH1** | Change of Character | Uptrend'de first swing low kırılımı | 20 | ⭐⭐⭐ |
| **LIQ1** | Liquidity Sweep | Wick > equal_highs + close geri döndü | 15 | ⭐⭐ |
| **PZ1** | Premium/Discount Zone | Fib %50 üstü=Premium, altı=Discount | 10 | ⭐⭐ |

### 📊 SMC Skor Formülü
```python
SMC_Score = OB(25) + FVG(20) + BOS_CHOCH(20) + Liquidity(15) + Zone(10) + Mitigation(10)
# Range: 0-100
```

### 🎯 SMC Confluence Tiers

| Tier | Koşullar | Min Skor | Pozisyon |
|------|----------|----------|----------|
| TIER 1 - FULL | OB + FVG + BOS/CHOCH + Zone | ≥80 | %100 |
| TIER 2 - STRONG | OB + (FVG veya BOS) + Zone | 60-79 | %75 |
| TIER 3 - MODERATE | OB + tek konfirmasyon | 40-59 | %50 |
| TIER 4 - WEAK | Tek SMC sinyali | <40 | ⛔ NO TRADE |

---

## 5. Signal Generation Mantığı

### ⚖️ Sinyal Ağırlıkları (SIGNAL ENGINE Sheet)

| Bileşen | Ağırlık | Hücre |
|---------|---------|-------|
| EW Score | 40% | B5 |
| SMC Score | 35% | E5 |
| AI Confidence | 25% | H5 |

### 📐 Nihai Skor Formülü
```python
Final_Score = (EW_Score × 0.40) + (SMC_Score × 0.35) + (AI_Conf × 100 × 0.25)
```

### ✅ Giriş Koşulları (TÜMÜ sağlanmalı)

| Koşul | Eşik | Hücre |
|-------|------|-------|
| Final Score | ≥ 65 | B6 |
| EW Score | ≥ 50 | E6 |
| SMC Score | ≥ 40 | H6 |
| AI Confidence | ≥ 0.70 | K6 |
| Yön Uyumu | EW dir = SMC dir | - |

### 📊 Trade Sizing Tablosu

| Final Score | Karar | Pozisyon % |
|-------------|-------|------------|
| ≥ 80 | FULL ENTRY | 100% |
| 65-79 | ENTRY | 75% |
| < 65 | NO TRADE | 0% |

### ⚙️ Operasyonel Limitler

| Limit | Değer | Hücre |
|-------|-------|-------|
| Max Daily Signals | 5 | B7 |
| Cooldown (bars) | 3 | E7 |
| Aynı Yön Max | 2 | - |
| Max Korelasyon | 0.75 | E53 (RISK CALC) |

---

## 6. Risk Management Kuralları

### 💰 Account Settings (RISK CALC Sheet)

| Parametre | Değer | Hücre |
|-----------|-------|-------|
| Account Balance | $10,000 | B5 |
| Leverage | 10x | B6 |
| Max Risk Per Trade | 1.5% | E5 |
| Max Daily Loss | 5% | E6 |
| Max Open Positions | 3 | E7 |
| Compounding | YES | E8 |

### 📐 Position Sizing Formülleri

```python
# Risk Amount
Risk_Amount = Account_Balance × (Max_Risk_Pct / 100)
# Örnek: $10,000 × 0.015 = $150

# SL Distance
SL_Distance = abs(Entry_Price - Stop_Loss_Price)
# Örnek: |95000 - 93000| = $2,000

# Position Size (Units)
Position_Units = Risk_Amount / SL_Distance
# Örnek: $150 / $2,000 = 0.075 BTC

# Notional Value
Position_Notional = Position_Units × Entry_Price
# Örnek: 0.075 × $95,000 = $7,125

# Margin Required
Margin_Required = Position_Notional / Leverage
# Örnek: $7,125 / 10 = $712.50
```

### 🔄 Trailing Stop Ayarları

| Parametre | Değer | Hücre |
|-----------|-------|-------|
| Trailing Active | YES | B47 |
| Activation | 0.5x SL dist | B48 |
| Step | 0.2x SL dist | B49 |
| Break Even | TP1'de entry'e taşı | - |

### 🎯 Partial Take Profit

| Level | Pozisyon % | Hücre |
|-------|------------|-------|
| TP1 | 40% | E47 |
| TP2 | 35% | E48 |
| TP3 | 25% (runner) | E49 |

### 📊 ATR-Based Dynamic SL/TP

| Parametre | Değer | Hücre |
|-----------|-------|-------|
| ATR Period | 14 | B53 |
| ATR Multiplier (SL) | 1.5 | B54 |
| ATR Multiplier (TP) | 3.0 | B55 |
| Max SL Limit | 3% | B56 |

```python
# Dynamic SL Calculation
SL_Distance = min(ATR × ATR_Multiplier_SL, Entry × Max_SL_Limit)
TP1_Distance = ATR × ATR_Multiplier_TP
TP2_Distance = ATR × ATR_Multiplier_TP × 1.5
TP3_Distance = ATR × ATR_Multiplier_TP × 2.5
```

---

## 7. Mevcut Python Bot Analizi (ew_smc_trading_bot.py)

### 📂 Kod Yapısı

```
ew_smc_trading_bot.py (~650 satır)
├── Imports & Constants
├── Enums (Direction, TradeStatus)
├── Dataclasses
│   ├── EWParams
│   ├── SMCParams
│   ├── RiskParams
│   ├── SignalParams
│   ├── Signal
│   └── Position
├── ExcelParamReader (Excel okuma)
├── ElliotWaveAnalyzer (EW analiz motoru)
├── SMCAnalyzer (SMC analiz motoru)
├── RiskManager (Risk yönetimi)
├── SignalEngine (Sinyal üretimi)
├── ExchangeConnector (Binance API)
├── ExcelWriter (Excel yazma)
└── EWSMCTradingBot (Ana bot sınıfı)
```

### ✅ Zaten Implement Edilmiş Özellikler

| Özellik | Durum | Kalite |
|---------|-------|--------|
| Excel parametre okuma | ✅ | ⭐⭐⭐ İyi |
| ZigZag pivot detection | ✅ | ⭐⭐ Temel |
| Impulse wave validation | ✅ | ⭐⭐ Temel |
| EW Hard Rules (R1, R2, R3) | ✅ | ⭐⭐⭐ İyi |
| Order Block detection | ✅ | ⭐⭐ Temel |
| FVG detection | ✅ | ⭐⭐ Temel |
| BOS/CHOCH detection | ✅ | ⭐⭐ Temel |
| Premium/Discount zone | ✅ | ⭐⭐⭐ İyi |
| Position sizing | ✅ | ⭐⭐⭐ İyi |
| Dynamic SL/TP (ATR) | ✅ | ⭐⭐⭐ İyi |
| Trailing stop | ✅ | ⭐⭐ Temel |
| Partial close (TP1/TP2/TP3) | ✅ | ⭐⭐⭐ İyi |
| Binance Spot/Futures | ✅ | ⭐⭐⭐ İyi |
| Paper trading mode | ✅ | ⭐⭐⭐ İyi |
| Simulation data fallback | ✅ | ⭐⭐⭐ İyi |
| Excel signal logging | ✅ | ⭐⭐ Temel |

### ❌ Eksik veya Geliştirilmesi Gereken Özellikler

| Özellik | Öncelik | Açıklama |
|---------|---------|----------|
| **Volume confirmation** | ⭐⭐⭐ | EW kurallarında G5 (volume decrease) eksik |
| **Wave degree handling** | ⭐⭐ | Sadece tek degree, nested waves yok |
| **ABC correction detection** | ⭐⭐⭐ | Corrective wave analizi eksik |
| **Liquidity sweep** | ⭐⭐ | LIQ1 kuralı tam implement değil |
| **Correlation check** | ⭐⭐ | Aynı anda açık pozisyon korelasyonu |
| **ML model integration** | ⭐ | Şu an simüle edilmiş AI confidence |
| **Backtest mode** | ⭐⭐ | Argparse var ama implement yok |
| **Error recovery** | ⭐⭐⭐ | Exception handling zayıf |
| **State persistence** | ⭐⭐ | Bot restart sonrası pozisyon kaybı |
| **Logging detail** | ⭐⭐ | Trade kararları için detaylı log eksik |

### 🐛 Kod Hataları / İyileştirme Gereken Yerler

#### 1. Syntax Errors (Mevcut kodda)
```python
# find_zigzag_pivots metodunda indentation hatası
if i - last_idx >= self.params.min_bars_between:
    pivots.append({'index':i,'price':ch,'type':'high'})  # Bu satır eksik indent
    last_type,last_price,last_idx = 'high',ch,i
```

#### 2. Order Block Detection Sorunu
```python
# detect_order_blocks metodunda loop mantığı düzeltilmeli
for j in range(i-1, max(i-lb,0), -1):
    if df.iloc[j]['close'] < df.iloc[j]['open']:
        obs.append(...)  # break eksik!
        break  # Bu eklenmeli
```

#### 3. AI Confidence Simülasyonu
```python
# Gerçek ML modeli yerine basit formül kullanılıyor
ai_c = round(min(max((ew_s/100*0.4+smc_s/100*0.4)*0.8+0.1, 0), 1), 2)
# Bu MVP için OK ama gerçek ML entegrasyonu gerekli
```

#### 4. Excel Cell Mapping Uyumsuzlukları
```python
# RISK CALC sheet'ten okunan hücreler bazen yanlış
# B47, B48, B49 Excel'de trailing stop için ama kodda farklı satırlar
```

### 🔧 Excel Sistemi ile Uyumsuz Noktalar

| Konu | Excel | Kod | Düzeltme |
|------|-------|-----|----------|
| EW Skor Formülü | (Hard×50)+(Guide×30)+(Vol×20) | Farklı hesaplama | ✅ Formül güncellenmeli |
| SMC Mitigation | OB %50 touch | Implement yok | ✅ Eklenmeli |
| Wave Signal Matrix | Dalga başına sinyal | Genel sinyal | ⚠️ Detaylandırılmalı |
| CHOCH 2-candle confirm | 2 mum bekleme | 1 mum | ✅ Düzeltilmeli |

---

## 8. MVP Sistem Mimarisi

### 📁 Önerilen Klasör Yapısı

```
u2algo_bot/
├── config/
│   ├── config.yaml           # Ana konfigürasyon
│   ├── trading_rules.yaml    # EW + SMC kuralları (Excel'den extract)
│   └── pairs.yaml            # Trading pariteleri
├── core/
│   ├── __init__.py
│   ├── exchange.py           # Binance API wrapper
│   ├── data_manager.py       # OHLCV fetch, preprocessing
│   ├── excel_manager.py      # Excel read/write operations
│   └── logger.py             # Structured logging
├── analysis/
│   ├── __init__.py
│   ├── elliott_wave.py       # EW analiz motoru
│   ├── smc.py                # SMC analiz motoru
│   ├── indicators.py         # Teknik indikatörler (ATR, ADX, RSI)
│   └── signal_generator.py   # Combined signal engine
├── trading/
│   ├── __init__.py
│   ├── paper_trader.py       # Paper trading simülasyonu
│   ├── risk_manager.py       # Position sizing, SL/TP
│   ├── position_manager.py   # Açık pozisyon yönetimi
│   └── trade_executor.py     # Trade execution
├── utils/
│   ├── __init__.py
│   ├── helpers.py            # Utility functions
│   └── validators.py         # Input validation
├── tests/
│   ├── test_elliott_wave.py
│   ├── test_smc.py
│   └── test_risk_manager.py
├── main.py                   # Ana bot entry point
├── requirements.txt
├── .env.example
└── README.md
```

### 🔌 Modül Detayları

#### `config/config.yaml`
```yaml
# Ana konfigürasyon
exchange:
  name: binance
  mode: paper  # paper | live
  market_type: futures
  
account:
  balance: 10000
  leverage: 10
  
risk:
  max_risk_per_trade: 1.5
  max_daily_loss: 5.0
  max_open_positions: 3
  
analysis:
  timeframes: ["4H", "1H"]
  pairs: ["BTC/USDT", "ETH/USDT"]
  interval_seconds: 900
```

#### `config/trading_rules.yaml`
```yaml
# Elliott Wave kuralları
elliott_wave:
  hard_rules:
    r1_max_w2_retrace: 0.618
    r2_min_w3_extension: 1.618
    r3_max_w4_retrace: 0.382
    
  guidelines:
    g1_w3_target_extension: 2.618
    g2_w5_vs_w1_ratio: 1.0
    
  filters:
    zigzag_depth: 12
    zigzag_deviation: 0.05
    zigzag_backstep: 3
    min_bars_between: 3
    adx_min: 25

# SMC kuralları
smc:
  order_block:
    lookback: 20
    strength_min: 3
    mitigation_level: 0.50
    
  fvg:
    min_gap_pips: 10
    
  structure:
    bos_min_swing_pips: 30
    choch_confirm_candles: 2
    
  zones:
    premium_threshold: 0.50
    liquidity_sweep_min: 0.5

# Signal engine
signal:
  weights:
    ew: 0.40
    smc: 0.35
    ai: 0.25
    
  thresholds:
    min_entry_score: 65
    min_ew_score: 50
    min_smc_score: 40
    min_ai_confidence: 0.70
```

---

## 9. Detaylı Implementation Planı

### 📅 Faz 1: MVP (2-3 Hafta)

#### Hafta 1: Core Infrastructure

| Gün | Modül | Task | Girdi | Çıktı |
|-----|-------|------|-------|-------|
| 1-2 | `config/` | YAML config sistemi | Excel parametreleri | config.yaml, trading_rules.yaml |
| 2-3 | `core/exchange.py` | Binance Futures API | ccxt library | fetch_ohlcv(), place_order() |
| 3-4 | `core/data_manager.py` | OHLCV preprocessing | Raw data | Clean DataFrame |
| 4-5 | `core/logger.py` | Structured logging | Log events | JSON logs, console output |

#### Hafta 2: Analysis Engine

| Gün | Modül | Task | Excel Kuralı | Fonksiyonlar |
|-----|-------|------|--------------|--------------|
| 1-2 | `analysis/indicators.py` | Teknik indikatörler | - | calc_atr(), calc_adx(), calc_rsi() |
| 2-3 | `analysis/elliott_wave.py` | ZigZag + Wave detection | R1, R2, R3, G1-G4, Z1-Z3 | find_pivots(), identify_waves(), calculate_ew_score() |
| 3-4 | `analysis/smc.py` | OB, FVG, BOS/CHOCH | OB1-3, FVG1-2, BOS1, CHOCH1 | detect_ob(), detect_fvg(), detect_structure() |
| 4-5 | `analysis/signal_generator.py` | Combined engine | SIGNAL ENGINE sheet | generate_signal(), evaluate_entry() |

#### Hafta 3: Trading & Integration

| Gün | Modül | Task | Excel Kuralı | Fonksiyonlar |
|-----|-------|------|--------------|--------------|
| 1-2 | `trading/risk_manager.py` | Position sizing | RISK CALC sheet | calc_position_size(), calc_dynamic_sl_tp() |
| 2-3 | `trading/paper_trader.py` | Simülasyon | - | open_position(), close_position(), update_pnl() |
| 3-4 | `trading/position_manager.py` | Trailing, partial close | TP1/TP2/TP3, Trailing | check_trailing(), check_partial_close() |
| 4-5 | `main.py` | Ana bot loop | - | initialize(), run_cycle(), shutdown() |

### 📊 Modül Dependency Graph

```mermaid
graph TD
    A[main.py] --> B[core/exchange.py]
    A --> C[core/data_manager.py]
    A --> D[core/logger.py]
    A --> E[analysis/signal_generator.py]
    A --> F[trading/paper_trader.py]
    
    E --> G[analysis/elliott_wave.py]
    E --> H[analysis/smc.py]
    E --> I[analysis/indicators.py]
    
    F --> J[trading/risk_manager.py]
    F --> K[trading/position_manager.py]
    
    G --> I
    H --> I
    
    B --> L[config/config.yaml]
    G --> M[config/trading_rules.yaml]
    H --> M
```

### 🔧 Her Modül İçin Detay

#### `core/exchange.py`
```python
# Fonksiyonellik
class BinanceConnector:
    async def connect(self) -> bool
    async def fetch_ohlcv(self, symbol, timeframe, limit) -> pd.DataFrame
    async def fetch_ticker(self, symbol) -> dict
    async def place_order(self, symbol, side, amount, price, sl, tp) -> dict
    async def cancel_order(self, order_id) -> bool
    async def fetch_balance(self) -> dict
    async def close(self) -> None

# Excel Kuralları: API CONFIG sheet (B6, B7, B10-B13)
# Input: API keys, market type
# Output: Connected exchange instance
# Bağımlılıklar: ccxt, config.yaml
```

#### `analysis/elliott_wave.py`
```python
# Fonksiyonellik
class ElliottWaveAnalyzer:
    def find_zigzag_pivots(self, df) -> List[Dict]
    def identify_impulse_waves(self, pivots) -> List[Dict]
    def validate_wave_rules(self, wave) -> Tuple[bool, float, str]
    def detect_current_wave_position(self, df, pivots) -> str
    def calculate_ew_score(self, df) -> Tuple[float, str, Direction]
    def get_wave_targets(self, wave) -> Dict[str, float]

# Excel Kuralları:
# - R1: max_w2_retrace = 0.618
# - R2: min_w3_extension = 1.618  
# - R3: max_w4_retrace = 0.382
# - G1-G4: Fibonacci seviyeleri
# - Z1-Z3: Filtreler

# Input: OHLCV DataFrame
# Output: (ew_score, wave_label, direction)
# Bağımlılıklar: indicators.py, trading_rules.yaml
```

#### `analysis/smc.py`
```python
# Fonksiyonellik
class SMCAnalyzer:
    def detect_order_blocks(self, df) -> List[Dict]
    def detect_fvg(self, df) -> List[Dict]
    def detect_bos(self, df, pivots) -> List[Dict]
    def detect_choch(self, df, pivots) -> List[Dict]
    def detect_liquidity_sweep(self, df, pivots) -> List[Dict]
    def calculate_premium_discount_zone(self, df) -> str
    def calculate_smc_score(self, df, pivots) -> Tuple[float, str, Direction]

# Excel Kuralları:
# - OB1-OB3: Order Block detection + mitigation
# - FVG1-FVG2: Fair Value Gap
# - BOS1, CHOCH1: Structure breaks
# - LIQ1: Liquidity sweep
# - PZ1: Premium/Discount zone

# Input: OHLCV DataFrame, pivots
# Output: (smc_score, zone_label, direction)
# Bağımlılıklar: trading_rules.yaml
```

#### `analysis/signal_generator.py`
```python
# Fonksiyonellik
class SignalGenerator:
    def evaluate_signal(self, ew_result, smc_result, ai_conf) -> Optional[Signal]
    def check_entry_conditions(self, signal) -> Tuple[bool, str]
    def calculate_final_score(self, ew_score, smc_score, ai_conf) -> float
    def determine_position_size_pct(self, final_score) -> float

# Excel Kuralları:
# - Ağırlıklar: EW=40%, SMC=35%, AI=25%
# - Eşikler: Final≥65, EW≥50, SMC≥40, AI≥0.70
# - Pozisyon: ≥80=100%, 65-79=75%, <65=0%

# Formül:
# Final = (EW × 0.40) + (SMC × 0.35) + (AI × 100 × 0.25)

# Input: EW result, SMC result, AI confidence
# Output: Signal object or None
# Bağımlılıklar: elliott_wave.py, smc.py
```

#### `trading/risk_manager.py`
```python
# Fonksiyonellik
class RiskManager:
    def calculate_position_size(self, entry, sl, strength) -> Dict
    def calculate_dynamic_sl_tp(self, entry, direction, atr) -> Dict
    def can_open_position(self, symbol, direction) -> Tuple[bool, str]
    def check_daily_loss_limit(self) -> bool
    def check_correlation(self, new_symbol) -> bool

# Excel Kuralları (RISK CALC sheet):
# - B5: Account Balance
# - B6: Leverage
# - E5: Max Risk Per Trade (%)
# - E6: Max Daily Loss (%)
# - E7: Max Open Positions
# - B53-B56: ATR parametreleri

# Position Size Formülü:
# Risk$ = Balance × RiskPct / 100
# Units = Risk$ / SL_Distance
# Margin = (Units × Entry) / Leverage

# Input: Entry price, SL price, ATR
# Output: Position sizing dict
# Bağımlılıklar: config.yaml
```

#### `trading/position_manager.py`
```python
# Fonksiyonellik
class PositionManager:
    def check_trailing_stop(self, position, current_price) -> Optional[float]
    def check_partial_close(self, position, current_price) -> Optional[Dict]
    def update_position(self, position, current_price) -> Position
    def should_close_position(self, position, current_price) -> Tuple[bool, str]

# Excel Kuralları (RISK CALC sheet):
# - B47: Trailing Active
# - B48: Trailing Activation (0.5x SL)
# - B49: Trailing Step (0.2x SL)
# - E47: TP1 Ratio (40%)
# - E48: TP2 Ratio (35%)
# - E49: TP3 Ratio (25%)

# Input: Position object, current price
# Output: Updated position, close decision
# Bağımlılıklar: trading_rules.yaml
```

---

## 10. Sonraki Fazlar için Notlar

### 📅 Faz 2: Enhanced Features (Hafta 4-6)

| Özellik | Açıklama | Öncelik |
|---------|----------|---------|
| ABC Correction Detection | Corrective wave analizi | ⭐⭐⭐ |
| Volume Confirmation | EW G5 kuralı | ⭐⭐⭐ |
| Multi-Degree Waves | Nested wave yapıları | ⭐⭐ |
| Backtest Mode | Historical data testing | ⭐⭐⭐ |
| Excel Writing | Signal/Position logging | ⭐⭐ |
| State Persistence | SQLite/JSON state | ⭐⭐⭐ |

### 📅 Faz 3: ML Integration (Hafta 7-9)

| Özellik | Açıklama | Öncelik |
|---------|----------|---------|
| Feature Engineering | 47 feature extraction | ⭐⭐⭐ |
| Model Training | LSTM + XGBoost ensemble | ⭐⭐ |
| Real AI Confidence | ML model prediction | ⭐⭐⭐ |
| Online Learning | Incremental updates | ⭐ |

### 📅 Faz 4: Multi-Exchange Arbitrage (Hafta 10-12)

| Özellik | Açıklama | Öncelik |
|---------|----------|---------|
| Multi-Exchange Connector | Bybit, OKX, KuCoin | ⭐⭐ |
| Spread Calculator | Cross-exchange spreads | ⭐⭐⭐ |
| Arbitrage Engine | Opportunity detection | ⭐⭐⭐ |
| Funding Rate Arb | Spot-Futures arb | ⭐⭐ |

### ⚠️ Önemli Uyarılar

1. **API Key Güvenliği:** .env dosyasını asla commit etme
2. **Paper First:** Her zaman paper mode'da test et
3. **Risk Limitleri:** Max risk %1.5'i aşma
4. **Position Monitoring:** Açık pozisyonları sürekli takip et
5. **Error Handling:** Her API call'u try-except ile sar
6. **Logging:** Her trade kararını logla
7. **State Management:** Bot restart durumunda pozisyon kaybını önle

### 🧪 Test Stratejisi

```python
# Unit Tests
tests/
├── test_elliott_wave.py      # EW rule validation
├── test_smc.py               # SMC detection accuracy
├── test_risk_manager.py      # Position sizing correctness
├── test_signal_generator.py  # Signal scoring
└── test_integration.py       # End-to-end flow

# Test Data
# - Historical BTC/USDT 4H data (1000+ candles)
# - Known EW patterns for validation
# - Edge cases (flat markets, high volatility)
```

---

## 📎 Ekler

### A. EW Skor Hesaplama Örneği

```python
# Örnek Wave 3 senaryosu
wave = {
    'w1_start': 90000, 'w1_end': 95000,  # W1 = 5000 pip
    'w2_end': 92000,                       # W2 retrace = 60%
    'w3_end': 103000,                      # W3 = 11000 pip (2.2x W1)
    'w4_end': 99500,                       # W4 retrace = 32%
    'w5_end': 105000                       # W5 = 5500 pip
}

# Hard Rule Check (50 puan)
r1_pass = (92000 - 90000) / 5000 <= 0.618  # True (0.40)
r2_pass = 11000 > 5000 and 11000 > 5500    # True
r3_pass = 99500 > 95000                     # True
hard_score = 50 if (r1_pass and r2_pass and r3_pass) else 0

# Guideline Score (30 puan)
g1_match = 11000 / 5000 >= 1.618  # True (2.2x) → +8
g2_match = abs(5500/5000 - 1.0) < 0.2  # True → +8
g4_match = 0.60 in [0.5, 0.618]  # Close to 0.618 → +4
guideline_score = (8 + 8 + 4) * 30 / 30  # = 20

# Volume Score (20 puan) - varsayılan
volume_score = 15

# Total
ew_score = hard_score + guideline_score + volume_score
# = 50 + 20 + 15 = 85/100
```

### B. SMC Skor Hesaplama Örneği

```python
# Örnek Bullish Setup
detections = {
    'bullish_ob': True,     # +25
    'fvg_fill': True,       # +20
    'bos_confirmed': True,  # +15
    'discount_zone': True,  # +10
    'mitigation': True      # +10
}

smc_score = 25 + 20 + 15 + 10 + 10  # = 80/100
tier = "TIER 1 - FULL CONFLUENCE"
position_pct = 100
```

### C. Final Signal Hesaplama Örneği

```python
ew_score = 85
smc_score = 80
ai_confidence = 0.82

final_score = (85 * 0.40) + (80 * 0.35) + (82 * 0.25)
# = 34 + 28 + 20.5 = 82.5

# Koşul Kontrolü
conditions = {
    'final >= 65': 82.5 >= 65,      # True
    'ew >= 50': 85 >= 50,           # True
    'smc >= 40': 80 >= 40,          # True
    'ai >= 0.70': 0.82 >= 0.70      # True
}

decision = "FULL ENTRY"  # final >= 80
position_pct = 100
```

---

**Rapor Sonu**

*Bu analiz, uAlgoTra trading bot sisteminin MVP geliştirmesi için temel referans dokümanıdır. Tüm kurallar, formüller ve implementasyon detayları Excel kaynak dosyasından çıkarılmıştır.*
