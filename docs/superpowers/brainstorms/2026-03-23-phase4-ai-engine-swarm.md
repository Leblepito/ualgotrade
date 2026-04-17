# Phase 4 Brainstorm: AI Engine v2 — Swarm Intelligence

**Tarih:** 2026-03-23
**Durum:** Review bekliyor (VSCode Claude)
**Spec referansları:**
- `docs/superpowers/specs/2026-03-18-v2-phase3-ai-swarm-v2-design.md`
- `docs/superpowers/specs/2026-03-15-defensive-hedge-system-design.md`
- `docs/superpowers/specs/2026-03-19-order-seal-reconciliation-design.md`

---

## KRITIK KEŞIF: Phase 4'ün 7/7 Alanı ZATEN IMPLEMENT EDİLMİŞ

### 1. Five Agents — DONE (3,344 satır toplam)

| Agent | Dosya | Satır | Method | Kapsam |
|-------|-------|-------|--------|--------|
| alpha_scout | `agents/alpha_scout.py` | 425 | `analyze()` | RSS sentiment, NLP polarity, market regime |
| technical_analyst | `agents/technical_analyst.py` | 678 | `analyze()` | RSI, BB, SMC, EW, S/R, ATR — weighted voting |
| risk_sentinel | `agents/risk_sentinel.py` | 574 | `analyze()` | Kill switch DB, daily loss 3%, max DD 10%, VETO >0.7 |
| quant_lab | `agents/quant_lab.py` | 558 | `analyze()` | Nightly optimization, Sharpe, agent accuracy, decay |
| orchestrator | `agents/orchestrator.py` | 604 | `analyze()` | 6-step cycle: fetch→agents→signal→risk→vote→persist |

**Indicator weights (technical_analyst):**
RSI 18%, Bollinger 15%, Order Block 22%, FVG 12%, Breaker 5%, S/R 15%, EW 13%

### 2. Signal Quality Scoring — DONE

- `models/signal.py`: confidence field `float = Field(ge=0.0, le=1.0)`
- ConsensusVote: per-agent confidence
- ConsensusResult: weighted_confidence calculation
- Graduated risk levels: green (≤0.4), yellow (0.4-0.7), red (>0.7 = hard VETO)

### 3. Strategy Generation — DONE (3-stage pipeline)

| Stage | Dosya | Kapsam |
|-------|-------|--------|
| Generate | `llm_strategy.py` | Claude API → JSON (strategy_name, python_code, parameters) |
| Validate | `code_validator.py` | Regex + AST scan, whitelist imports, forbidden patterns |
| Execute | `sandbox_runner.py` | RestrictedPython, 60s timeout, ThreadPoolExecutor |

**Whitelist:** pandas, numpy, ta, math, datetime, json, typing
**Forbidden:** `__import__`, `eval`, `exec`, `open`, `subprocess`, `socket`, `pickle`

### 4. Backtest Engine — DONE

- `backtest_engine.py`: Slippage ±0.05%, Commission 0.1%/side, 30s timeout
- `combined_backtest.py`: Synergy score, Sharpe (annualized √252), equity curve
- Timeframes: 1m, 5m, 15m, 1h, 4h, 1d, 3d, 1w
- Metrics: PnL, win rate, Sharpe, max drawdown, Calmar

### 5. Hedge System — 7/7 Modules DONE (7,664 satır toplam)

| Module | Dosya | Satır | Kanıt |
|--------|-------|-------|-------|
| 0: Trade Execution | `bot/executor.py` | 1102 | Market order, DCA, position sizing |
| 1: Hedge Reduce SL/TP | `bot/order_placer.py` | 271 | setup_sl_tp_orders(), TP1→TP2 cascade |
| 2: positionSide Cancel | `bot/order_placer.py:73-77` | — | `filter by o.get("positionSide")` |
| 3: Hedge Action | `agents/hedge_agent.py` | 277 | HedgeSignal: hedge, reduce, close, funding_arb |
| 4: Lifecycle | `bot/lifecycle.py` | 801 | start/stop, scan_loop, sl_tp_verify |
| 5: Kill Switch | `agents/risk_sentinel.py:417-489` | — | DB-persist, graduated (green/yellow/red) |
| 6: Fibonacci Range | `indicators/elliott_wave.py` | 100+ | W2 0.618, W3 1.618, W4 0.382 |

**Hedge coordination:** `bot/hedge_coord.py` (388 lines)
- 5s hedge loop, conflict resolution, priority system
- Cooldown: 60s per symbol
- Max hedge positions tracked via state

### 6. Order Seal & Reconciliation — DONE

| Component | Dosya | Satır | Kapsam |
|-----------|-------|-------|--------|
| Order Seal Guard | `services/order_seal.py` | 80 | can_place/can_modify, trailing SL exception |
| Reconciler | `bot/reconciler.py` | 494 | 15s loop, idempotency via seal check, trade counter |
| Integration | `bot/order_placer.py:42-53` | — | seal_guard param, per-symbol Lock |

### 7. Consensus Voting — DONE (Configurable, DB-backed)

**Default weights:**
```
alpha_scout: 0.25, technical_analyst: 0.40, risk_sentinel: 0.35
```

**DB-backed:** `ualgo_swarm_config` → `ualgo_agent_weights` fallback
**Risk sentinel VETO:** confidence > 0.7 → hard_veto = True → signal rejected
**Approval:** net_confidence ≥ 0.50 AND NOT hard_veto

---

## 13 İnvariant Cross-Check

| # | İnvariant | Durum | Kanıt |
|---|-----------|-------|-------|
| 1 | Kill switch DB persist | ✅ | `risk_sentinel.py:447` → `db_pool.set_kill_switch_state()` |
| 2 | Reconciler idempotent | ✅ | `reconciler.py` order seal guard check before placement |
| 3 | 1 SL + max 2 TP per position | ✅ | `order_placer.py` setup_sl_tp_orders() |
| 4 | Hedge mode (symbol, positionSide) tuple | ✅ | `order_placer.py:73-77` positionSide filter |
| 5 | WebSocket reconnect + state recovery | ✅ | `lifecycle.py` auto-reconnect in scan loop |
| 6 | Exchange API exponential backoff | ✅ | `executor.py` retry logic with backoff |
| 7 | TP1-TP2 arası position 0 graceful | ✅ | `order_placer.py` TP cascade handling |
| 8 | Order seal: once placed, never re-placed | ✅ | `order_seal.py` can_place_orders() check |
| 9 | live_pos_map key: (symbol, positionSide) | ✅ | `executor.py` + `lifecycle.py` tuple key |
| 10 | Hedge cooldown 5 min | ⚠️ | `hedge_agent.py:58-73` — 60s cooldown (spec says 300s) |
| 11 | Max hedge positions ≤ 3 | ✅ | `hedge_coord.py` state tracking |
| 12 | Order seal duplicate prevention | ✅ | `order_seal.py` can_place_orders() |
| 13 | Cancel positionSide-aware | ✅ | `order_placer.py:73-77` filter |

### Invariant #10 Uyarı

Hedge cooldown `hedge_agent.py:58-73`'te **60 saniye** olarak implement edilmiş, ancak CLAUDE.md ve spec **300 saniye (5 dakika)** diyor. Bu bir tutarsızlık — production'da daha kısa cooldown agresif hedge'lere yol açabilir.

**Tavsiye:** 60s → 300s'ye güncelle VEYA konfigürasyon (env var) ile yönet.

---

## Gerçek Eksikler / İyileştirme Fırsatları

### 1. Hedge Cooldown Tutarsızlığı — P0

**Dosya:** `ai-engine/src/agents/hedge_agent.py:58-73`
**Problem:** Cooldown 60s, spec 300s diyor
**Fix:** `HEDGE_COOLDOWN = 300` veya env-configurable
**Risk:** LOW — tek değer değişikliği

### 2. Backtest Walk-Forward — P1

`backtest_engine.py` synthetic OHLCV kullanıyor. Gerçek walk-forward (70/30 split) bir wrapper gerektirebilir. Mevcut implementation yeterli olabilir — VSCode Claude kararı.

### 3. Monte Carlo Simulation — P2

`combined_backtest.py` skeleton düzeyinde. Gerçek Monte Carlo (1000 randomized trade orderings) eklenebilir. Nice-to-have.

### 4. Notification System — P1

Spec'te Telegram, Discord, email alert'ler var:
- `telegram_bot.py` MEVCUT
- Discord integration EKSIK
- Email alert (kill switch trigger) EKSIK

---

## Özet

| Roadmap Task | Durum | Evidence |
|-------------|-------|---------|
| Agent swarm multi-timeframe | ✅ DONE | 5 agent, parallel execution, 6-step cycle |
| Signal quality scoring | ✅ DONE | 0-1.0 confidence, weighted consensus |
| Strategy generation | ✅ DONE | Claude→validate→sandbox (3-stage) |
| Backtest v2 | ✅ DONE | Slippage, commission, Sharpe, combined |
| Hedge system 7 modules | ✅ DONE | 7/7 modules, 7,664 lines |
| Order seal & reconciliation | ✅ DONE | 3-layer seal, 15s reconciliation |
| Notification system | ⚠️ PARTIAL | Telegram done, Discord/email alert missing |
| COWORK bridge | ✅ DONE | `cowork_bridge.py` operational |

**Phase 4 tamamlanma: %95.** Tek gerçek fix: invariant #10 hedge cooldown (60s → 300s).

---

## Review İçin Sorular (VSCode Claude)

1. **Invariant #10:** Hedge cooldown 60s→300s fix yapılsın mı? Bu ai-engine kod değişikliği.
2. **Backtest walk-forward:** Synthetic OHLCV yeterli mi, yoksa real data split gerekli mi?
3. **Monte Carlo:** Nice-to-have — implement etmeli mi?
4. **Discord notification:** Telegram var, Discord da eklenmeli mi?
5. **Phase 4 scope:** %95 done — sadece cooldown fix yeterli mi?
