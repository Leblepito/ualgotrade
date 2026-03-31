---
name: Indicators + DrWave review (2026-03-28)
description: Review findings for macd, rsi_divergence, multi_timeframe, education_content_service, drwave_service, indicators API, drwave API, and education endpoint additions
type: project
---

Review of 13 files added/modified in the education + indicators batch (2026-03-28).

**Key findings:**

- Gemini API key appended as URL query param (`?key=...`) — standard for Gemini REST but leaks key into httpx/httpcore access logs, reverse proxy logs, and error message URLs. Recommend Authorization header or X-Goog-Api-Key header instead.
- `_fetch_closes` in indicators.py catches ALL exceptions and re-raises as HTTPException, but the inner `except Exception as e` in multi-timeframe silently swallows individual TF failures. This is intentional for partial success but the error list in the response is the only indication — acceptable design.
- `QuizEvaluateRequest.answers` accepts arbitrary integer values for option indices; no upper-bound validation. A crafted request with `"q1": 9999` evaluates to incorrect (9999 != correct_index) so no security impact, but worth tightening.
- `get_user_progress` is async but `get_modules`, `get_module_lessons`, `evaluate_quiz` are sync methods called from async FastAPI handlers. No blocking I/O involved (in-memory only), so safe — not a bug.
- `_compute_rsi_series` in rsi_divergence.py is a near-duplicate of `compute_rsi` in rsi.py with different output shape (array vs dict). This is intentional for alignment purposes — not a bug but worth noting as a pattern.
- Symbol validation: indicator endpoints pass `symbol.upper()` directly to Binance with no character allowlist. Binance rejects invalid symbols with 400/400, so it's a safe pass-through, but a local allowlist or regex would be cleaner.
- Rate limiting on education endpoints (`/modules`, `/quiz/evaluate`, `/progress`) has NO per-IP limiter — only the global 60/min default. Education endpoints are public-facing and compute-light, so acceptable but quiz endpoint could be abused for enumeration.
- `conftest.py` patches `src.services.db.db_pool` but `education_content_service` uses lazy import inside `_get_db()` which fetches `src.services.db.db_pool` at call time. The mock_db fixture patches the same name so it works — but the indirection is fragile if the import path ever changes.

**No critical trading invariant violations in this batch** — these are education/indicator files with no order placement logic.

**Why:** First review of education module; establishing baseline for future comparison.
**How to apply:** Watch for Gemini key-in-URL pattern in any future AI service additions.
