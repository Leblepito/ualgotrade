# AI-ENGINE: Education Content API + Indicator Endpoints + Dr. Wave Tutor

**Date:** 2026-03-29
**Terminal:** AI-ENGINE
**Status:** Approved

## Overview

AI-ENGINE'e 3 yeni endpoint grubu ekleniyor. SCHOOL terminali bu endpoint'leri proxy ile cagiracak. Breaking change YASAK.

## A) Education Content API

### Endpoints
| Method | Path | Purpose |
|--------|------|---------|
| GET | `/education/modules` | Module listesi (id, title, description, lesson_count, difficulty) |
| GET | `/education/modules/{id}/lessons` | Module'e ait dersler (sirali, icerik dahil) |
| POST | `/education/quiz/evaluate` | Quiz cevap degerlendirme -> skor + aciklama |
| GET | `/education/progress/{user_id}` | Kullanici ilerlemesi (modul bazli %, XP, u2coin) |

### Architecture
- **Service:** `src/services/education_content_service.py` — In-memory module registry + DB progress
- **Router:** Mevcut `src/api/endpoints/education.py`'ye ek route'lar
- **Models:** Pydantic — `Module`, `Lesson`, `QuizEvaluationRequest`, `QuizEvaluationResponse`, `UserProgress`

### Data Model
```python
# Modules: statik JSON registry (DB'ye yazmaya gerek yok)
MODULES = [
    {"id": "technical-analysis", "title": "Technical Analysis Fundamentals", ...},
    {"id": "risk-management", "title": "Risk Management", ...},
    {"id": "candlestick-patterns", "title": "Candlestick Patterns", ...},
    {"id": "indicators-101", "title": "Indicators 101", ...},
    {"id": "trading-psychology", "title": "Trading Psychology", ...},
]

# Progress: DB'de (education_progress tablosu)
# user_id | module_id | lesson_slug | completed | quiz_score | completed_at
```

## B) Indicator Endpoints

### Endpoints
| Method | Path | Params | Purpose |
|--------|------|--------|---------|
| GET | `/indicators/macd/{symbol}` | `?interval=1h&limit=100` | MACD line, signal, histogram, crossover |
| GET | `/indicators/rsi-divergence/{symbol}` | `?interval=1h&limit=100&rsi_period=14` | RSI divergence detection |
| GET | `/indicators/multi-timeframe/{symbol}` | `?timeframes=1m,5m,15m,1h,4h,1d` | Multi-TF RSI+MACD+BB+trend ozeti |

### New Indicator Files
- `src/indicators/macd.py` — EMA(12)-EMA(26), signal=EMA(9), histogram, crossover detection
- `src/indicators/rsi_divergence.py` — RSI + swing high/low pivot -> bullish/bearish divergence
- `src/indicators/multi_timeframe.py` — Orchestrator: her TF icin OHLCV cek -> tum indikatorleri hesapla

### Data Source
Binance REST API `/api/v3/klines` -> numpy array -> hesapla -> JSON

### MACD Formula
```
MACD Line = EMA(close, 12) - EMA(close, 26)
Signal Line = EMA(MACD Line, 9)
Histogram = MACD Line - Signal Line
Crossover: histogram sign change
```

### RSI Divergence Detection
```
1. RSI hesapla (Wilder smoothing, period=14)
2. Price swing highs/lows tespit et (zigzag veya local extrema)
3. RSI swing highs/lows tespit et
4. Bullish divergence: price lower low + RSI higher low
5. Bearish divergence: price higher high + RSI lower high
```

## C) Dr. Wave AI Tutor

### Endpoints
| Method | Path | Purpose |
|--------|------|---------|
| POST | `/drwave/ask` | Ogrenci sorusu -> AI cevap (trading/finans baglam) |
| POST | `/drwave/hint` | Yanlis cevap -> 3 kademeli hint |
| GET | `/drwave/explain/{concept}` | Kavram aciklamasi (RSI, MACD, Fibonacci vb.) |

### LLM Strategy
- **Primary:** Google Gemini API (config.gemini_api_key)
- **Fallback:** Template-based yanitlar (30+ trading kavrami)
- **System Prompt:** "Sen Dr. Wave, u2Algo trading egitmenisin. Ogrenciyi yonlendir, cevabi direkt verme. Turkce ve Ingilizce konusabilirsin."
- **Rate Limit:** 10 req/dakika (LLM maliyeti kontrolu)

### Hint System
```
hint_level=1: Genel yonlendirme ("Bu kavrami dusun...")
hint_level=2: Orta ipucu ("Formulde X'e dikkat et...")
hint_level=3: Direkt aciklama ("Cevap Y cunku...")
```

### Request/Response Models
```python
class DrWaveAskRequest(BaseModel):
    question: str
    context: str | None = None  # ders/modul baglami
    language: str = "en"  # en, tr

class DrWaveHintRequest(BaseModel):
    question: str
    wrong_answer: str
    correct_answer: str
    hint_level: int = Field(ge=1, le=3, default=1)
    language: str = "en"

class DrWaveResponse(BaseModel):
    answer: str
    source: str  # "gemini" | "template"
    confidence: float  # 0.0-1.0
    related_concepts: list[str] = []
```

## File Summary

| New File | Type |
|----------|------|
| `src/services/education_content_service.py` | Service |
| `src/services/drwave_service.py` | Service |
| `src/indicators/macd.py` | Indicator |
| `src/indicators/rsi_divergence.py` | Indicator |
| `src/indicators/multi_timeframe.py` | Indicator |
| `src/api/endpoints/indicators.py` | Router |
| `src/api/endpoints/drwave.py` | Router |
| `tests/test_education_content.py` | Test |
| `tests/test_indicators_api.py` | Test |
| `tests/test_drwave.py` | Test |

**Modified:** `src/api/endpoints/education.py`, `src/main.py`

## Dependencies
- SCHOOL terminali bu endpoint'leri proxy ile cagiracak
- FRONTEND indicators endpoint'lerini chart sayfasinda kullanabilir
- Breaking change YASAK — mevcut education endpoint'leri aynen kalir
