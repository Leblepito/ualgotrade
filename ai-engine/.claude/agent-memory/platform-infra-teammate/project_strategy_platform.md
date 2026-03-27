---
name: AI Strategy Generation Platform — Backend Tasks 1-5
description: New AI strategy generation backend modules: DB migration, models, LLM service, API endpoints, backtest engine. All new code, no existing files touched.
type: project
---

Tasks 1-5 for the AI Strategy Generation platform implemented on 2026-03-20.

**Why:** New platform feature — lets users generate trading strategies from natural-language prompts via Claude API.

**Files created:**
- `database/postgres/046_strategies.sql` — 3 tables: strategies, backtest_results, strategy_usage_logs
- `ai-engine/src/models/strategy.py` — Strategy, BacktestResult, StrategyParameter dataclasses + StrategyStatus enum
- `ai-engine/src/services/code_validator.py` — Security validator for AI-generated code (regex + AST)
- `ai-engine/src/services/llm_strategy.py` — Anthropic Claude strategy generation, mock fallback when no API key
- `ai-engine/src/services/backtest_engine.py` — Subprocess-isolated backtest with 30s timeout, synthetic OHLCV, full metrics
- `ai-engine/src/api/endpoints/strategies.py` — REST endpoints: generate, list, get, update, delete, backtest
- `ai-engine/tests/test_code_validator.py` — 20+ tests for code_validator
- `ai-engine/tests/test_llm_strategy.py` — Tests for LLM generation including Anthropic mock
- `ai-engine/tests/test_backtest_engine.py` — Tests for backtest engine including timeout test

**Files modified:**
- `ai-engine/src/main.py` — Added strategy_router include after api_router
- `ai-engine/pyproject.toml` — Added anthropic>=0.25.0 dependency

**Architecture notes:**
- anthropic was NOT in pyproject.toml originally; added it
- llm_strategy.py falls back to mock if ANTHROPIC_API_KEY is missing or is a test key (prefix sk-ant-test)
- backtest engine uses subprocess for isolation (not Docker), 30s timeout
- backtest uses synthetic deterministic OHLCV (seeded random walk), not real market data
- Rate limits: 5/min on generate and update, 10/min on backtest

**How to apply:** When modifying strategy endpoints or backtest logic, reference these files. The db tables are in migration 046.
