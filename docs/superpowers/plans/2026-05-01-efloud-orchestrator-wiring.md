# Efloud Orchestrator Wiring + Pre-Mainnet Hardening Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire `EfloudOrchestrator._scan_symbol` / `run_cycle` / `get_status` to the already-ported `signals` / `lifecycle` / `safety` / `regime` / `db_repository` modules so the bot actually trades, then close the deployment-time `AI_ENGINE_SECRET` gap and the `_start_efloud` config-leak before any mainnet cutover.

**Architecture:** Reuse the existing ai-engine trading infrastructure (`binance_ws.get_recent_candles` for OHLCV, `OrderGateway`+`OrderSealGuard` for placement, `BinanceTradingClient` for execution, message bus topics) — efloud only swaps the signal-generation + position-lifecycle modules. The orchestrator stays a thin loop: per cycle → safety check → for each symbol fetch OHLCV → `compute_signal` → if signal and breaker green, `open_position` via gateway → manage existing positions → persist state. No re-implementation of order plumbing; we plug efloud into the same rails EW+SMC already runs on.

**Tech Stack:**
- ai-engine: Python 3.12, FastAPI, asyncpg, pytest-asyncio
- Existing services: `src/services/binance_ws.py`, `src/services/binance_trading.py`, `src/services/bot/{order_placer,executor,reconciliation}.py`, `src/services/order_seal.py`, `src/services/order_gateway.py`
- Efloud modules (already ported): `src/services/bot/efloud/{signals,lifecycle,safety,regime,_smc,_confluence,db_repository,bootstrap}.py`
- Test: pytest, pytest-asyncio, monkeypatch (no live network in tests)

---

## Context

**Why this plan exists:**

Plan v2 (`u2algo-projesi-i-erisinde-birden-harmonic-wand.md`) declared Faz 2.1 ("EfloudOrchestrator with BotOrchestrator-compatible interface") complete based on the test `test_run_cycle_calls_signal_pipeline` going green. That test mocks `_scan_symbol` to a no-op fake — so the actual signal pipeline integration was never written. Production today: `EfloudOrchestrator.run_cycle()` loops through symbols calling `_scan_symbol` which is `return None`. The bot is "running" but inert.

**Compounding issues identified in 2026-05-01 testnet attempt:**

- **TUZAK 6** — `verify_internal_secret` middleware exists in `main.py:304-324` but contains a fail-open guard `if expected and not hmac.compare_digest(...)`; if `AI_ENGINE_SECRET` env is unset on Railway (current state), every mutating endpoint accepts unauthenticated traffic. Public Railway URL bypasses the frontend BFF admin gate entirely. This was used (by Claude) during initial cutover to PATCH strategy and start the bot — confirmation the gap is exploitable from outside.
- **TUZAK 7** — `_start_efloud()` (utils.py:205) builds `EfloudConfig` from kwargs only, never reading `bot_runtime_config`. `StartBotRequest.min_confluence` (1-10, EW+SMC scale) silently leaks into `EfloudConfig.min_confluence` (0-100, score scale), corrupting the panel-saved value. Trying to send `min_confluence=55` directly fails Pydantic validation (le=10).
- **TUZAK 8** — `EfloudOrchestrator.get_status()` returns 7 efloud-shaped fields. The existing `/setups/bot/status` consumers (panel, soak monitor, telegram_bot) expect 30+ BotOrchestrator-shaped fields. Result: `kill_switch_triggered`, `signals_generated`, `active_trades`, etc. come back as `null` under efloud — soak monitor's abort branches can never fire.

**Outcome of completing this plan:**

- Efloud actually generates signals and opens/manages positions on testnet (cycle metrics ≠ 0).
- `AI_ENGINE_SECRET` enforced; public Railway URL no longer accepts unauthenticated mutations.
- Panel-saved `EfloudConfig` is the source of truth on `/bot/start`; explicit kwargs override only when caller intends.
- Status endpoint returns BotOrchestrator-compatible payload regardless of strategy.
- Real 1-hour testnet soak with live signal generation is meaningful.
- Faz 7 (mainnet) becomes a separate cutover plan with go/no-go gate.

**Out of scope (will be follow-up plans):**

- Mainnet cutover itself (separate plan, USER APPROVAL gated).
- Auto-tuning of `min_confluence` / `min_rr` based on backtests.
- Multi-strategy paper-trade comparison.

---

## File Structure

| File | Responsibility | Status |
|------|----------------|--------|
| `ai-engine/src/services/bot/efloud/orchestrator.py` | Cycle loop; wires safety + scan + lifecycle + persistence | **Modify (skeleton → wired)** |
| `ai-engine/src/services/bot/efloud/_runtime.py` | New: per-cycle scan helpers (OHLCV fetch, signal->position translation) | **Create** |
| `ai-engine/src/services/bot/efloud/_status.py` | New: pure status-shape mapper (Efloud state → BotOrchestrator-compatible dict) | **Create** |
| `ai-engine/src/services/bot/utils.py` | `_start_efloud` reads DB config + filters EW+SMC leak fields | **Modify** |
| `ai-engine/src/main.py` | `verify_internal_secret` middleware: fail-closed for mutations when secret unset | **Modify** |
| `ai-engine/tests/test_efloud_orchestrator_wiring.py` | Integration tests for wired loop | **Create** |
| `ai-engine/tests/test_efloud_status.py` | Status mapper tests | **Create** |
| `ai-engine/tests/test_start_bot_dispatcher.py` | Dispatcher DB-load + leak filter tests | **Create or extend existing** |
| `ai-engine/tests/test_internal_secret_middleware.py` | Middleware fail-closed tests | **Create** |

**Why split into `_runtime.py` and `_status.py`:** orchestrator.py keeps the lifecycle (start/stop/loop). The cycle internals (fetch, compute, open, manage) move to `_runtime.py` for testability without spinning a real loop. Status mapping is pure data-shape work in `_status.py` — trivially unit-testable.

---

## Architectural Decisions

| Concern | Decision | Rationale |
|---------|----------|-----------|
| OHLCV fetch | `binance_ws.get_recent_candles(symbol, tf, limit)` (existing) | Already cached, used by EW+SMC; no parallel pipeline |
| Order placement | `OrderGateway` + `OrderSealGuard` (existing) | CLAUDE.md invariant #8 (duplicate protection) reused |
| Reconciliation | `ReconciliationService` (existing) | Invariant #2 (idempotent sync); no efloud-specific path |
| Live trading client | `BinanceTradingClient` lazy-init same as `BotOrchestrator.__init__` | One client per orchestrator; testnet flag from `EfloudConfig.testnet` |
| State persistence | `db_repository.save_efloud_state` per cycle (singleton user_id) | Async, JSONB; matches plan v2 design |
| Status schema | Map `EfloudOrchestrator` internal state → BotOrchestrator status keys via `_status.py` | One pure function; existing consumers untouched |
| Safety gate | Run `BreakerEngine.evaluate_and_trip()` BEFORE per-symbol scan; refuse new entries if tripped | Matches `safety.py` design |
| Single-user assumption | `bot_runtime_config` is singleton (id=1); `efloud_state` keyed by `user_id` from `settings.platform_user_id` | Mirrors current bot deployment model (one operator) |
| Test approach | Mock `binance_ws.get_recent_candles` + `OrderGateway.place_entry`; assert call sequences | No live network in CI |

---

## Faz 0 — Pre-Wiring Hygiene (≈30 min)

### Task 0.1: Stop the running no-op bot + revert DB strategy to ew_smc

**Files:** none (operational)

**Why:** Current testnet bot loops `_scan_symbol` no-op. Pollutes Railway compute and the cycle counter, but more importantly leaves a misleading "running efloud bot" signal in the panel. Revert to the legacy strategy until wiring is real.

- [ ] **Step 1: Revert via admin panel (operator action)**

  1. Open <https://u2algo.com/admin/bots>
  2. Sign in as admin
  3. **Bot status card** → click **Stop** (waits for orchestrator to exit cleanly)
  4. **Efloud Config Panel** → **Strategy** → `EW+SMC (legacy)` → **Save**
  5. Confirm: `curl https://u2algo.com/api/bot?action=strategy` returns `{"strategy":"ew_smc",...}` and `?action=status` returns `{"is_running":false,...}`

  > **NOTE for executor:** if panel save still fails (cookie issue), DO NOT bypass the admin gate by hitting the public ai-engine URL. Stop and ask the user for cookie or wait until Faz 8 (middleware fix) lands.

- [ ] **Step 2: Capture baseline test status**

  ```bash
  cd ai-engine
  python -m pytest tests/ --tb=no -q -k "efloud" > /tmp/efloud-pre-wiring-baseline.txt 2>&1 || true
  tail -5 /tmp/efloud-pre-wiring-baseline.txt
  ```

  Expected: ~14 efloud tests pass (config, signals, regime, safety, lifecycle, bootstrap, db_repository, orchestrator skeleton). Save count for regression check.

- [ ] **Step 3: Commit baseline note**

  ```bash
  cd "C:/Users/utkuc/OneDrive/Masaüstü/Med-UI-Tra/u2Algo"
  git checkout main
  git pull origin main
  git checkout -b feat/efloud-orchestrator-wiring
  cp /tmp/efloud-pre-wiring-baseline.txt docs/efloud-pre-wiring-baseline.txt
  git add docs/efloud-pre-wiring-baseline.txt
  git commit -m "docs(efloud): record pre-wiring test baseline"
  ```

---

## Chunk 1 — Pre-wiring hygiene + middleware fail-closed (Faz 0 above + Faz 8 below moved early)

> **Why TUZAK 6 lands first**, before any wiring deploy: each wiring iteration redeploys ai-engine. If the public URL stays open during wiring iteration, anyone can fire a half-wired endpoint and trigger undefined behavior. Closing the gap first turns iteration into private work.

### Task 0.2: TUZAK 6 — `verify_internal_secret` middleware fail-closed for mutations

**Files:**
- Modify: `ai-engine/src/main.py:304-324`
- Test: `ai-engine/tests/test_internal_secret_middleware.py` (create)

- [ ] **Step 1: Pre-condition — operator confirms `AI_ENGINE_SECRET` is set on BOTH Railway services**

  > **GATE:** before merging the code change below, the user MUST set `AI_ENGINE_SECRET=<random 48-byte token>` on both **ai-engine** and **frontend** Railway services with the SAME value. If unset when this fix deploys, every mutating endpoint will start returning 503 — including the panel.
  >
  > Generate value: `python -c "import secrets; print(secrets.token_urlsafe(48))"`
  >
  > Operator confirms by replying **"both services have AI_ENGINE_SECRET set, redeployed, panel still works"** before proceeding.

- [ ] **Step 2: Write failing test**

  Create `ai-engine/tests/test_internal_secret_middleware.py`:

  ```python
  """Tests for verify_internal_secret middleware fail-closed semantics."""

  import pytest
  from fastapi.testclient import TestClient


  @pytest.fixture
  def app_with_secret(monkeypatch):
      monkeypatch.setenv("AI_ENGINE_SECRET", "testsecret")
      from importlib import reload
      from src import config, main
      reload(config); reload(main)
      return main.app

  @pytest.fixture
  def app_without_secret(monkeypatch):
      monkeypatch.delenv("AI_ENGINE_SECRET", raising=False)
      from importlib import reload
      from src import config, main
      reload(config); reload(main)
      return main.app


  class TestInternalSecretMiddleware:
      def test_get_passes_without_secret(self, app_without_secret):
          client = TestClient(app_without_secret)
          # Health is in _AUTH_EXEMPT_PATHS — always 200
          assert client.get("/health").status_code == 200

      def test_post_rejected_when_secret_unset(self, app_without_secret):
          client = TestClient(app_without_secret)
          r = client.post("/setups/bot/start", json={"strategy": "ew_smc"})
          assert r.status_code == 503
          assert "misconfigured" in r.json()["detail"].lower()

      def test_post_rejected_with_wrong_secret(self, app_with_secret):
          client = TestClient(app_with_secret)
          r = client.post(
              "/setups/bot/start",
              json={"strategy": "ew_smc"},
              headers={"X-Internal-Secret": "wrong"},
          )
          assert r.status_code == 401

      def test_post_accepted_with_correct_secret(self, app_with_secret, monkeypatch):
          # Stub start_bot to avoid actually starting
          async def fake_start(**kw): return {"is_running": True}
          monkeypatch.setattr("src.services.bot.utils.start_bot", fake_start)
          client = TestClient(app_with_secret)
          r = client.post(
              "/setups/bot/start",
              json={"strategy": "ew_smc"},
              headers={"X-Internal-Secret": "testsecret"},
          )
          assert r.status_code == 200

      def test_get_status_passes_without_header_when_secret_set(self, app_with_secret):
          client = TestClient(app_with_secret)
          # GET status is read-only — not gated. Confirms middleware only blocks mutations.
          r = client.get("/setups/bot/status")
          assert r.status_code == 200
  ```

- [ ] **Step 3: Run tests — confirm they fail**

  ```bash
  cd ai-engine
  python -m pytest tests/test_internal_secret_middleware.py -v
  ```

  Expected: `test_post_rejected_when_secret_unset` FAIL (current code accepts), `test_get_status_passes_without_header_when_secret_set` may FAIL (current code blocks all paths).

- [ ] **Step 4: Edit middleware**

  In `ai-engine/src/main.py:304-324`, replace the existing `verify_internal_secret` function with:

  ```python
  _MUTATING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}

  @app.middleware("http")
  async def verify_internal_secret(request: Request, call_next):
      """Fail-closed gate for mutating requests.

      Reads-only requests (GET/HEAD/OPTIONS) and exempt paths pass through.
      Mutating requests require X-Internal-Secret matching AI_ENGINE_SECRET;
      missing env or missing header → 503 / 401.
      """
      docs_paths = {"/docs", "/openapi.json", "/redoc"}
      exempt_paths = _AUTH_EXEMPT_PATHS | (docs_paths if settings.debug else set())

      if request.url.path in exempt_paths:
          return await call_next(request)
      # WS upgrades enforce auth inside the handler (query-param)
      if request.headers.get("upgrade", "").lower() == "websocket":
          return await call_next(request)

      # Read-only methods are not gated by this middleware (CORS + rate-limit
      # already protect them). Only mutations are sensitive.
      if request.method not in _MUTATING_METHODS:
          return await call_next(request)

      expected = settings.ai_engine_secret
      if not expected:
          logger.error(
              "AI_ENGINE_SECRET not configured; refusing %s %s",
              request.method, request.url.path,
          )
          return JSONResponse(
              status_code=503,
              content={"detail": "Service misconfigured (AI_ENGINE_SECRET unset)"},
          )

      incoming = request.headers.get("X-Internal-Secret", "")
      if not hmac.compare_digest(incoming, expected):
          return JSONResponse(status_code=401, content={"detail": "Unauthorized"})

      return await call_next(request)
  ```

- [ ] **Step 5: Run tests — confirm they pass**

  ```bash
  python -m pytest tests/test_internal_secret_middleware.py -v
  ```

  Expected: 5/5 PASS.

- [ ] **Step 6: Run full ai-engine test suite — confirm no regressions**

  ```bash
  python -m pytest tests/ --tb=short -q
  ```

  Expected: Same pass count as baseline (`/tmp/efloud-pre-wiring-baseline.txt` plus the 5 new). Any new failure must be diagnosed before commit.

- [ ] **Step 7: Commit**

  ```bash
  git add ai-engine/src/main.py ai-engine/tests/test_internal_secret_middleware.py
  git commit -m "fix(security): verify_internal_secret fail-closed for mutating methods (TUZAK 6)"
  ```

### Task 0.3: TUZAK 7 — `_start_efloud` reads from `bot_runtime_config` + filters EW+SMC leak fields

**Files:**
- Modify: `ai-engine/src/services/bot/utils.py:205-222`
- Test: `ai-engine/tests/test_start_bot_dispatcher.py` (create)

- [ ] **Step 1: Write failing test**

  ```python
  """Tests for start_bot strategy dispatcher — DB load + leak-field filter."""

  import pytest
  from src.services.bot.efloud import EfloudConfig


  @pytest.mark.asyncio
  class TestStartEfloudDispatcher:
      async def test_loads_config_from_bot_runtime_config(self, monkeypatch):
          """Panel-saved values from DB are the base config when caller passes nothing."""
          db_cfg = EfloudConfig(min_confluence=55, min_rr=2.0, risk_per_trade_pct=0.5)
          async def fake_load(_pool): return db_cfg
          monkeypatch.setattr(
              "src.services.bot.efloud.db_repository.load_bot_config",
              fake_load,
          )

          captured = {}
          class FakeOrch:
              def __init__(self, config): captured["cfg"] = config
              async def start(self): pass
              def get_status(self): return {"is_running": True}
          monkeypatch.setattr(
              "src.services.bot.efloud.orchestrator.EfloudOrchestrator",
              FakeOrch,
          )

          from src.services.bot.utils import _start_efloud
          # Caller passes nothing; _start_efloud should pull DB config wholesale.
          await _start_efloud()

          cfg = captured["cfg"]
          assert cfg.min_confluence == 55
          assert cfg.min_rr == 2.0
          assert cfg.risk_per_trade_pct == 0.5

      async def test_explicit_overrides_win(self, monkeypatch):
          """Explicit kwargs in EfloudConfig fields override DB values."""
          db_cfg = EfloudConfig(min_confluence=55, min_rr=2.0, risk_per_trade_pct=0.5)
          async def fake_load(_pool): return db_cfg
          monkeypatch.setattr(
              "src.services.bot.efloud.db_repository.load_bot_config",
              fake_load,
          )
          captured = {}
          class FakeOrch:
              def __init__(self, config): captured["cfg"] = config
              async def start(self): pass
          monkeypatch.setattr(
              "src.services.bot.efloud.orchestrator.EfloudOrchestrator",
              FakeOrch,
          )

          from src.services.bot.utils import _start_efloud
          await _start_efloud(min_rr=3.5, risk_per_trade_pct=0.25)

          cfg = captured["cfg"]
          assert cfg.min_confluence == 55  # DB
          assert cfg.min_rr == 3.5  # override
          assert cfg.risk_per_trade_pct == 0.25  # override

      async def test_ew_smc_min_confluence_does_not_leak(self, monkeypatch):
          """`min_confluence=1` from start_bot's EW+SMC default must NOT poison EfloudConfig."""
          db_cfg = EfloudConfig(min_confluence=55)
          async def fake_load(_pool): return db_cfg
          monkeypatch.setattr(
              "src.services.bot.efloud.db_repository.load_bot_config",
              fake_load,
          )
          captured = {}
          class FakeOrch:
              def __init__(self, config): captured["cfg"] = config
              async def start(self): pass
          monkeypatch.setattr(
              "src.services.bot.efloud.orchestrator.EfloudOrchestrator",
              FakeOrch,
          )

          from src.services.bot.utils import _start_efloud
          # This is what start_bot passes when caller didn't specify min_confluence.
          # The default came from start_bot's own signature (EW+SMC scale).
          await _start_efloud(min_confluence=1, confluence_mode="OR")

          cfg = captured["cfg"]
          # DB value preserved despite kwarg with same name but wrong scale.
          assert cfg.min_confluence == 55

      async def test_db_unavailable_falls_back_to_defaults(self, monkeypatch):
          async def fake_load(_pool): raise RuntimeError("db down")
          monkeypatch.setattr(
              "src.services.bot.efloud.db_repository.load_bot_config",
              fake_load,
          )
          captured = {}
          class FakeOrch:
              def __init__(self, config): captured["cfg"] = config
              async def start(self): pass
          monkeypatch.setattr(
              "src.services.bot.efloud.orchestrator.EfloudOrchestrator",
              FakeOrch,
          )

          from src.services.bot.utils import _start_efloud
          await _start_efloud()  # should not raise

          cfg = captured["cfg"]
          assert cfg.min_confluence == EfloudConfig().min_confluence  # default 55
  ```

- [ ] **Step 2: Run — verify failure**

  ```bash
  python -m pytest tests/test_start_bot_dispatcher.py -v
  ```

  Expected: at least 2 of 4 FAIL (current `_start_efloud` doesn't load DB; doesn't filter leak fields).

- [ ] **Step 3: Patch `_start_efloud` in `ai-engine/src/services/bot/utils.py:205-222`**

  Replace the function body:

  ```python
  # Fields whose name collides with EW+SMC start_bot kwargs but use a different
  # scale/semantics under efloud. These must NEVER be merged in from start_bot's
  # default kwargs — only from explicit overrides via the dedicated efloud path.
  _EW_SMC_LEAK_FIELDS_FOR_EFLOUD = frozenset({
      "min_confluence",   # 1-10 in EW+SMC, 0-100 in efloud
  })


  async def _start_efloud(**kwargs):
      """Construct and start the efloud SMC orchestrator.

      Resolution order for EfloudConfig knobs:
        1. `bot_runtime_config` row (panel-saved, source of truth)
        2. Explicit kwargs that match EfloudConfig fields and aren't in
           `_EW_SMC_LEAK_FIELDS_FOR_EFLOUD` and aren't None
        3. EfloudConfig defaults (only if DB unreachable)
      """
      from src.services.bot.efloud import EfloudConfig
      from src.services.bot.efloud.orchestrator import EfloudOrchestrator
      from src.services.bot.efloud.db_repository import load_bot_config
      from src.services.db import db_pool

      try:
          base = await load_bot_config(db_pool)  # EfloudConfig
      except Exception as exc:
          import logging
          logging.getLogger(__name__).warning(
              "_start_efloud: load_bot_config failed, using defaults: %s", exc
          )
          base = EfloudConfig()

      cfg_fields = set(EfloudConfig.model_fields.keys())
      overrides = {
          k: v for k, v in kwargs.items()
          if k in cfg_fields
          and k not in _EW_SMC_LEAK_FIELDS_FOR_EFLOUD
          and v is not None
      }

      merged = base.model_dump()
      merged.update(overrides)
      bot = EfloudOrchestrator(config=EfloudConfig(**merged))
      await bot.start()
      return bot
  ```

- [ ] **Step 4: Run tests — verify pass**

  ```bash
  python -m pytest tests/test_start_bot_dispatcher.py -v
  ```

  Expected: 4/4 PASS.

- [ ] **Step 5: Run full efloud test suite — no regressions**

  ```bash
  python -m pytest tests/ -k "efloud or start_bot" -q
  ```

- [ ] **Step 6: Commit**

  ```bash
  git add ai-engine/src/services/bot/utils.py ai-engine/tests/test_start_bot_dispatcher.py
  git commit -m "fix(efloud): _start_efloud loads bot_runtime_config + filters EW+SMC leak (TUZAK 7)"
  ```

---

## Chunk 2 — Wire safety + scan + signal in run_cycle (Faz 1-3)

> **Goal of this chunk:** at the end, `_scan_symbol` calls signals.compute_signal with real OHLCV and returns a SignalResult or None. No execution yet — Chunk 3 wires that. Splitting keeps each TDD step self-contained.

### Task 1.1: Pure helpers in `_runtime.py` — fetch OHLCV map for a symbol

**Files:**
- Create: `ai-engine/src/services/bot/efloud/_runtime.py`
- Test: `ai-engine/tests/test_efloud_runtime.py` (create)

- [ ] **Step 1: Failing test**

  ```python
  """Tests for efloud runtime helpers (per-cycle scan plumbing)."""

  import pytest
  from src.services.bot.efloud import EfloudConfig


  @pytest.mark.asyncio
  class TestFetchOhlcvForSymbol:
      async def test_fetches_all_required_timeframes(self, monkeypatch):
          calls = []
          async def fake_get(symbol, tf, limit=200):
              calls.append((symbol, tf, limit))
              return [[i*1000, 1.0, 2.0, 0.5, 1.5, 100.0] for i in range(50)]
          monkeypatch.setattr(
              "src.services.binance_ws.get_recent_candles", fake_get
          )

          from src.services.bot.efloud._runtime import fetch_ohlcv_for_symbol
          cfg = EfloudConfig()
          out = await fetch_ohlcv_for_symbol("BTCUSDT", cfg)

          assert set(out.keys()) >= {cfg.htf, cfg.mtf, cfg.entry}
          tfs_called = {tf for (_s, tf, _l) in calls}
          assert {cfg.htf, cfg.mtf, cfg.entry}.issubset(tfs_called)

      async def test_returns_empty_dict_on_fetch_error(self, monkeypatch):
          async def fake_get(symbol, tf, limit=200):
              raise RuntimeError("upstream down")
          monkeypatch.setattr(
              "src.services.binance_ws.get_recent_candles", fake_get
          )

          from src.services.bot.efloud._runtime import fetch_ohlcv_for_symbol
          out = await fetch_ohlcv_for_symbol("BTCUSDT", EfloudConfig())
          assert out == {}
  ```

- [ ] **Step 2: Implement `_runtime.py`**

  ```python
  """efloud per-cycle runtime helpers — separated from orchestrator for testability.

  Pure functions over async IO; the orchestrator wires them into its loop.
  """

  from __future__ import annotations

  import asyncio
  import logging
  from typing import Any

  from src.services.binance_ws import get_recent_candles
  from .config import EfloudConfig

  log = logging.getLogger(__name__)


  async def fetch_ohlcv_for_symbol(
      symbol: str, config: EfloudConfig, *, limit: int = 200
  ) -> dict[str, list]:
      """Fetch the 4 timeframes efloud needs (daily optional). Returns {} on any error."""
      tfs = [config.htf, config.mtf, config.entry]
      if config.daily:
          tfs.append(config.daily)
      try:
          results = await asyncio.gather(
              *[get_recent_candles(symbol, tf, limit=limit) for tf in tfs],
              return_exceptions=True,
          )
      except Exception as exc:
          log.warning("fetch_ohlcv_for_symbol(%s): gather failed: %s", symbol, exc)
          return {}

      out: dict[str, list] = {}
      for tf, res in zip(tfs, results):
          if isinstance(res, BaseException):
              log.warning("fetch_ohlcv_for_symbol(%s, %s) failed: %s", symbol, tf, res)
              continue
          out[tf] = res
      return out
  ```

- [ ] **Step 3: Tests pass**

  ```bash
  python -m pytest tests/test_efloud_runtime.py::TestFetchOhlcvForSymbol -v
  ```

- [ ] **Step 4: Commit**

  ```bash
  git add ai-engine/src/services/bot/efloud/_runtime.py ai-engine/tests/test_efloud_runtime.py
  git commit -m "feat(efloud): add fetch_ohlcv_for_symbol helper (4-TF parallel fetch)"
  ```

### Task 1.2: Wire `_scan_symbol` to compute_signal (no execution yet)

**Files:**
- Modify: `ai-engine/src/services/bot/efloud/orchestrator.py`
- Test: `ai-engine/tests/test_efloud_orchestrator_wiring.py` (create)

- [ ] **Step 1: Failing test**

  ```python
  """Integration tests for the wired EfloudOrchestrator loop."""

  import pytest
  from src.services.bot.efloud import EfloudConfig
  from src.services.bot.efloud.orchestrator import EfloudOrchestrator
  from src.services.bot.efloud.signals import SignalResult


  @pytest.mark.asyncio
  class TestScanSymbolWiring:
      async def test_no_data_no_signal_no_action(self, monkeypatch):
          # OHLCV fetch returns empty
          async def fake_fetch(symbol, config, **_): return {}
          monkeypatch.setattr(
              "src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
              fake_fetch,
          )
          orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
          # Should NOT raise; signals_generated stays 0.
          await orch._scan_symbol("BTCUSDT")
          assert orch._signal_count == 0

      async def test_signal_present_increments_counter(self, monkeypatch):
          async def fake_fetch(symbol, config, **_):
              return {"4h": [[i*1000, 1, 2, 0.5, 1.5, 100] for i in range(50)],
                      "1h": [[i*1000, 1, 2, 0.5, 1.5, 100] for i in range(50)],
                      "15m":[[i*1000, 1, 2, 0.5, 1.5, 100] for i in range(50)]}
          monkeypatch.setattr(
              "src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
              fake_fetch,
          )
          fake_signal = SignalResult(
              symbol="BTCUSDT", direction="LONG", entry_price=1.5,
              stop_loss=1.0, take_profit_1=2.0, take_profit_2=2.5,
              confluence_score=72.0, rr=2.5,
          )
          monkeypatch.setattr(
              "src.services.bot.efloud.orchestrator.compute_signal",
              lambda *, symbol, ohlcv_by_tf, config: fake_signal,
          )
          orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
          await orch._scan_symbol("BTCUSDT")
          assert orch._signal_count == 1
          assert orch._last_signals["BTCUSDT"] is fake_signal
  ```

- [ ] **Step 2: Modify orchestrator**

  Top of `orchestrator.py`, add imports:

  ```python
  from .signals import compute_signal, SignalResult
  from ._runtime import fetch_ohlcv_for_symbol
  ```

  Init: add counters:

  ```python
  def __init__(self, config: EfloudConfig | None = None):
      self.config = config or EfloudConfig()
      self._task: asyncio.Task | None = None
      self._stop_event = asyncio.Event()
      self._cycle_count = 0
      self._signal_count = 0
      self._last_signals: dict[str, SignalResult] = {}
  ```

  Replace `_scan_symbol`:

  ```python
  async def _scan_symbol(self, symbol: str) -> SignalResult | None:
      """Fetch 4-TF OHLCV → compute_signal → record. No execution yet."""
      ohlcv_by_tf = await fetch_ohlcv_for_symbol(symbol, self.config)
      if not ohlcv_by_tf:
          return None
      signal = compute_signal(
          symbol=symbol, ohlcv_by_tf=ohlcv_by_tf, config=self.config,
      )
      if signal is None:
          return None
      self._signal_count += 1
      self._last_signals[symbol] = signal
      log.info(
          "efloud signal: %s %s @ %.4f score=%.1f rr=%.2f",
          symbol, signal.direction, signal.entry_price,
          signal.confluence_score, signal.rr,
      )
      return signal
  ```

- [ ] **Step 3: Tests pass**

  ```bash
  python -m pytest tests/test_efloud_orchestrator_wiring.py::TestScanSymbolWiring -v
  ```

- [ ] **Step 4: Commit**

  ```bash
  git add ai-engine/src/services/bot/efloud/orchestrator.py ai-engine/tests/test_efloud_orchestrator_wiring.py
  git commit -m "feat(efloud): wire _scan_symbol to compute_signal (no execution yet)"
  ```

### Task 1.3: Wire safety check at start of `run_cycle`

**Files:**
- Modify: `ai-engine/src/services/bot/efloud/orchestrator.py`
- Modify: `ai-engine/tests/test_efloud_orchestrator_wiring.py`

- [ ] **Step 1: Failing test**

  ```python
  @pytest.mark.asyncio
  class TestRunCycleSafetyGate:
      async def test_breaker_tripped_skips_all_scans(self, monkeypatch):
          scanned = []
          async def fake_scan(self, symbol):
              scanned.append(symbol)
              return None
          monkeypatch.setattr(
              "src.services.bot.efloud.orchestrator.EfloudOrchestrator._scan_symbol",
              fake_scan,
          )
          # Stub breaker as TRIPPED
          from src.services.bot.efloud.safety import BreakerState
          monkeypatch.setattr(
              "src.services.bot.efloud.orchestrator._read_breaker_state",
              lambda config: BreakerState(tripped=True, reason="manual"),
          )
          orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT", "ETHUSDT"]))
          await orch.run_cycle()
          assert scanned == []  # tripped → no scans
          assert orch._cycle_count == 1  # cycle still counts (loop ran)

      async def test_breaker_clear_runs_all_scans(self, monkeypatch):
          scanned = []
          async def fake_scan(self, symbol):
              scanned.append(symbol)
              return None
          monkeypatch.setattr(
              "src.services.bot.efloud.orchestrator.EfloudOrchestrator._scan_symbol",
              fake_scan,
          )
          from src.services.bot.efloud.safety import BreakerState
          monkeypatch.setattr(
              "src.services.bot.efloud.orchestrator._read_breaker_state",
              lambda config: BreakerState(tripped=False),
          )
          orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT", "ETHUSDT"]))
          await orch.run_cycle()
          assert scanned == ["BTCUSDT", "ETHUSDT"]
  ```

- [ ] **Step 2: Implement breaker reader and gate**

  In `orchestrator.py`, after imports, add:

  ```python
  def _read_breaker_state(config: EfloudConfig):
      """Module-level shim so tests can monkeypatch a fixed BreakerState.

      Production: reads from `efloud_state.breaker_state` JSONB via db_pool.
      Empty/missing row → BreakerState() (not tripped).
      """
      from .safety import BreakerState  # local import to keep top-level surface narrow
      try:
          from src.services.bot.efloud.db_repository import load_efloud_state
          from src.services.db import db_pool
          import asyncio
          # Sync wrapper; called from run_cycle which is already async — convert.
          # But _read_breaker_state is sync per signature: orchestrator awaits the
          # async repository inside run_cycle directly instead. See run_cycle.
          return BreakerState()
      except Exception:
          return BreakerState()
  ```

  > **Note:** the sync shim above is only for tests. Production `run_cycle` should call the async path directly. Update accordingly:

  Modify `run_cycle`:

  ```python
  async def run_cycle(self) -> None:
      """One scan pass. Increments cycle_count even if breaker tripped."""
      self._cycle_count += 1
      # Safety gate FIRST — refuses scans if breaker tripped (CLAUDE.md inv #1).
      breaker = await self._load_breaker_state()
      if breaker.tripped:
          log.warning(
              "efloud cycle %d: breaker tripped (%s) — skipping scans",
              self._cycle_count, breaker.reason,
          )
          self._last_breaker = breaker
          return
      self._last_breaker = breaker
      for symbol in self.config.symbols:
          try:
              await self._scan_symbol(symbol)
          except Exception:
              log.exception("efloud _scan_symbol(%s) failed", symbol)

  async def _load_breaker_state(self):
      """Async DB read; tests monkeypatch the module-level _read_breaker_state shim."""
      from .safety import BreakerState
      # Tests can override via _read_breaker_state; production reads DB.
      override = _read_breaker_state(self.config)
      if override.tripped or override.reason != "none":
          return override
      try:
          from src.services.bot.efloud.db_repository import load_efloud_state
          from src.services.db import db_pool
          from src.config import settings
          user_id = getattr(settings, "platform_user_id", None) or "00000000-0000-0000-0000-000000000000"
          snap = await load_efloud_state(db_pool, user_id=user_id)
          return snap.breaker_state
      except Exception as exc:
          log.warning("efloud: breaker state load failed: %s", exc)
          return BreakerState()
  ```

  Init: add `self._last_breaker = None`.

- [ ] **Step 3: Tests pass**

  ```bash
  python -m pytest tests/test_efloud_orchestrator_wiring.py::TestRunCycleSafetyGate -v
  ```

- [ ] **Step 4: Commit**

  ```bash
  git add ai-engine/src/services/bot/efloud/orchestrator.py ai-engine/tests/test_efloud_orchestrator_wiring.py
  git commit -m "feat(efloud): safety breaker gates run_cycle scans"
  ```

---

## Chunk 3 — Execution wiring + lifecycle management (Faz 4-5)

> Will be detailed after Chunk 1-2 lands and reviewer approves.
>
> **Outline:**
>
> - Task 2.1: SignalToOrder helper (pure: SignalResult + EfloudConfig + balance → OrderRequest with size)
> - Task 2.2: `_open_position_from_signal` wires SignalToOrder → OrderGateway.place_entry → seal via OrderSealGuard → record in self._positions
> - Task 2.3: `manage_existing_positions` per cycle — checks fills via `OrderSealService.check_filled`, fires `lifecycle.on_tp1_fill` / `on_sl_fill` mapping
> - Task 2.4: Symbol-level lock to prevent racy double-entry (mirrors `BotOrchestrator._symbol_locks`)
> - Task 2.5: Paper mode short-circuit — if `config.testnet` AND `mode=="paper"`, write fills to in-memory ledger instead of OrderGateway

---

## Chunk 4 — State persistence + status enrichment (Faz 6-7)

> **Outline (detailed after Chunk 3):**
>
> - Task 3.1: `save_efloud_state` after each cycle (breaker, positions, telemetry counters)
> - Task 3.2: Load state on `EfloudOrchestrator.start()` (resume positions across restarts — CLAUDE.md invariant #1)
> - Task 3.3: `_status.py` mapper: `EfloudOrchestrator → BotOrchestrator-compatible dict` (kill_switch_triggered, signals_generated, active_trades, closed_trades, total_pnl, current_drawdown_pct, etc.)
> - Task 3.4: Update `EfloudOrchestrator.get_status()` to return the mapped dict (TUZAK 8 fix)
> - Task 3.5: Update `setups.py:/bot/status` smoke test to assert all keys populate when strategy=efloud

---

## Chunk 5 — Real testnet soak + mainnet readiness handoff (Faz 9-10)

> **Outline (detailed after Chunk 4):**
>
> - Task 4.1: Operator flips strategy=efloud via panel (depends on Faz 8 hotfix being live)
> - Task 4.2: Run `soak_monitor_efloud.sh` for 60 minutes; document signals/positions observed
> - Task 4.3: If clean: write `2026-05-XX-efloud-mainnet-cutover.md` follow-up plan with USER APPROVAL gate
> - Task 4.4: If issues: file an issue per anomaly + pause; do NOT proceed to mainnet

---

## Verification

End-to-end after Chunk 4:

1. **Unit tests** — `python -m pytest tests/test_efloud_*.py tests/test_internal_secret_middleware.py -v`. Expect all green.

2. **Local smoke** — `uvicorn src.main:app --port 8000`, then:
   ```bash
   curl -X POST -H "X-Internal-Secret: $AI_ENGINE_SECRET" -H "Content-Type: application/json" \
     http://localhost:8000/setups/bot/start -d '{"strategy":"efloud"}'
   curl http://localhost:8000/setups/bot/status | jq '.is_running, .signals_generated, .kill_switch_triggered'
   ```
   Expect: `is_running=true`, `signals_generated` advances over a few cycles (depends on market), `kill_switch_triggered=false`.

3. **Production curl** — after merge + Railway deploy:
   ```bash
   curl -X POST -d '{"strategy":"efloud"}' https://ai-engine-production-3071.up.railway.app/setups/bot/start
   # Expect: 401 Unauthorized (no header)
   curl -X POST -H "X-Internal-Secret: WRONG" -d '{"strategy":"efloud"}' https://ai-engine-production-3071.up.railway.app/setups/bot/start
   # Expect: 401
   curl https://u2algo.com/api/bot?action=status | jq '.signals_generated, .kill_switch_triggered'
   # Expect: integers, not nulls
   ```

4. **Soak** — `soak_monitor_efloud.sh` over 60 min after operator flip; expect signals_generated > 0 and no abort.

---

## Reused existing services

- `src/services/binance_ws.get_recent_candles` — OHLCV fetch (cached)
- `src/services/binance_trading.BinanceTradingClient` — REST trade execution
- `src/services/order_seal.{OrderSealGuard,OrderSealService}` — duplicate-placement protection (CLAUDE.md inv #8)
- `src/services/order_gateway.OrderGateway` — order routing (race-safe)
- `src/services/reconciliation.ReconciliationService` — idempotent sync (CLAUDE.md inv #2)
- `src/services/risk_manager.risk_sentinel` — global kill switch (CLAUDE.md inv #1; efloud's BreakerEngine wraps this)
- `src/services/bot/efloud/{signals,lifecycle,safety,regime,db_repository,bootstrap}` — already ported; this plan only wires them

---

## Known Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| `binance_ws.get_recent_candles` rate-limit on 4 TFs × N symbols per cycle | High | Medium | Existing helper already debounces; cycle interval default 60s; reuse `BotOrchestrator`'s pattern |
| OrderGateway raises on duplicate seal (efloud + EW+SMC running same symbol) | Medium | Medium | Different `BotMode` namespace; OrderSealGuard keyed per strategy |
| EfloudConfig persistence schema drift if migration 065 not run | Low | High | bootstrap.py self-heals; load_bot_config returns defaults on missing row |
| TUZAK 6 fix breaks panel if user forgets to set AI_ENGINE_SECRET | Medium | High | Hard gate in Task 0.2 Step 1 — operator confirmation BEFORE merge |
| First mainnet position sized incorrectly due to balance fetch race | Medium | Very high | Faz 7 (mainnet) is a SEPARATE plan with manual first-position approval |
| EW+SMC status consumers regress because schema mapping inconsistent | Low | Medium | Task 3.5 explicit smoke test verifies parity |

---

## Next Plan(s)

After Chunk 5 lands and 60-min soak is clean:

1. `2026-05-XX-efloud-mainnet-cutover.md` — Faz 7 with EFLOUD_ALLOW_MAINNET=1 + manual first-position approval
2. `2026-05-XX-efloud-config-tuning.md` — quant_lab agent auto-tunes min_confluence/min_rr from backtest history
3. `2026-05-XX-bot-multi-user.md` — drop the singleton `bot_runtime_config` assumption when more than one operator runs the platform
