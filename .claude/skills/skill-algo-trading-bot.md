---
name: skill-algo-trading-bot
description: Use when developing, refactoring, or reviewing AI trading bots, signals, or strategy execution logic in u2Algo.
---

# Algorithmic Trading Bot Skill

## Overview
This skill is mandatory for any task involving the `ai-engine/` directory, trading bot logic, or market data processing in u2Algo. It ensures that all trading code adheres to strict risk management, performance, and security constraints.

## Core Directives

### 1. Risk Management Invariants (NON-NEGOTIABLE)
Every bot or execution script MUST enforce these rules:
- **Max Risk per Trade:** 2% of total capital.
- **Max Exposure per Asset:** 25% of total capital.
- **Stop Loss (SL):** Every position MUST have exactly 1 SL.
- **Take Profit (TP):** Max 2 TPs. If TP1 (60%) is hit, SL MUST be moved to breakeven.
- **Kill Switch:** 15% drawdown limit. This MUST be persisted in the database (PostgreSQL), never just in-memory.

### 2. Indicator Standards
When implementing or using technical indicators:
- **SMC (Smart Money Concepts):** Focus on Order Blocks, FVG, Liquidity Sweeps, and MSB.
- **Elliott Wave:** Ensure 5-wave impulse and 3-wave correction logic is sound. Wave 3 must not be the shortest.
- **RSI/MACD:** Use standard parameters unless specified otherwise (RSI: 14, MACD: 12,26,9).

### 3. Execution & Exchange API
- **Idempotency:** Order reconcilers must NEVER recreate an existing order.
- **Error Handling:** Use exponential backoff for exchange API errors (max 5 retries).
- **Hedge Mode:** Key positions using the `(symbol, positionSide)` tuple.
- **Security:** Exchange API keys MUST NOT be logged or stored in plain text. Use Fernet AES-256 encryption at rest.

## Common Mistakes
- Relying on in-memory state for critical data like the kill switch or active orders (fails on restart).
- Missing the `X-Internal-Secret` header for internal API calls between the frontend/backend and the AI engine.
- Executing LLM-generated code directly via `exec()`. Always use the sandbox and `code_validator`.
