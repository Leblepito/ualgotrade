# Copy-Trade + AI Learning Loop + Consensus Improvement

**Date:** 2026-03-29
**Terminal:** AI-ENGINE
**Status:** Approved

## A) Copy-Trade Signal Pipeline

### New Files
- `src/services/copy_trade_service.py`
- `src/api/endpoints/copy_trade.py`
- `tests/test_copy_trade.py`

### Endpoints
| Method | Path | Purpose |
|--------|------|---------|
| POST | `/copy-trade/analyze-leader/{user_id}` | Leader performans analizi + risk skoru |
| POST | `/copy-trade/generate-signal` | Leader trade → follower copy signal |

### Leader Analysis Formulas
```python
win_rate = winning_trades / total_trades
profit_factor = sum(winning_pnl) / abs(sum(losing_pnl))
sharpe = mean(daily_returns) / std(daily_returns) * sqrt(252)
max_drawdown = min((equity - cummax(equity)) / cummax(equity))

# Risk Score (1-10):
# 10 = safest, 1 = most risky
risk_score = clamp(1, 10, round(
    (win_rate * 3) +
    (min(profit_factor, 3) / 3 * 2) +
    (min(sharpe, 3) / 3 * 2) +
    ((1 - abs(max_drawdown)) * 3)
))
```

### Copy Signal Generation
```python
follower_size = leader_quantity * follower.risk_multiplier
# SL/TP ratio preserved:
sl_distance_pct = abs(leader.entry - leader.stop_loss) / leader.entry
tp_distance_pct = abs(leader.take_profit - leader.entry) / leader.entry
# Slippage check:
if abs(current_price - leader.entry) / leader.entry > slippage_tolerance:
    reject("Price moved beyond slippage tolerance")
```

### Data Source
- `ualgo_trade_history` table (trades by user_id)
- In-memory fallback for tests

## B) AI Learning Loop Optimization

### New Files
- `src/services/learning_insights_service.py`
- `src/api/endpoints/learning.py`
- `tests/test_learning.py`

### Modified Files
- `src/services/trade_learning.py` — enhanced with confidence scoring

### Endpoints
| Method | Path | Purpose |
|--------|------|---------|
| GET | `/learning/insights/{symbol}` | Symbol-bazli ogrenilmis pattern'ler |
| GET | `/learning/performance` | AI ogrenim performans metrikleri |

### Lesson Confidence Scoring
```python
# Her lesson'a confidence score ata:
confidence = base_confidence * recency_decay * frequency_boost

# recency_decay: exp(-age_days / 30)  (30 gun sonra 0.37x)
# frequency_boost: min(similar_count / 5, 2.0)  (tekrar eden pattern'ler guclu)
```

### Insights Aggregation
```python
# Symbol icin son 30 gun lessons:
# Group by stop_category → en sik kategori
# Group by market_regime → basarili rejimler
# Top 5 recommendation (by confidence * weight)
```

### Background Task Integration
- Mevcut trade_learning.py zaten trade.closed dinliyor
- Ek: lesson'a confidence ve validation_count ekle

## C) Multi-Agent Consensus Improvement

### Modified Files
- `src/core/decision_engine.py`

### Changes
1. **30-gun performans bazli agirlik:**
   - Son 30 gun ualgo_consensus_vote + ualgo_signal join
   - Agent accuracy = (correct_approves + correct_rejects) / total_votes
   - Weight = DEFAULT_WEIGHT * (0.5 + accuracy)  (0.5x-1.5x range)

2. **%70 consensus threshold:**
   - Mevcut: net_confidence >= 0.50
   - Yeni: approve_count / (approve_count + reject_count) >= 0.70
   - En az 3 agent oy vermeli (abstain haric)

3. **Breaking change yok:**
   - min_confidence parametresi korunur (fallback)
   - DB'den yuklenmediyse default weights kullanilir

## Risk Invariant Check
- [ ] Kill switch: DB-persist — degismiyor
- [ ] Order seal: dokunulmadi
- [ ] Position sizing: copy-trade max %2 risk cap uyguluyor
- [ ] Reconciler: dokunulmadi
- [ ] Max 10 trade/gun: copy-trade sinyalleri de sayilir
