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

## Chunk 3 — Execution wiring: open positions on signal (Faz 4)

> Detailed 2026-05-01 after Chunk 2 (PR #67) landed. Lifecycle management
> (TP1 trail to BE, partial close, hedge breakeven, weakness exit) is
> deferred to Chunk 4 — this chunk only opens new positions when a signal
> fires. Once placed, the exchange's SL/TP orders fill autonomously.
>
> **MVP scope:** signal → entry order → SL + TP1 + TP2 → seal → record
> LivePosition. Symbol-level locks prevent double-entry. Paper mode
> short-circuits to an in-memory ledger.
>
> **Out of scope:** TP1 trailing, hedge open/close, weakness exit, fill
> detection callbacks, reconciliation hookup. All of those live in Chunk 4.

### Task 2.1: Pure sizing helper — SignalToOrder math

**Files:**
- Create: `ai-engine/src/services/bot/efloud/_sizing.py`
- Test: `ai-engine/tests/test_efloud_sizing.py`

Computes the entry quantity from a signal + config + account balance. No
side effects, no I/O — keeps the tricky risk math testable in isolation.

- [ ] **Step 1: Failing test — full sizing matrix**

```python
# tests/test_efloud_sizing.py
import pytest
from src.services.bot.efloud._sizing import compute_order_qty
from src.services.bot.efloud.config import EfloudConfig
from src.services.bot.efloud.signals import SignalResult

def _signal(direction="long", entry=100.0, sl=98.0):
    return SignalResult(
        symbol="BTCUSDT", direction=direction, confluence_score=70,
        entry_price=entry, stop_loss=sl, take_profit_1=110.0,
        take_profit_2=120.0, risk_reward=5.0, timestamp_ms=0, reasons=[],
    )

class TestComputeOrderQty:
    def test_long_risks_configured_pct_of_balance(self):
        # balance 10000, risk 0.75% = $75 risk; sl 2% away → qty = 75 / (100 - 98) = 37.5
        cfg = EfloudConfig(risk_per_trade_pct=0.75)
        qty = compute_order_qty(_signal(), cfg, account_balance_usdt=10000)
        assert qty == pytest.approx(37.5, rel=0.01)

    def test_short_uses_absolute_sl_distance(self):
        cfg = EfloudConfig(risk_per_trade_pct=0.75)
        sig = _signal(direction="short", entry=100.0, sl=102.0)  # 2 distance
        qty = compute_order_qty(sig, cfg, account_balance_usdt=10000)
        assert qty == pytest.approx(37.5, rel=0.01)

    def test_position_notional_capped_by_max_pct(self):
        # 0.75% risk would size to $7500 notional, but max is 3% = $300
        cfg = EfloudConfig(risk_per_trade_pct=0.75, max_position_notional_pct=3.0)
        sig = _signal(entry=100.0, sl=99.99)  # tiny SL distance → huge qty without cap
        qty = compute_order_qty(sig, cfg, account_balance_usdt=10000)
        assert qty * 100.0 <= 300.01  # notional ≤ 3% of balance

    def test_zero_balance_returns_zero(self):
        qty = compute_order_qty(_signal(), EfloudConfig(), account_balance_usdt=0)
        assert qty == 0.0

    def test_zero_sl_distance_returns_zero(self):
        sig = _signal(entry=100.0, sl=100.0)
        qty = compute_order_qty(sig, EfloudConfig(), account_balance_usdt=10000)
        assert qty == 0.0
```

- [ ] **Step 2: Run test → ImportError**

```bash
python -m pytest tests/test_efloud_sizing.py -v
```

- [ ] **Step 3: Implement**

```python
# src/services/bot/efloud/_sizing.py
"""Pure sizing math for efloud entry orders.

Inputs are config + signal + balance; output is a float qty in base asset
units. No exchange I/O — quantization to lot/min-notional happens in the
executor where it has access to symbol filters.
"""
from .config import EfloudConfig
from .signals import SignalResult


def compute_order_qty(
    signal: SignalResult,
    config: EfloudConfig,
    *,
    account_balance_usdt: float,
) -> float:
    """Risk-based qty: balance × risk_per_trade% / sl_distance, capped by max notional."""
    if account_balance_usdt <= 0:
        return 0.0
    sl_distance = abs(signal.entry_price - signal.stop_loss)
    if sl_distance <= 0:
        return 0.0
    risk_usdt = account_balance_usdt * (config.risk_per_trade_pct / 100.0)
    risk_qty = risk_usdt / sl_distance
    max_notional = account_balance_usdt * (config.max_position_notional_pct / 100.0)
    notional_qty = max_notional / signal.entry_price if signal.entry_price > 0 else 0.0
    return min(risk_qty, notional_qty)
```

- [ ] **Step 4: Test passes**

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/bot/efloud/_sizing.py ai-engine/tests/test_efloud_sizing.py
git commit -m "feat(efloud): pure sizing helper (risk-based qty + notional cap)"
```

### Task 2.2: Executor — open_position wires signal → orders → seal

**Files:**
- Create: `ai-engine/src/services/bot/efloud/_executor.py`
- Test: `ai-engine/tests/test_efloud_executor.py`

`EfloudExecutor.open_position(signal, config)`:
1. Look up account balance via trading client
2. Compute qty via `_sizing.compute_order_qty`; bail if 0
3. `gateway.place_entry_order(...)` with `caller="efloud_entry"`; bail on rejection
4. After fill: `gateway.place_sl_order` (full qty) + `gateway.place_tp_order` (60% TP1, 40% TP2)
5. `seal_service.seal(...)` with all order IDs
6. Append `LivePosition` to `self.positions` and return it

Paper mode (no `trading_client`): write to `_PaperLedger` instead, return `LivePosition` with synthetic IDs. Tests cover both.

- [ ] **Step 1: Failing test**

```python
# tests/test_efloud_executor.py
import pytest
from unittest.mock import AsyncMock, MagicMock
from src.services.bot.efloud._executor import EfloudExecutor, _PaperLedger
from src.services.bot.efloud.config import EfloudConfig
from src.services.bot.efloud.signals import SignalResult


def _signal(symbol="BTCUSDT", direction="long"):
    return SignalResult(
        symbol=symbol, direction=direction, confluence_score=70,
        entry_price=100.0, stop_loss=98.0, take_profit_1=104.0,
        take_profit_2=110.0, risk_reward=2.0, timestamp_ms=0, reasons=[],
    )

class _FakeClient:
    market_type = "futures"
    async def get_account(self):
        return {"availableBalance": "10000", "positions": []}
    def round_quantity(self, q, info): return round(q, 3)
    def round_price(self, p, info): return round(p, 4)
    async def get_exchange_info(self, symbol): return {"min_notional": 5.0}
    async def get_mark_price(self, symbol): return 100.0


@pytest.mark.asyncio
class TestEfloudExecutorLive:
    async def test_open_position_places_entry_sl_tp_and_seals(self):
        client = _FakeClient()
        gateway = MagicMock()
        gateway.place_entry_order = AsyncMock(return_value={
            "orderId": 1, "status": "FILLED", "executedQty": "37.5", "avgPrice": "100.0",
        })
        gateway.place_sl_order = AsyncMock(return_value={"orderId": 2})
        gateway.place_tp_order = AsyncMock(side_effect=[
            {"orderId": 3}, {"orderId": 4},
        ])
        seal_service = MagicMock()
        seal_service.seal = AsyncMock()

        ex = EfloudExecutor(client=client, gateway=gateway, seal_service=seal_service)
        pos = await ex.open_position(_signal(), EfloudConfig())

        assert pos is not None
        assert pos.symbol == "BTCUSDT"
        assert pos.direction == "LONG"
        assert pos.is_open
        gateway.place_entry_order.assert_awaited_once()
        gateway.place_sl_order.assert_awaited_once()
        assert gateway.place_tp_order.await_count == 2
        seal_service.seal.assert_awaited_once()

    async def test_entry_rejection_returns_none_and_no_seal(self):
        client = _FakeClient()
        gateway = MagicMock()
        gateway.place_entry_order = AsyncMock(return_value={"rejected": True, "reason": "kill switch"})
        gateway.place_sl_order = AsyncMock()
        gateway.place_tp_order = AsyncMock()
        seal_service = MagicMock(); seal_service.seal = AsyncMock()

        ex = EfloudExecutor(client=client, gateway=gateway, seal_service=seal_service)
        pos = await ex.open_position(_signal(), EfloudConfig())
        assert pos is None
        gateway.place_sl_order.assert_not_awaited()
        seal_service.seal.assert_not_awaited()

    async def test_zero_qty_skips_entry(self):
        client = _FakeClient()
        # Force zero balance via patched get_account
        async def empty_acct(): return {"availableBalance": "0", "positions": []}
        client.get_account = empty_acct
        gateway = MagicMock(); gateway.place_entry_order = AsyncMock()
        seal_service = MagicMock()

        ex = EfloudExecutor(client=client, gateway=gateway, seal_service=seal_service)
        pos = await ex.open_position(_signal(), EfloudConfig())
        assert pos is None
        gateway.place_entry_order.assert_not_awaited()


@pytest.mark.asyncio
class TestEfloudExecutorPaper:
    async def test_paper_mode_no_gateway_calls_records_in_ledger(self):
        ex = EfloudExecutor(client=None, gateway=None, seal_service=None)
        pos = await ex.open_position(_signal(), EfloudConfig())
        assert pos is not None
        assert pos.is_open
        assert isinstance(ex.paper_ledger, _PaperLedger)
        assert len(ex.paper_ledger.entries) == 1
        ledger_entry = ex.paper_ledger.entries[0]
        assert ledger_entry["symbol"] == "BTCUSDT"
        assert ledger_entry["direction"] == "LONG"
```

- [ ] **Step 2: Run → ImportError**

- [ ] **Step 3: Implement** — see code in step 5 of task; main shape:

```python
# src/services/bot/efloud/_executor.py
"""Executor: SignalResult → opened position with SL/TP/seal.

Live mode requires (client, gateway, seal_service). Paper mode (any of
those None) records to an in-memory _PaperLedger for testnet without
actual API calls.
"""
import logging
import uuid
from dataclasses import dataclass, field
from typing import Any, Optional

from .config import EfloudConfig
from .lifecycle import LivePosition, PositionLifecycle
from .signals import SignalResult
from ._sizing import compute_order_qty

log = logging.getLogger(__name__)


@dataclass
class _PaperLedger:
    """In-memory record of paper trades (testnet without real orders)."""
    entries: list[dict[str, Any]] = field(default_factory=list)


class EfloudExecutor:
    def __init__(self, client, gateway, seal_service):
        self.client = client
        self.gateway = gateway
        self.seal_service = seal_service
        self.lifecycle = PositionLifecycle()
        self.paper_ledger = _PaperLedger()
        self._is_paper = client is None or gateway is None or seal_service is None
        if self._is_paper:
            log.info("EfloudExecutor in PAPER mode (one of client/gateway/seal is None)")

    async def open_position(
        self, signal: SignalResult, config: EfloudConfig,
    ) -> Optional[LivePosition]:
        if self._is_paper:
            return self._open_paper(signal, config)
        return await self._open_live(signal, config)

    def _open_paper(self, signal, config) -> LivePosition:
        # Use defaults: balance assumed 10000 for paper sizing
        qty = compute_order_qty(signal, config, account_balance_usdt=10000.0)
        if qty <= 0:
            return None
        direction = "LONG" if signal.direction == "long" else "SHORT"
        pos = self.lifecycle.open_position(
            symbol=signal.symbol, direction=direction,
            entry_price=signal.entry_price, size=qty,
            sl=signal.stop_loss, tp1=signal.take_profit_1, tp2=signal.take_profit_2,
            scenario_id=f"paper-{uuid.uuid4().hex[:8]}",
        )
        self.paper_ledger.entries.append({
            "symbol": signal.symbol, "direction": direction,
            "entry": signal.entry_price, "size": qty,
            "sl": signal.stop_loss, "tp1": signal.take_profit_1, "tp2": signal.take_profit_2,
            "position_id": pos.id,
        })
        log.info("PAPER: opened %s %s qty=%.6f entry=%.4f", signal.symbol, direction, qty, signal.entry_price)
        return pos

    async def _open_live(self, signal, config) -> Optional[LivePosition]:
        # 1. Balance
        try:
            acct = await self.client.get_account()
            balance = float(acct.get("availableBalance", 0))
        except Exception as exc:
            log.warning("efloud open: account fetch failed: %s — abort", exc)
            return None

        # 2. Sizing
        qty = compute_order_qty(signal, config, account_balance_usdt=balance)
        if qty <= 0:
            log.info("efloud open: qty=0 for %s (balance=%.2f) — skip", signal.symbol, balance)
            return None

        try:
            info = await self.client.get_exchange_info(signal.symbol)
            qty = self.client.round_quantity(qty, info)
        except Exception:
            info = {}
        if qty <= 0:
            return None

        is_long = signal.direction == "long"
        direction_pos_side = "LONG" if is_long else "SHORT"
        entry_side = "BUY" if is_long else "SELL"
        close_side = "SELL" if is_long else "BUY"

        # 3. Entry via gateway
        entry = await self.gateway.place_entry_order(
            symbol=signal.symbol, side=entry_side, quantity=qty,
            position_side=direction_pos_side, caller="efloud_entry",
        )
        if entry.get("rejected"):
            log.warning("efloud entry rejected for %s: %s", signal.symbol, entry.get("reason"))
            return None

        actual_qty = float(entry.get("executedQty", qty)) or qty
        actual_price = float(entry.get("avgPrice", signal.entry_price)) or signal.entry_price

        # 4. SL + TP1 + TP2
        sl_oid = tp1_oid = tp2_oid = None
        sl_qty = tp1_qty = tp2_qty = 0.0
        try:
            sl_o = await self.gateway.place_sl_order(
                symbol=signal.symbol, side=close_side, quantity=actual_qty,
                stop_price=self.client.round_price(signal.stop_loss, info) if info else signal.stop_loss,
                position_side=direction_pos_side, caller="efloud_initial_sl",
            )
            if not sl_o.get("rejected"):
                sl_oid = str(sl_o.get("orderId", ""))
                sl_qty = actual_qty

            tp1_qty = actual_qty * 0.6
            tp2_qty = actual_qty - tp1_qty
            if info:
                tp1_qty = self.client.round_quantity(tp1_qty, info)
                tp2_qty = self.client.round_quantity(tp2_qty, info)

            tp1_o = await self.gateway.place_tp_order(
                symbol=signal.symbol, side=close_side, quantity=tp1_qty,
                stop_price=self.client.round_price(signal.take_profit_1, info) if info else signal.take_profit_1,
                position_side=direction_pos_side, caller="efloud_initial_tp1",
            )
            if not tp1_o.get("rejected"):
                tp1_oid = str(tp1_o.get("orderId", ""))

            tp2_o = await self.gateway.place_tp_order(
                symbol=signal.symbol, side=close_side, quantity=tp2_qty,
                stop_price=self.client.round_price(signal.take_profit_2, info) if info else signal.take_profit_2,
                position_side=direction_pos_side, caller="efloud_initial_tp2",
            )
            if not tp2_o.get("rejected"):
                tp2_oid = str(tp2_o.get("orderId", ""))
        except Exception:
            log.exception("efloud SL/TP placement raised — position is open without protection")

        # 5. Seal
        trade_id = f"efloud-{signal.symbol}-{uuid.uuid4().hex[:8]}"
        try:
            await self.seal_service.seal(
                trade_id=trade_id, symbol=signal.symbol, position_side=direction_pos_side,
                entry_price=actual_price, stop_loss=signal.stop_loss,
                tp1=signal.take_profit_1, tp2=signal.take_profit_2,
                sl_order_id=sl_oid or "", tp1_order_id=tp1_oid or "",
                tp2_order_id=tp2_oid or "",
                actual_sl_qty=sl_qty, actual_tp1_qty=tp1_qty, actual_tp2_qty=tp2_qty,
            )
        except Exception:
            log.exception("efloud seal failed for %s — orders are placed but unsealed", signal.symbol)

        # 6. Record LivePosition
        pos = self.lifecycle.open_position(
            symbol=signal.symbol, direction=direction_pos_side,
            entry_price=actual_price, size=actual_qty,
            sl=signal.stop_loss, tp1=signal.take_profit_1, tp2=signal.take_profit_2,
            scenario_id=trade_id,
        )
        log.info(
            "efloud LIVE: opened %s %s qty=%.6f entry=%.4f sl=%.4f tp1=%.4f tp2=%.4f",
            signal.symbol, direction_pos_side, actual_qty, actual_price,
            signal.stop_loss, signal.take_profit_1, signal.take_profit_2,
        )
        return pos
```

- [ ] **Step 4: Tests pass**

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/bot/efloud/_executor.py ai-engine/tests/test_efloud_executor.py
git commit -m "feat(efloud): EfloudExecutor opens positions (live + paper modes)"
```

### Task 2.3: Wire executor into orchestrator with symbol locks

**Files:**
- Modify: `ai-engine/src/services/bot/efloud/orchestrator.py`
- Test: `ai-engine/tests/test_efloud_orchestrator_execution.py`

`_scan_symbol` already returns the signal. Now it should:
1. Acquire per-symbol asyncio lock
2. Skip if `lifecycle.same_direction_open(symbol, direction)` returns existing position
3. Call `executor.open_position(signal, config)` if signal exists
4. Increment `_position_count` on success

Symbol-level lock prevents two concurrent `_scan_symbol` calls for the same
symbol from both opening positions (the gateway has its own lock but we want
to short-circuit before even computing signals on a symbol where we just
opened).

`__init__` adds `self.executor: EfloudExecutor` (lazy/optional in tests).

- [ ] **Step 1: Failing test**

```python
# tests/test_efloud_orchestrator_execution.py
import asyncio
import pytest
from unittest.mock import AsyncMock, MagicMock
from src.services.bot.efloud import EfloudConfig
from src.services.bot.efloud.orchestrator import EfloudOrchestrator
from src.services.bot.efloud.signals import SignalResult


@pytest.mark.asyncio
class TestOrchestratorExecution:
    async def test_signal_triggers_open_position(self, monkeypatch):
        cfg = EfloudConfig(symbols=["BTCUSDT"], testnet=True)
        orch = EfloudOrchestrator(config=cfg)

        # Wire signal: _scan_symbol should now also call executor
        sig = SignalResult(
            symbol="BTCUSDT", direction="long", confluence_score=70,
            entry_price=100.0, stop_loss=98.0, take_profit_1=104.0,
            take_profit_2=110.0, risk_reward=2.0, timestamp_ms=0, reasons=[],
        )

        async def _fake_fetch(symbol, config, **kwargs):
            return {config.htf: [[0,1,1,1,1,1]], config.mtf: [[0,1,1,1,1,1]], config.entry: [[0,1,1,1,1,1]]}
        monkeypatch.setattr("src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol", _fake_fetch)
        monkeypatch.setattr("src.services.bot.efloud.orchestrator.compute_signal", lambda **k: sig)

        opened = []
        async def fake_open(s, c):
            opened.append(s)
            return MagicMock(symbol=s.symbol, direction="LONG", is_open=True)
        orch.executor.open_position = fake_open

        await orch._scan_symbol("BTCUSDT")
        assert len(opened) == 1
        assert opened[0].symbol == "BTCUSDT"
        assert orch._position_count == 1

    async def test_existing_open_position_skips_scan(self, monkeypatch):
        cfg = EfloudConfig(symbols=["BTCUSDT"], testnet=True)
        orch = EfloudOrchestrator(config=cfg)

        # Pre-open paper position
        from src.services.bot.efloud.signals import SignalResult
        sig = SignalResult(symbol="BTCUSDT", direction="long", confluence_score=70,
            entry_price=100.0, stop_loss=98.0, take_profit_1=104.0, take_profit_2=110.0,
            risk_reward=2.0, timestamp_ms=0, reasons=[])
        await orch.executor.open_position(sig, cfg)

        # Now try to scan again — should short-circuit
        called = []
        async def _fake_fetch(*a, **k):
            called.append("fetched")
            return {"4h": [], "1h": [], "15m": []}
        monkeypatch.setattr("src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol", _fake_fetch)

        await orch._scan_symbol("BTCUSDT")
        # Existing position → fetch never called
        assert called == []

    async def test_symbol_lock_serializes_concurrent_scans(self, monkeypatch):
        cfg = EfloudConfig(symbols=["BTCUSDT"], testnet=True)
        orch = EfloudOrchestrator(config=cfg)

        order = []
        async def slow_fetch(symbol, config, **kwargs):
            order.append(f"fetch_start:{len(order)}")
            await asyncio.sleep(0.01)
            order.append(f"fetch_end:{len(order)}")
            return {config.htf: [], config.mtf: [], config.entry: []}
        monkeypatch.setattr("src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol", slow_fetch)

        # Two concurrent scans on same symbol
        await asyncio.gather(orch._scan_symbol("BTCUSDT"), orch._scan_symbol("BTCUSDT"))
        # Lock means second scan starts AFTER first ends
        assert order == ["fetch_start:0", "fetch_end:1", "fetch_start:2", "fetch_end:3"]
```

- [ ] **Step 2: Run → AttributeError on _position_count / lock missing**

- [ ] **Step 3: Implement**

In `EfloudOrchestrator.__init__`:
```python
self._symbol_locks: dict[str, asyncio.Lock] = {}
self._position_count = 0
self.executor = EfloudExecutor(client=None, gateway=None, seal_service=None)  # paper by default
```

Add helper:
```python
def _get_symbol_lock(self, symbol: str) -> asyncio.Lock:
    return self._symbol_locks.setdefault(symbol, asyncio.Lock())
```

Modify `_scan_symbol`:
```python
async def _scan_symbol(self, symbol):
    async with self._get_symbol_lock(symbol):
        # Short-circuit if any direction is already open
        if self.executor.lifecycle.open_positions(symbol=symbol):
            return None

        ohlcv_by_tf = await fetch_ohlcv_for_symbol(symbol, self.config)
        if not any(ohlcv_by_tf.values()):
            return None
        try:
            signal = compute_signal(symbol=symbol, ohlcv_by_tf=ohlcv_by_tf, config=self.config)
        except Exception:
            log.exception("efloud compute_signal(%s) failed", symbol)
            return None
        if signal is None:
            return None
        self._signal_count += 1
        self._last_signals[symbol] = signal
        log.info(
            "efloud signal: %s %s @ %.4f score=%.1f rr=%.2f",
            symbol, signal.direction, signal.entry_price,
            signal.confluence_score, signal.risk_reward,
        )

        try:
            opened = await self.executor.open_position(signal, self.config)
            if opened is not None:
                self._position_count += 1
        except Exception:
            log.exception("efloud open_position(%s) raised", symbol)

        return signal
```

Wire executor with live deps when available — orchestrator can accept
optional `client/gateway/seal_service` injection in `__init__` for the
production path; defaults to paper for tests.

- [ ] **Step 4: Tests pass + existing tests still green**

```bash
python -m pytest tests/test_efloud_orchestrator_wiring.py tests/test_efloud_orchestrator_execution.py -v
```

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/bot/efloud/orchestrator.py ai-engine/tests/test_efloud_orchestrator_execution.py
git commit -m "feat(efloud): orchestrator opens position on signal (paper-by-default)"
```

### Task 2.4: Live executor wiring path (deferred to Chunk 4)

`EfloudOrchestrator.__init__` accepts optional `live_deps={"client", "gateway", "seal_service"}`
which is forwarded to `EfloudExecutor`. The `start_bot` dispatcher already
constructs `BotOrchestrator` with these — efloud will pick them up the same
way once Chunk 4's status mapper + DB persistence land. This task is just
documenting the seam; no code change here.

---

## Chunk 3 verification (after all tasks)

```bash
cd ai-engine
python -m pytest tests/test_efloud_sizing.py tests/test_efloud_executor.py \
    tests/test_efloud_orchestrator_execution.py tests/test_efloud_orchestrator_wiring.py -v
# Expect: all green
python -m pytest tests/test_efloud_*.py -v
# Expect: 144+ existing efloud tests still pass + new tests
```

---

## Chunk 4 — State persistence + status enrichment + live deps (Faz 6-7)

> **Goal:** Make efloud production-ready: positions survive restarts (CLAUDE.md inv #1), `/bot/status` payload matches the EW+SMC schema (TUZAK 8 fix), and `_start_efloud` actually injects exchange deps when called from production.

> **Branch:** `feat/efloud-chunk4-state-persistence` (base=`feat/efloud-chunk3-execution` until #68 merges, then auto-rebase to `main`).

> **Pinned Chunk 3 design decisions (do NOT touch):** paper-by-default in `EfloudExecutor`, fail-not-abort SL/TP placement, per-symbol `asyncio.Lock`, executor.lifecycle.open_positions() short-circuit. Chunk 4 only wires DB persistence + status + production deps; it does **not** modify `_executor.py` flow or `_scan_symbol` execution semantics.

### Task 3.1: `save_efloud_state` is called after every cycle

**Why:** When the orchestrator restarts (Railway redeploy, OOM kill), the breaker state and open paper positions disappear. CLAUDE.md invariant #1 requires DB-persisted kill switch state.

**Files:**
- Modify: `ai-engine/src/services/bot/efloud/orchestrator.py:80-108` (run_cycle tail)
- Test: `ai-engine/tests/test_efloud_orchestrator_persist.py` (new)

- [ ] **Step 1: Write the failing test — save called once per cycle**

```python
# ai-engine/tests/test_efloud_orchestrator_persist.py
import asyncio
import pytest
from unittest.mock import AsyncMock, patch
from src.services.bot.efloud.orchestrator import EfloudOrchestrator
from src.services.bot.efloud.config import EfloudConfig
from src.services.bot.efloud.db_repository import EfloudStateSnapshot


@pytest.mark.asyncio
async def test_run_cycle_persists_state_when_user_id_set(monkeypatch):
    monkeypatch.setenv("PLATFORM_USER_ID", "user-1")
    cfg = EfloudConfig(symbols=["BTCUSDT"])
    orch = EfloudOrchestrator(config=cfg)

    fake_save = AsyncMock()
    fake_load_snap = EfloudStateSnapshot()
    fake_load = AsyncMock(return_value=fake_load_snap)

    with patch("src.services.bot.efloud.orchestrator.load_efloud_state", fake_load), \
         patch("src.services.bot.efloud.orchestrator.save_efloud_state", fake_save), \
         patch("src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
               AsyncMock(return_value={"1d": [], "4h": [], "1h": [], "15m": []})):
        await orch.run_cycle()

    assert fake_save.await_count == 1
    args, kwargs = fake_save.await_args
    assert kwargs["user_id"] == "user-1"
    snap = kwargs["snapshot"]
    assert snap.breaker_state.tripped is False
    assert snap.positions == []  # no signal → no position
    assert snap.telemetry["cycle_count"] == 1
    assert snap.telemetry["signal_count"] == 0
    assert snap.telemetry["position_count"] == 0


@pytest.mark.asyncio
async def test_run_cycle_skips_persist_when_user_id_unset(monkeypatch):
    monkeypatch.delenv("PLATFORM_USER_ID", raising=False)
    orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
    fake_save = AsyncMock()
    with patch("src.services.bot.efloud.orchestrator.save_efloud_state", fake_save), \
         patch("src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
               AsyncMock(return_value={"1d": [], "4h": [], "1h": [], "15m": []})):
        await orch.run_cycle()
    assert fake_save.await_count == 0


@pytest.mark.asyncio
async def test_run_cycle_persist_failure_does_not_propagate(monkeypatch, caplog):
    monkeypatch.setenv("PLATFORM_USER_ID", "user-1")
    orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
    fake_save = AsyncMock(side_effect=RuntimeError("DB down"))
    fake_load = AsyncMock(return_value=EfloudStateSnapshot())
    with patch("src.services.bot.efloud.orchestrator.load_efloud_state", fake_load), \
         patch("src.services.bot.efloud.orchestrator.save_efloud_state", fake_save), \
         patch("src.services.bot.efloud.orchestrator.fetch_ohlcv_for_symbol",
               AsyncMock(return_value={"1d": [], "4h": [], "1h": [], "15m": []})):
        await orch.run_cycle()  # must not raise
    assert "efloud state persist failed" in caplog.text
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd ai-engine
python -m pytest tests/test_efloud_orchestrator_persist.py -v
```
Expected: FAIL — `save_efloud_state` never called (currently no persist hook).

- [ ] **Step 3: Wire persist into `run_cycle`**

Edit `ai-engine/src/services/bot/efloud/orchestrator.py`:

Add module imports near the top (lazy import inside method to avoid hard DB dep at module load):

```python
# (no top-level changes — keep existing imports)
```

Replace `run_cycle` body to add the persist call at the tail:

```python
async def run_cycle(self) -> None:
    """One scan pass. Always increments cycle_count.

    Order:
      1. Increment cycle counter
      2. Load breaker state (DB-persisted; defaults to not-tripped on errors)
      3. If tripped: log + skip scans
      4. Else: scan each symbol with per-symbol try/except
      5. Persist state snapshot (best-effort; failures logged not raised)
    """
    self._cycle_count += 1
    try:
        breaker = await self._load_breaker_state()
    except Exception:
        log.exception("efloud breaker load raised — defaulting to clear")
        from .safety import BreakerState
        breaker = BreakerState()
    self._last_breaker = breaker
    if breaker.tripped:
        log.warning(
            "efloud cycle %d: breaker tripped (reason=%s detail=%r) — "
            "skipping all scans this cycle",
            self._cycle_count, breaker.reason, breaker.detail,
        )
    else:
        for symbol in self.config.symbols:
            try:
                await self._scan_symbol(symbol)
            except Exception:
                log.exception("efloud _scan_symbol(%s) raised", symbol)
    # Persist whatever we've got (best-effort; doesn't break the loop)
    await self._persist_state()
```

Add `_persist_state` method on `EfloudOrchestrator`:

```python
async def _persist_state(self) -> None:
    """Snapshot runtime state to efloud_state. Best-effort: errors are
    logged but never raised so the cycle loop keeps running.

    `save_efloud_state` and `EfloudStateSnapshot` are imported at the
    TOP of this module (see Step 3 import block) so unit tests can
    patch them via `src.services.bot.efloud.orchestrator.save_efloud_state`.
    DO NOT re-import locally here — that would re-bind to db_repository's
    namespace and bypass the test's patch silently.
    """
    user_id = os.getenv("PLATFORM_USER_ID")
    if not user_id:
        return  # Already warned in _load_breaker_state
    try:
        from src.services.db import db_pool
        from .safety import BreakerState
        snapshot = EfloudStateSnapshot(
            breaker_state=self._last_breaker or BreakerState(),
            positions=list(self.executor.lifecycle.positions),
            telemetry={
                "cycle_count": self._cycle_count,
                "signal_count": self._signal_count,
                "position_count": self._position_count,
            },
        )
        await save_efloud_state(db_pool, user_id=user_id, snapshot=snapshot)
    except Exception as exc:
        log.warning("efloud state persist failed: %s", exc)
```

Top of file: replace `from .signals import SignalResult, compute_signal` block to include the persist symbols so tests can patch on the orchestrator module:

```python
from .config import EfloudConfig
from .signals import SignalResult, compute_signal
from ._runtime import fetch_ohlcv_for_symbol
from ._executor import EfloudExecutor
from .db_repository import load_efloud_state, save_efloud_state, EfloudStateSnapshot
```

(`_load_breaker_state` already does a lazy import of `load_efloud_state`; switch it to use the top-level alias so the test's patch on `orchestrator.load_efloud_state` actually intercepts. Replace the inner `from .db_repository import load_efloud_state` line with just using the now-top-level name.)

- [ ] **Step 4: Run test to verify it passes**

```bash
cd ai-engine
python -m pytest tests/test_efloud_orchestrator_persist.py -v
python -m pytest tests/test_efloud_orchestrator.py tests/test_efloud_orchestrator_wiring.py tests/test_efloud_orchestrator_execution.py -v
```
Expected: ALL PASS (3 new + existing orchestrator regression).

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/bot/efloud/orchestrator.py \
        ai-engine/tests/test_efloud_orchestrator_persist.py
git commit -m "feat(efloud): persist state after each cycle (CLAUDE.md inv #1)"
```

---

### Task 3.2: Load state on `EfloudOrchestrator.start()`

**Why:** A persisted snapshot is useless if restart doesn't read it. Open paper positions get duplicated and breaker state resets to "not tripped" on every restart. This task wires the load.

**Files:**
- Modify: `ai-engine/src/services/bot/efloud/orchestrator.py:61-78` (start method)
- Modify: `ai-engine/tests/test_efloud_orchestrator_persist.py` (extend)

- [ ] **Step 1: Write the failing test — start() loads positions + breaker**

Append to `tests/test_efloud_orchestrator_persist.py`:

```python
@pytest.mark.asyncio
async def test_start_loads_positions_from_snapshot(monkeypatch):
    monkeypatch.setenv("PLATFORM_USER_ID", "user-1")
    from src.services.bot.efloud.lifecycle import LivePosition, Entry
    from src.services.bot.efloud.safety import BreakerState

    persisted_position = LivePosition(
        id="pos-abc", symbol="BTCUSDT", direction="LONG",
        entries=[Entry("e1", 50000.0, 0.001, "2026-05-01T00:00:00+00:00", "initial")],
        sl=49000.0, tp1=51000.0, tp2=52000.0,
        opened_at="2026-05-01T00:00:00+00:00",
    )
    persisted_breaker = BreakerState(
        tripped=True, reason="daily_loss", consecutive_losses=3,
    )
    snap = EfloudStateSnapshot(breaker_state=persisted_breaker, positions=[persisted_position])

    fake_load = AsyncMock(return_value=snap)
    orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
    with patch("src.services.bot.efloud.orchestrator.load_efloud_state", fake_load):
        await orch.start()
        try:
            await asyncio.sleep(0)  # let task spin up
        finally:
            await orch.stop()

    assert len(orch.executor.lifecycle.positions) == 1
    assert orch.executor.lifecycle.positions[0].id == "pos-abc"
    assert orch._last_breaker is not None
    assert orch._last_breaker.tripped is True


@pytest.mark.asyncio
async def test_start_handles_load_failure_without_raising(monkeypatch, caplog):
    monkeypatch.setenv("PLATFORM_USER_ID", "user-1")
    fake_load = AsyncMock(side_effect=RuntimeError("DB unreachable"))
    orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
    with patch("src.services.bot.efloud.orchestrator.load_efloud_state", fake_load):
        await orch.start()
        try:
            await asyncio.sleep(0)
        finally:
            await orch.stop()
    assert "efloud state load failed" in caplog.text
    assert orch.executor.lifecycle.positions == []
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd ai-engine
python -m pytest tests/test_efloud_orchestrator_persist.py::test_start_loads_positions_from_snapshot -v
```
Expected: FAIL — start() never calls load_efloud_state.

- [ ] **Step 3: Wire load into `start`**

Replace `start` body in `orchestrator.py`:

```python
async def start(self) -> None:
    """Idempotent: calling start twice is a no-op.

    On first start: hydrate breaker + positions from efloud_state if a
    PLATFORM_USER_ID is configured. Load failures are logged and the
    orchestrator continues with empty state — better to scan than to
    refuse to boot when DB is briefly unreachable.
    """
    if self.is_running:
        log.info("EfloudOrchestrator.start: already running, skipping")
        return
    await self._hydrate_from_snapshot()
    self._stop_event.clear()
    self._task = asyncio.create_task(self._run_forever())
```

Add `_hydrate_from_snapshot`:

```python
async def _hydrate_from_snapshot(self) -> None:
    """Best-effort load of breaker + positions from efloud_state."""
    user_id = os.getenv("PLATFORM_USER_ID")
    if not user_id:
        log.warning(
            "PLATFORM_USER_ID env unset — efloud cannot hydrate persisted "
            "state on start. Open positions from prior runs will not be "
            "restored.",
        )
        return
    try:
        from src.services.db import db_pool
        snap = await load_efloud_state(db_pool, user_id=user_id)
    except Exception as exc:
        log.warning("efloud state load failed: %s — starting with empty state", exc)
        return
    self._last_breaker = snap.breaker_state
    # Restore positions onto the executor's lifecycle
    self.executor.lifecycle.positions = list(snap.positions)
    log.info(
        "efloud hydrated: %d positions, breaker_tripped=%s",
        len(snap.positions), snap.breaker_state.tripped,
    )
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd ai-engine
python -m pytest tests/test_efloud_orchestrator_persist.py -v
python -m pytest tests/test_efloud_*.py -v
```
Expected: ALL PASS (5 persist tests + full efloud regression green).

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/bot/efloud/orchestrator.py \
        ai-engine/tests/test_efloud_orchestrator_persist.py
git commit -m "feat(efloud): hydrate positions+breaker on start (resume across restarts)"
```

---

### Task 3.3: `_status.py` — pure mapper to BotOrchestrator-compatible dict

**Why:** `EfloudOrchestrator.get_status()` returns 8 fields. Soak monitor + frontend expect 18+ (`kill_switch_triggered`, `signals_generated`, `active_trades`, `closed_trades`, `total_pnl`, `current_drawdown_pct`, etc.). This is TUZAK 8. Build the mapper as a pure helper first so it's trivially testable, then call it from `get_status` in Task 3.4.

**Files:**
- Create: `ai-engine/src/services/bot/efloud/_status.py`
- Test: `ai-engine/tests/test_efloud_status.py` (new)

- [ ] **Step 1: Write the failing test — pure mapper**

```python
# ai-engine/tests/test_efloud_status.py
from src.services.bot.efloud._status import build_status_dict
from src.services.bot.efloud.config import EfloudConfig
from src.services.bot.efloud.safety import BreakerState
from src.services.bot.efloud.lifecycle import LivePosition, Entry, Exit


def test_build_status_dict_empty_runtime():
    cfg = EfloudConfig()
    out = build_status_dict(
        config=cfg, is_running=False,
        cycle_count=0, signal_count=0, position_count=0,
        breaker=BreakerState(),
        positions=[],
    )

    # All BotOrchestrator-compatible keys MUST be present (no nulls)
    for key in (
        "is_running", "strategy", "mode", "kill_switch_triggered",
        "signals_generated", "active_trades", "closed_trades",
        "total_pnl", "current_drawdown_pct", "win_count", "loss_count",
        "win_rate", "is_testnet", "symbols", "min_confluence", "min_rr",
    ):
        assert key in out, f"missing key: {key}"

    assert out["strategy"] == "efloud"
    assert out["mode"] == "live"
    assert out["is_running"] is False
    assert out["kill_switch_triggered"] is False
    assert out["signals_generated"] == 0
    assert out["active_trades"] == 0
    assert out["closed_trades"] == 0
    assert out["total_pnl"] == 0.0
    assert out["current_drawdown_pct"] == 0.0
    assert out["win_count"] == 0
    assert out["loss_count"] == 0


def test_build_status_dict_breaker_tripped():
    out = build_status_dict(
        config=EfloudConfig(), is_running=True,
        cycle_count=10, signal_count=3, position_count=1,
        breaker=BreakerState(
            tripped=True, reason="daily_loss",
            consecutive_losses=2, daily_loss_pct=4.5,
            peak_balance=10000.0, current_balance=9500.0,
        ),
        positions=[],
    )
    assert out["kill_switch_triggered"] is True
    assert out["kill_switch_reason"] == "daily_loss"
    assert out["signals_generated"] == 3
    assert out["current_drawdown_pct"] == pytest.approx(5.0)


def test_build_status_dict_pnl_from_positions():
    p_open = LivePosition(
        id="p1", symbol="BTCUSDT", direction="LONG",
        entries=[Entry("e1", 50000.0, 0.001, "t", "initial")],
        opened_at="t",
    )
    p_closed_win = LivePosition(
        id="p2", symbol="ETHUSDT", direction="LONG",
        entries=[Entry("e1", 3000.0, 0.01, "t", "initial")],
        exits=[Exit("x1", 3100.0, 0.01, "t", "TP2", pnl=1.0)],
        opened_at="t", closed_at="t", tp2_hit=True,
    )
    p_closed_loss = LivePosition(
        id="p3", symbol="SOLUSDT", direction="SHORT",
        entries=[Entry("e1", 200.0, 1.0, "t", "initial")],
        exits=[Exit("x1", 210.0, 1.0, "t", "SL", pnl=-10.0)],
        opened_at="t", closed_at="t",
    )
    out = build_status_dict(
        config=EfloudConfig(), is_running=True,
        cycle_count=5, signal_count=2, position_count=3,
        breaker=BreakerState(),
        positions=[p_open, p_closed_win, p_closed_loss],
    )
    assert out["active_trades"] == 1
    assert out["closed_trades"] == 2
    assert out["total_pnl"] == pytest.approx(-9.0)
    assert out["win_count"] == 1
    assert out["loss_count"] == 1
    assert out["win_rate"] == pytest.approx(50.0, rel=1e-3)


def test_build_status_dict_includes_config_knobs():
    cfg = EfloudConfig(min_confluence=60, min_rr=2.0, risk_per_trade_pct=0.5,
                      symbols=["BTCUSDT", "ETHUSDT"], testnet=True)
    out = build_status_dict(
        config=cfg, is_running=True,
        cycle_count=0, signal_count=0, position_count=0,
        breaker=BreakerState(),
        positions=[],
    )
    assert out["min_confluence"] == 60
    assert out["min_rr"] == 2.0
    assert out["risk_per_trade_pct"] == 0.5
    assert out["symbols"] == ["BTCUSDT", "ETHUSDT"]
    assert out["is_testnet"] is True
```

(`pytest` import added at top of file: `import pytest`.)

- [ ] **Step 2: Run test to verify it fails**

```bash
cd ai-engine
python -m pytest tests/test_efloud_status.py -v
```
Expected: FAIL — `_status` module doesn't exist.

- [ ] **Step 3: Implement the pure mapper**

```python
# ai-engine/src/services/bot/efloud/_status.py
"""Pure mapper: efloud runtime state → BotOrchestrator-compatible status dict.

The dict shape MUST match the keys produced by
`src.services.bot.orchestrator_core.BotOrchestrator.get_status()` so the
existing /bot/status route, soak monitors, and frontend can consume both
strategies without conditional branches.

This is intentionally a pure function — no I/O, no globals — so it is
trivially testable and reused by `EfloudOrchestrator.get_status()`.
"""
from __future__ import annotations

from typing import Any

from .config import EfloudConfig
from .lifecycle import LivePosition
from .safety import BreakerState


def _drawdown_pct(breaker: BreakerState) -> float:
    """current_drawdown_pct as a positive percentage (matches EW+SMC)."""
    if breaker.peak_balance <= 0 or breaker.current_balance <= 0:
        return 0.0
    delta = breaker.peak_balance - breaker.current_balance
    if delta <= 0:
        return 0.0
    return round(delta / breaker.peak_balance * 100.0, 4)


def build_status_dict(
    *,
    config: EfloudConfig,
    is_running: bool,
    cycle_count: int,
    signal_count: int,
    position_count: int,
    breaker: BreakerState,
    positions: list[LivePosition],
) -> dict[str, Any]:
    """Map efloud runtime state to a BotOrchestrator-compatible dict.

    Every key the soak monitor + frontend depend on MUST be populated as
    a non-null value. None where the underlying field is unset (e.g.
    `kill_switch_activated_at` when breaker.tripped=False).
    """
    open_positions = [p for p in positions if p.is_open]
    closed_positions = [p for p in positions if not p.is_open]
    realized = sum(p.realized_pnl for p in positions)
    win_count = sum(1 for p in closed_positions if p.realized_pnl > 0)
    loss_count = sum(1 for p in closed_positions if p.realized_pnl <= 0)
    total = win_count + loss_count

    return {
        # Identity
        "strategy": "efloud",
        "mode": "live",  # efloud is futures-live by design (testnet flag below)
        "is_running": is_running,

        # Lifecycle counters
        "cycle_count": cycle_count,
        "signals_generated": signal_count,
        "active_trades": len(open_positions),
        "closed_trades": len(closed_positions),

        # PnL + scoring
        "total_pnl": round(realized, 4),
        "win_count": win_count,
        "loss_count": loss_count,
        "win_rate": round(win_count / max(1, total) * 100.0, 1),

        # Kill switch / breaker
        "kill_switch_triggered": bool(breaker.tripped),
        "kill_switch_reason": breaker.reason if breaker.tripped else None,
        "kill_switch_activated_at": None,  # BreakerState has no timestamp; null parity
        "current_drawdown_pct": _drawdown_pct(breaker),
        "consecutive_losses": int(breaker.consecutive_losses),
        "daily_loss_pct": round(breaker.daily_loss_pct, 4),
        "weekly_drawdown_pct": round(breaker.weekly_drawdown_pct, 4),

        # Config snapshot (panel + soak monitor read these)
        "is_testnet": bool(config.testnet),
        "symbols": list(config.symbols),
        "min_confluence": config.min_confluence,
        "min_rr": config.min_rr,
        "risk_per_trade_pct": config.risk_per_trade_pct,
        "daily_loss_limit_pct": config.daily_loss_limit_pct,
        "weekly_drawdown_limit_pct": config.weekly_drawdown_limit_pct,
        "max_position_notional_pct": config.max_position_notional_pct,
    }
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd ai-engine
python -m pytest tests/test_efloud_status.py -v
```
Expected: ALL 4 PASS.

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/bot/efloud/_status.py \
        ai-engine/tests/test_efloud_status.py
git commit -m "feat(efloud): pure status mapper (BotOrchestrator-compatible dict, TUZAK 8 fix prep)"
```

---

### Task 3.4: `EfloudOrchestrator.get_status()` returns the mapped dict

**Why:** Wire the pure mapper from Task 3.3 into the orchestrator surface so callers see the enriched payload. This is the actual TUZAK 8 fix.

**Files:**
- Modify: `ai-engine/src/services/bot/efloud/orchestrator.py:207-216` (get_status)
- Test: `ai-engine/tests/test_efloud_orchestrator_status.py` (new)

- [ ] **Step 1: Write the failing test — get_status enriched**

```python
# ai-engine/tests/test_efloud_orchestrator_status.py
import pytest
from src.services.bot.efloud.orchestrator import EfloudOrchestrator
from src.services.bot.efloud.config import EfloudConfig
from src.services.bot.efloud.safety import BreakerState


def test_get_status_returns_compatible_dict_when_idle():
    orch = EfloudOrchestrator(config=EfloudConfig())
    out = orch.get_status()
    # Must contain every field the soak monitor regex looks for
    for key in (
        "is_running", "strategy", "kill_switch_triggered",
        "signals_generated", "active_trades", "closed_trades",
        "total_pnl", "current_drawdown_pct",
    ):
        assert key in out
    assert out["strategy"] == "efloud"
    assert out["is_running"] is False
    assert out["kill_switch_triggered"] is False
    assert out["signals_generated"] == 0
    assert out["active_trades"] == 0
    assert out["closed_trades"] == 0


def test_get_status_after_breaker_tripped():
    orch = EfloudOrchestrator(config=EfloudConfig())
    orch._last_breaker = BreakerState(tripped=True, reason="daily_loss")
    orch._signal_count = 5
    orch._cycle_count = 12
    out = orch.get_status()
    assert out["kill_switch_triggered"] is True
    assert out["kill_switch_reason"] == "daily_loss"
    assert out["signals_generated"] == 5
    assert out["cycle_count"] == 12


def test_get_status_no_null_for_required_keys():
    """Soak monitor regex asserts these are integers/booleans, not nulls."""
    orch = EfloudOrchestrator(config=EfloudConfig())
    out = orch.get_status()
    REQUIRED_NON_NULL = (
        "is_running", "kill_switch_triggered",
        "signals_generated", "active_trades", "closed_trades",
        "total_pnl", "current_drawdown_pct",
    )
    for k in REQUIRED_NON_NULL:
        assert out[k] is not None, f"{k} is null — TUZAK 8 regression"
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd ai-engine
python -m pytest tests/test_efloud_orchestrator_status.py -v
```
Expected: FAIL — current `get_status()` returns 8-key minimal dict, missing `kill_switch_triggered` etc.

- [ ] **Step 3: Wire `get_status` to use `build_status_dict`**

Edit `orchestrator.py`:

Add to top imports:
```python
from ._status import build_status_dict
```

Replace the existing `get_status` method:
```python
def get_status(self) -> dict[str, Any]:
    """Return a BotOrchestrator-compatible status dict.

    Uses the pure `build_status_dict` mapper so the schema stays in sync
    with what soak monitors + the frontend expect from EW+SMC. TUZAK 8
    fix: every field that consumers regex over is populated as a real
    value (int / bool / float) — never null.
    """
    from .safety import BreakerState
    out = build_status_dict(
        config=self.config,
        is_running=self.is_running,
        cycle_count=self._cycle_count,
        signal_count=self._signal_count,
        position_count=self._position_count,
        breaker=self._last_breaker or BreakerState(),
        positions=list(self.executor.lifecycle.positions),
    )
    return out
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd ai-engine
python -m pytest tests/test_efloud_orchestrator_status.py tests/test_efloud_orchestrator.py tests/test_efloud_orchestrator_wiring.py tests/test_efloud_orchestrator_execution.py -v
```
Expected: ALL PASS (3 new + 4 existing orchestrator suites).

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/bot/efloud/orchestrator.py \
        ai-engine/tests/test_efloud_orchestrator_status.py
git commit -m "fix(efloud): get_status returns BotOrchestrator-compatible dict (TUZAK 8)"
```

---

### Task 3.5: Smoke test — `/bot/status` returns enriched payload when strategy=efloud

**Why:** End-to-end verification that the route handler actually serves the enriched dict. Catches regressions where someone changes `bot_status()` re-export path or `get_bot()` returns the wrong instance.

**Files:**
- Test: `ai-engine/tests/test_setups_bot_status_efloud.py` (new)

- [ ] **Step 1: Write the failing test — route returns enriched dict**

```python
# ai-engine/tests/test_setups_bot_status_efloud.py
import pytest
from fastapi.testclient import TestClient


@pytest.mark.asyncio
async def test_bot_status_returns_efloud_compatible_keys(monkeypatch):
    """When efloud is the active strategy, /bot/status must return all
    fields the soak monitor regex + frontend expect — never null."""
    from src.services.bot.efloud import EfloudConfig
    from src.services.bot.efloud.orchestrator import EfloudOrchestrator
    from src.services.bot import utils as bot_utils

    fake_orch = EfloudOrchestrator(config=EfloudConfig(symbols=["BTCUSDT"]))
    monkeypatch.setattr(bot_utils, "_bot_instance", fake_orch)

    from src.main import app
    client = TestClient(app)
    resp = client.get("/setups/bot/status")
    assert resp.status_code == 200
    body = resp.json()

    REQUIRED = (
        "is_running", "strategy", "kill_switch_triggered",
        "signals_generated", "active_trades", "closed_trades",
        "total_pnl", "current_drawdown_pct",
    )
    for k in REQUIRED:
        assert k in body, f"missing key: {k}"
        assert body[k] is not None, f"{k} is null — TUZAK 8 regression"
    assert body["strategy"] == "efloud"
```

- [ ] **Step 2: Run test to verify it fails (or passes early if Task 3.4 was sufficient)**

```bash
cd ai-engine
python -m pytest tests/test_setups_bot_status_efloud.py -v
```
Expected: PASS after Task 3.4 — this is a smoke test guarding the integration path. If it FAILS, the bridge between `_bot_instance` singleton + `bot_status()` re-export is broken; investigate before patching.

- [ ] **Step 3: Implementation (only if test failed)**

If the test fails because `bot_status()` doesn't reach `_bot_instance.get_status()` for an efloud instance, the fix is in `bot/utils.py:bot_status` — but Chunk 3 already exercised this path via paper-mode integration. No code change expected.

- [ ] **Step 4: Run test to verify**

```bash
cd ai-engine
python -m pytest tests/test_setups_bot_status_efloud.py -v
```
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ai-engine/tests/test_setups_bot_status_efloud.py
git commit -m "test(efloud): smoke /bot/status returns BotOrchestrator-compatible payload"
```

---

### Task 3.6: `_start_efloud` injects live deps from settings

**Why:** Currently `_start_efloud` constructs `EfloudOrchestrator(config=...)` with no client/gateway/seal_service — every production start lands in PAPER mode regardless of API keys. Live trading on testnet (and later mainnet) requires the same dep construction the EW+SMC path uses. This task is the deferred Task 2.4 from Chunk 3 outline.

**Files:**
- Modify: `ai-engine/src/services/bot/utils.py:205-222` (_start_efloud)
- Test: `ai-engine/tests/test_bot_utils_start_efloud.py` (new)

**Live deps source (mirror EW+SMC pattern at `bot/orchestrator_core.py:122-135`):**
- `src.config.settings.binance_trade_api_key` + `binance_trade_api_secret` + `binance_testnet` → `BinanceTradingClient(api_key=, api_secret=, testnet=, market_type="futures")`
- `src.services.order_gateway.OrderGateway(trading_client)` — positional; the parameter is named `trading_client`, NOT `client`
- `src.services.order_seal.OrderSealService(db, message_bus)` — db comes from `src.services.db.db_pool`, message_bus from `src.core.message_bus.message_bus` (both module-level singletons, same as EW+SMC line 135)

If `binance_trade_api_key` is empty, fall back to paper mode (don't crash, don't fake keys).

- [ ] **Step 1: Write the failing test — live deps injected when keys present**

```python
# ai-engine/tests/test_bot_utils_start_efloud.py
import pytest
from unittest.mock import patch, AsyncMock, MagicMock


@pytest.mark.asyncio
async def test_start_efloud_paper_when_no_api_keys(monkeypatch):
    """No API keys → paper mode (current default). Sanity check."""
    from src.services.bot.utils import _start_efloud
    monkeypatch.setattr("src.config.settings.binance_trade_api_key", "")
    monkeypatch.setattr("src.config.settings.binance_trade_api_secret", "")

    bot = await _start_efloud(symbols=["BTCUSDT"])
    try:
        assert bot.executor._is_paper is True
        assert bot.executor.client is None
        assert bot.executor.gateway is None
        assert bot.executor.seal_service is None
    finally:
        await bot.stop()


@pytest.mark.asyncio
async def test_start_efloud_live_when_api_keys_present(monkeypatch):
    """API keys present → live deps wired into the executor."""
    monkeypatch.setattr("src.config.settings.binance_trade_api_key", "fake-key")
    monkeypatch.setattr("src.config.settings.binance_trade_api_secret", "fake-secret")
    monkeypatch.setattr("src.config.settings.binance_testnet", True)

    fake_client = MagicMock()
    fake_gateway = MagicMock()
    fake_seal = MagicMock()

    with patch("src.services.binance_trading.BinanceTradingClient",
               return_value=fake_client) as mock_client_cls, \
         patch("src.services.order_gateway.OrderGateway",
               return_value=fake_gateway) as mock_gw_cls, \
         patch("src.services.order_seal.OrderSealService",
               return_value=fake_seal) as mock_seal_cls:
        from src.services.bot.utils import _start_efloud
        bot = await _start_efloud(symbols=["BTCUSDT"])
        try:
            mock_client_cls.assert_called_once()
            mock_gw_cls.assert_called_once()
            mock_seal_cls.assert_called_once()
            assert bot.executor.client is fake_client
            assert bot.executor.gateway is fake_gateway
            assert bot.executor.seal_service is fake_seal
            assert bot.executor._is_paper is False
        finally:
            await bot.stop()


@pytest.mark.asyncio
async def test_start_efloud_falls_back_to_paper_on_dep_construction_failure(
    monkeypatch, caplog
):
    """If a dep constructor raises, fall back to paper rather than crash."""
    monkeypatch.setattr("src.config.settings.binance_trade_api_key", "fake-key")
    monkeypatch.setattr("src.config.settings.binance_trade_api_secret", "fake-secret")

    with patch("src.services.binance_trading.BinanceTradingClient",
               side_effect=RuntimeError("network down")):
        from src.services.bot.utils import _start_efloud
        bot = await _start_efloud(symbols=["BTCUSDT"])
        try:
            assert bot.executor._is_paper is True
            assert "efloud live deps unavailable" in caplog.text
        finally:
            await bot.stop()
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd ai-engine
python -m pytest tests/test_bot_utils_start_efloud.py -v
```
Expected: FAIL on `test_start_efloud_live_when_api_keys_present` — current `_start_efloud` always passes `client=None`.

- [ ] **Step 3: Wire live deps in `_start_efloud`**

Replace `_start_efloud` body in `bot/utils.py`:

```python
async def _start_efloud(**kwargs):
    """Construct and start the efloud SMC orchestrator with live deps when
    API keys are configured.

    Risk kwargs (min_confluence, min_rr, risk_per_trade_pct, etc.) flow
    into EfloudConfig — anything unknown is ignored so callers reusing
    EW+SMC-shaped kwargs (e.g. /api/bot?action=start) don't break.

    Live deps (client / gateway / seal_service) are constructed only when
    `binance_trade_api_key` is set. Any construction failure falls back
    to paper mode + warning log; we don't refuse to start the bot when
    the network is briefly unreachable.
    """
    from src.services.bot.efloud import EfloudConfig
    from src.services.bot.efloud.orchestrator import EfloudOrchestrator

    cfg_fields = set(EfloudConfig.model_fields.keys())
    cfg_kwargs = {
        k: v for k, v in kwargs.items() if k in cfg_fields and v is not None
    }
    config = EfloudConfig(**cfg_kwargs)

    client = gateway = seal_service = None
    try:
        from src.config import settings
        if settings.binance_trade_api_key and settings.binance_trade_api_secret:
            from src.services.binance_trading import BinanceTradingClient
            from src.services.order_gateway import OrderGateway
            from src.services.order_seal import OrderSealService
            client = BinanceTradingClient(
                api_key=settings.binance_trade_api_key,
                api_secret=settings.binance_trade_api_secret,
                testnet=settings.binance_testnet,
                market_type="futures",
            )
            from src.services.db import db_pool
            from src.core.message_bus import message_bus
            gateway = OrderGateway(client)  # positional; param is `trading_client`
            seal_service = OrderSealService(db_pool, message_bus)
            logger.info("efloud live deps wired (testnet=%s)", settings.binance_testnet)
        else:
            logger.info("efloud: no API keys configured — running in PAPER mode")
    except Exception as exc:
        logger.warning(
            "efloud live deps unavailable (%s) — falling back to PAPER mode",
            exc,
        )
        client = gateway = seal_service = None

    bot = EfloudOrchestrator(
        config=config, client=client, gateway=gateway, seal_service=seal_service,
    )
    await bot.start()
    return bot
```

(`logger` is already imported at the top of `bot/utils.py`.)

- [ ] **Step 4: Run test to verify it passes**

```bash
cd ai-engine
python -m pytest tests/test_bot_utils_start_efloud.py tests/test_bot_utils.py -v
python -m pytest tests/test_efloud_*.py -v
```
Expected: ALL PASS (3 new + bot_utils regression + full efloud suite).

- [ ] **Step 5: Commit**

```bash
git add ai-engine/src/services/bot/utils.py \
        ai-engine/tests/test_bot_utils_start_efloud.py
git commit -m "feat(efloud): _start_efloud wires live deps from settings (paper fallback on err)"
```

---

## Chunk 4 verification (after all six tasks)

```bash
cd ai-engine

# 1. New + impacted unit suites
python -m pytest tests/test_efloud_orchestrator_persist.py \
                 tests/test_efloud_status.py \
                 tests/test_efloud_orchestrator_status.py \
                 tests/test_setups_bot_status_efloud.py \
                 tests/test_bot_utils_start_efloud.py -v

# 2. Full efloud regression — must all stay green
python -m pytest tests/test_efloud_*.py -v
# Expect: 144+ existing + ~10 new = ~155+ tests, ALL PASS

# 3. Local smoke (manual; requires Postgres reachable)
PLATFORM_USER_ID=00000000-0000-0000-0000-000000000001 \
  uvicorn src.main:app --port 8000 &
curl -X POST -H "X-Internal-Secret: $AI_ENGINE_SECRET" \
     -H "Content-Type: application/json" \
     http://localhost:8000/setups/bot/start -d '{"strategy":"efloud"}'
curl http://localhost:8000/setups/bot/status | jq '
  .is_running, .signals_generated, .kill_switch_triggered,
  .active_trades, .closed_trades, .total_pnl, .current_drawdown_pct'
# Expect: integers + booleans, NEVER null
```

If any field returns `null`, that's a TUZAK 8 regression — open an issue and stop.

---

## Chunk 4 → production handoff

After all 6 tasks land + verification clean:

1. Open PR `feat(efloud): chunk 4 — state persistence + status enrichment + live deps`.
2. **Hard gate:** Confirm `AI_ENGINE_SECRET` is set on Railway (PR #65 fail-closed). Also confirm `PLATFORM_USER_ID` env is set on the ai-engine service — without it persistence silently no-ops and CLAUDE.md inv #1 isn't honored.
3. After merge + Railway redeploy, smoke against production:
   ```bash
   curl https://u2algo.com/api/bot?action=status | jq '.kill_switch_triggered'
   # Expect: false (or true if breaker actually tripped) — never null
   ```
4. Hand off to Chunk 5 (60-min testnet soak).

---

## Chunk 5 — Real testnet soak + mainnet readiness handoff (Faz 9-10)

> **Goal:** Validate Chunks 1-4 in production with a 60-minute autonomous testnet soak. Result is the gate for whether a mainnet cutover plan can even be written.

> **Pre-condition:** PRs #66 → #67 → #68 → #69 merged to main; #65 (AI_ENGINE_SECRET fail-closed) merged after env set; Railway redeploy succeeded; `PLATFORM_USER_ID` set on the ai-engine service.

> **Branch:** `chore/efloud-soak-2026-05-XX` (dated, log-only branch — no code changes expected unless an issue is found).

### Task 4.1: Pre-flight verification

**Why:** Soak is meaningless if production isn't actually running the new code. Cheap to verify, expensive to skip.

**Files:**
- Create: `docs/efloud/soak-runs/2026-05-XX-preflight.md` (date YYYY-MM-DD when run)

- [ ] **Step 1: Verify chunk PRs all merged**

```bash
gh pr list --state merged --base main --search "efloud" --limit 10 \
  --json number,title,mergedAt | jq '.[] | select(.number | IN(64,66,67,68,69))'
```
Expect: 5 entries with `mergedAt` non-null. Missing any → STOP, merge them first.

- [ ] **Step 2: Verify AI_ENGINE_SECRET fail-closed is live**

```bash
curl -X POST -H "Content-Type: application/json" \
  https://ai-engine-production-3071.up.railway.app/setups/bot/start \
  -d '{"strategy":"efloud"}' -w "\nHTTP %{http_code}\n"
```
Expect: HTTP 401 (no header). HTTP 200 → secret middleware not deployed → STOP.

- [ ] **Step 3: Verify TUZAK 8 fix is live (status payload non-null)**

```bash
curl -s https://u2algo.com/api/bot?action=status | jq \
  '.kill_switch_triggered, .signals_generated, .active_trades,
   .closed_trades, .total_pnl, .current_drawdown_pct'
```
Expect: integers + booleans. If ANY field is `null` → TUZAK 8 regression → STOP and open an issue.

- [ ] **Step 4: Verify strategy + testnet flags**

```bash
curl -s https://u2algo.com/api/bot?action=strategy | jq
```
Expect: `"strategy":"efloud"`, `"testnet":true`. If strategy is `ew_smc` → flip via admin panel; if testnet is false → STOP, refuse to soak with mainnet config.

- [ ] **Step 5: Save preflight log**

```bash
mkdir -p docs/efloud/soak-runs
DATE=$(date -u +%F)
cat > docs/efloud/soak-runs/${DATE}-preflight.md <<'MARKDOWN'
# efloud testnet soak preflight — YYYY-MM-DD

| Check | Result |
|-------|--------|
| PRs #64,66,67,68,69 merged | ✅ / ❌ |
| AI_ENGINE_SECRET 401 | ✅ / ❌ |
| Status payload non-null | ✅ / ❌ |
| strategy=efloud, testnet=true | ✅ / ❌ |

Operator: <name>
Started at: <ISO8601>
MARKDOWN
git add docs/efloud/soak-runs/${DATE}-preflight.md
git commit -m "docs(efloud): preflight log ${DATE}"
```

---

### Task 4.2: 60-minute soak run

**Why:** Real-world validation. The orchestrator runs in production for an hour; soak monitor watches for kill switch, HTTP failures, and signal flow. If the bot scans 60 cycles cleanly and emits at least one signal, the strategy is wired correctly end-to-end.

**Files:**
- Create: `docs/efloud/soak-runs/YYYY-MM-DD-soak.log` (script output capture)

- [ ] **Step 1: Run the autonomous soak monitor**

```bash
cd ai-engine
DATE=$(date -u +%F)
set -o pipefail
./scripts/soak_monitor_efloud.sh 2>&1 | tee ../docs/efloud/soak-runs/${DATE}-soak.log
SOAK_EXIT=${PIPESTATUS[0]:-$?}
echo "soak_exit=${SOAK_EXIT}" | tee -a ../docs/efloud/soak-runs/${DATE}-soak.log
```
Run from any machine that can reach `u2algo.com` — Mac mini, WSL, or Git Bash. **Native PowerShell will not parse these recipes; use bash.** Default duration is 60 min, poll interval 60 s. The script aborts (exit 2) if `is_running` flips, kill switch trips, or 3 consecutive HTTP failures occur. `pipefail` ensures `tee` does not mask the abort exit code; the `soak_exit=` line is appended to the log so post-run analysis can read it without remembering shell history.

- [ ] **Step 2: While soak runs — verify Railway logs are healthy**

In a second terminal, periodically check (requires `railway login` + project link; verify with `railway whoami` first):
```bash
railway logs --service ai-engine --lines 50 | grep -E "efloud|ERROR|kill_switch"
```
Expect: regular `efloud signal:` or `efloud cycle N:` lines, no `kill_switch_triggered` activations, no Python tracebacks.

- [ ] **Step 3: Soak completes — capture final state**

```bash
DATE=$(date -u +%F)
curl -s https://u2algo.com/api/bot?action=status | jq > docs/efloud/soak-runs/${DATE}-final-status.json
```

- [ ] **Step 4: Check Binance testnet for any positions opened during soak**

If `_start_efloud` had API keys (live deps wired), positions might have been placed:
```bash
# From the operator's testnet UI: https://testnet.binancefuture.com/
# Confirm any open / closed positions match what soak log shows.
```
Mismatch (log says position opened, UI shows nothing — or vice-versa) → reconciliation is broken → file issue + STOP.

- [ ] **Step 5: Commit soak artifacts**

```bash
git add docs/efloud/soak-runs/${DATE}-soak.log docs/efloud/soak-runs/${DATE}-final-status.json
git commit -m "docs(efloud): testnet soak run ${DATE} (60-min)"
git push
```

---

### Task 4.3: Soak result analysis + decision branch

**Why:** Soak passes != ready for mainnet. Analyze what actually happened: did signals fire? Did paper-mode positions get logged? Did any unexpected error appear in Railway? Decision feeds into Task 4.4.

**Files:**
- Create: `docs/efloud/soak-runs/YYYY-MM-DD-analysis.md`

- [ ] **Step 1: Derive metrics from the soak log**

```bash
DATE=$(date -u +%F)
LOG=docs/efloud/soak-runs/${DATE}-soak.log

POLLS=$(grep -c '^\[poll' "$LOG" || echo 0)
LAST_SIGNALS=$(grep -oE '"signals_generated":[0-9]+' "$LOG" | tail -1 | cut -d: -f2)
LAST_ACTIVE=$(grep -oE '"active_trades":[0-9]+' "$LOG" | tail -1 | cut -d: -f2)
LAST_CLOSED=$(grep -oE '"closed_trades":[0-9]+' "$LOG" | tail -1 | cut -d: -f2)
KILL_TRIPPED=$(grep -c 'KILL SWITCH TRIPPED' "$LOG" || echo 0)
# Match only HTTP <non-200> lines actually emitted by soak_monitor_efloud.sh.
# That script prints `HTTP <code>` followed by ` (consecutive fails: …)` for non-200.
HTTP_FAILS=$(grep -cE 'HTTP [0-9]{3} \(consecutive fails:' "$LOG" || echo 0)
ABORT=$(grep -c '^\[ABORT' "$LOG" || echo 0)
SOAK_EXIT=$(grep -oE 'soak_exit=[0-9]+' "$LOG" | tail -1 | cut -d= -f2)

echo "polls=$POLLS signals=$LAST_SIGNALS active=$LAST_ACTIVE closed=$LAST_CLOSED \
kill=$KILL_TRIPPED http_fail=$HTTP_FAILS abort=$ABORT soak_exit=${SOAK_EXIT:-?}"
```

- [ ] **Step 2: Write the analysis doc**

```markdown
# efloud testnet soak — analysis YYYY-MM-DD

## Metrics
| Metric | Value | Expectation |
|--------|-------|-------------|
| Polls completed | N | ≥ 55 (out of 60) |
| signals_generated | N | ≥ 1 |
| active_trades (final) | N | depends on signal direction + market |
| closed_trades (final) | N | ≥ 0 |
| kill_switch trips | N | 0 |
| HTTP non-200 polls | N | < 3 consecutive |
| Soak script exit | clean / abort | clean |

## Railway log scan
- Tracebacks: <count>
- "ERROR" lines: <count>
- "WARNING" lines: <count, breakdown of distinct messages>

## Anomalies observed
- <free-form: anything unexpected — partial fills, rate limit hits, breaker reasons, missing TP/SL placements>

## Verdict
- [ ] CLEAN — proceed to Task 4.4 (write mainnet plan)
- [ ] ISSUES FOUND — proceed to Task 4.4 alternate (file issues + pause)
```

- [ ] **Step 3: Commit the analysis**

```bash
git add docs/efloud/soak-runs/${DATE}-analysis.md
git commit -m "docs(efloud): soak analysis ${DATE} (verdict: <clean|issues>)"
git push
```

---

### Task 4.4: Decision branch — mainnet plan OR issue triage

**Why:** Soak's only purpose is to gate the next decision. CLEAN means we're allowed to *write* (not execute) the mainnet plan. ISSUES means we explicitly stop the cutover thread and triage.

**Files:**
- If clean: create `docs/superpowers/plans/YYYY-MM-DD-efloud-mainnet-cutover.md`
- If issues: open one GitHub issue per anomaly + create `docs/efloud/soak-runs/YYYY-MM-DD-pause.md`

#### 4.4-clean: Write the mainnet cutover plan (USER APPROVAL GATE)

- [ ] **Step 1: Stop. Surface the verdict to the user.**

Do NOT auto-write the mainnet plan. The user decides whether mainnet is on the table this week. Reply summary template:
```
Soak clean (60/60 polls, kill switch silent, signals=N, active=A, closed=C).
Mainnet cutover plan can be written — but execution requires:
  - your explicit approval per CLAUDE.md inv #1
  - manual first-position approval gate (no auto-fire)
  - EFLOUD_ALLOW_MAINNET=1 env var (kill switch for the kill switch)
  - reduced position sizing for first 24h

Write the plan now? (y/N)
```

- [ ] **Step 2 (only after user says yes): scaffold the mainnet plan**

The mainnet plan is OUT OF SCOPE for this Chunk. It is a separate document with its own brainstorm + review loop. Use the writing-plans skill in a fresh worktree:
```bash
git worktree add ../u2Algo-mainnet feat/efloud-mainnet-plan
cd ../u2Algo-mainnet
# Then invoke superpowers:brainstorming → writing-plans skill chain
```
Stop the current session here — handoff is intentional.

#### 4.4-issues: File issues + pause

- [ ] **Step 1: One GitHub issue per anomaly**

For each anomaly listed in 4.3 Step 2:
```bash
gh issue create \
  --title "efloud soak ${DATE}: <one-line description>" \
  --label "bug,efloud,soak-${DATE}" \
  --body "$(cat <<'EOF'
## Observed
<what was wrong>

## Expected
<what should have happened>

## Soak log evidence
<paste relevant lines from docs/efloud/soak-runs/${DATE}-soak.log>

## Hypothesis (optional)
<root cause guess>

## Reproducibility
- [ ] Can reproduce on testnet
- [ ] Can reproduce locally
- [ ] One-shot (cannot reproduce)
EOF
)"
```

- [ ] **Step 2: Write the pause doc**

```markdown
# efloud cutover paused — YYYY-MM-DD

Soak revealed N anomalies. Issues: #X, #Y, #Z.

Mainnet path is BLOCKED until all listed issues close. Resume by:
1. Fix each issue in a dedicated branch + PR
2. Re-run a 60-min soak (Tasks 4.1-4.3)
3. If second soak clean → return to Task 4.4-clean
```

- [ ] **Step 3: Commit + open follow-up tracker**

```bash
git add docs/efloud/soak-runs/${DATE}-pause.md
git commit -m "docs(efloud): soak paused ${DATE} — N issues filed"
git push
gh issue create --title "Track: efloud mainnet cutover blocked on soak issues from ${DATE}" \
  --label "tracking,efloud" --body "Blocking issues: #X #Y #Z"
```

---

## Chunk 5 verification

There is no unit-test verification for Chunk 5 — the entire chunk is a production exercise plus documentation. Success criteria:

| Criterion | Method |
|-----------|--------|
| Preflight all green | docs/efloud/soak-runs/${DATE}-preflight.md committed with all ✅ |
| Soak ran 60 min cleanly | `soak_exit=0` line in soak.log AND no `[ABORT` line |
| Status payload non-null end-to-end | confirmed in preflight Step 3 + final-status.json |
| Decision documented | analysis.md verdict line + plan/issue follow-up |

Failure modes (any → Chunk 5 incomplete, do NOT proceed to mainnet plan):

- Soak aborted mid-run (`soak_exit != 0` or `[ABORT` line present)
- Any required field returned null in production
- Railway logs show unhandled exception in `EfloudOrchestrator` or `EfloudExecutor`
- Position count in Binance testnet UI disagrees with `closed_trades` counter
- Operator's host lacks bash + jq + curl + gh (Windows native PowerShell **will not run** these recipes — use Mac mini, WSL, or Git Bash)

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
