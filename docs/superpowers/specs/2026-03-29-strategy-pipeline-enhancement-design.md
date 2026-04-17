# Strategy AI Generation Pipeline Enhancement

**Date:** 2026-03-29
**Terminal:** AI-ENGINE
**Status:** Approved

## Overview

Mevcut strategy pipeline güçlendirmesi. Temel altyapı (Claude API, code_validator, sandbox_runner) zaten mevcut. Eksik parçalar ekleniyor.

## A) Strategy Generation Enhancement

### Existing (DO NOT REWRITE)
- `llm_strategy.py` — Claude API integration, mock fallback
- `code_validator.py` — Regex + AST validation
- `strategies.py` — CRUD + generate + backtest endpoints

### New: indicators_used extraction
- AST parse → import/function call analysis → extract indicator names
- Add to `llm_strategy.py` output

## B) Backtest Engine Enhancement

### Modify: `backtest_engine.py`

1. **Real OHLCV data**: Binance REST API klines fetch (fallback: synthetic)
2. **Sortino ratio**: downside-only std deviation
3. **Short selling**: signal=-1 opens short, signal=1 closes
4. **Configurable params**: initial_capital, slippage_pct, commission_pct
5. **Better Sharpe**: use per-trade returns properly

### New endpoint: None needed (existing /{id}/backtest already calls run_backtest)

## C) Strategy Optimization

### New Files
- `src/services/strategy_optimizer.py`

### New Endpoint
- `POST /strategies/{id}/optimize` — added to existing strategies.py

### Grid Search
```python
# Input: parameter ranges
params = [
    {"name": "fast_period", "min": 5, "max": 50, "step": 5},
    {"name": "slow_period", "min": 20, "max": 200, "step": 10},
]
# Generate all combinations → run backtest for each → rank by Sharpe
```

### Walk-Forward Validation
```python
# Split data: 70% train, 30% test
# 1. Optimize on train → best params
# 2. Backtest on test → out-of-sample performance
# 3. Compare train vs test metrics → overfitting score
overfitting_score = 1.0 - (test_sharpe / train_sharpe) if train_sharpe > 0
# 0.0 = no overfit, 1.0 = complete overfit
```

### Limits
- Max 100 parameter combinations (prevent DoS)
- 60s timeout for entire optimization
- Results sorted by Sharpe ratio

## Security
- LLM code: ASLA exec() — sandbox + code_validator ZORUNLU
- Binance API: rate limit respekti (max 1200 req/min weight)
- Optimization: combination limit prevents resource exhaustion
