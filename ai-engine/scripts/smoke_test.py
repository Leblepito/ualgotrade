#!/usr/bin/env python3
"""Post-deploy endpoint smoke test for u2Algo AI Engine.

Usage:
    python scripts/smoke_test.py                          # local (localhost:8000)
    python scripts/smoke_test.py https://ai.u2algo.com    # production
    python scripts/smoke_test.py http://localhost:8000 my-secret   # with auth
"""

import asyncio
import json
import sys
import time

import httpx

DEFAULT_BASE = "http://localhost:8000"
TIMEOUT = 15.0


async def smoke_test(base_url: str, secret: str = "") -> None:
    """Run endpoint smoke tests and report results."""
    headers = {}
    if secret:
        headers["X-Internal-Secret"] = secret

    results: list[dict] = []
    total_start = time.monotonic()

    async with httpx.AsyncClient(
        base_url=base_url, timeout=TIMEOUT, headers=headers
    ) as client:

        # ── Health ─────────────────────────────────────────────
        results.append(await _check(client, "GET", "/health", expect_key="status"))
        results.append(await _check(client, "GET", "/health/ready", expect_key="status"))

        # ── Warmup ─────────────────────────────────────────────
        results.append(await _check(client, "GET", "/warmup", expect_key="status"))

        # ── Cache stats ────────────────────────────────────────
        results.append(await _check(client, "GET", "/cache/stats", expect_key="size"))

        # ── Signals ────────────────────────────────────────────
        results.append(await _check(client, "GET", "/signals/recent?limit=5", expect_key="signals"))

        # ── Signal v2 ─────────────────────────────────────────
        results.append(await _check(client, "GET", "/signals/v2/BTCUSDT", expect_key="symbol"))

        # ── Anomaly detection ──────────────────────────────────
        results.append(await _check(client, "POST", "/signals/anomaly/detect/BTCUSDT", expect_key="anomalies"))

        # ── Performance metrics ────────────────────────────────
        results.append(await _check(client, "GET", "/signals/performance/metrics", expect_key="total_signals"))

        # ── Education modules ──────────────────────────────────
        results.append(await _check(client, "GET", "/education/modules", expect_key="modules"))

        # ── Indicators ─────────────────────────────────────────
        results.append(await _check(client, "GET", "/indicators/macd/BTCUSDT?interval=1h&limit=50", expect_key="symbol"))

        # ── Dr. Wave explain ───────────────────────────────────
        results.append(await _check(client, "GET", "/drwave/explain/rsi", expect_key="concept"))

        # ── Strategy generate (mock) ───────────────────────────
        results.append(await _check(
            client, "POST", "/strategies/generate",
            json={"user_id": "smoke-test", "prompt": "Simple SMA crossover strategy for BTCUSDT on 1h timeframe"},
            expect_key="strategy_id",
        ))

        # ── Learning insights ──────────────────────────────────
        results.append(await _check(client, "GET", "/learning/insights/BTCUSDT", expect_key="symbol"))

        # ── Learning performance ───────────────────────────────
        results.append(await _check(client, "GET", "/learning/performance", expect_key="total_lessons"))

        # ── Bot status ─────────────────────────────────────────
        results.append(await _check(client, "GET", "/bot-deploy/bot/status", expect_key="status"))

    total_ms = round((time.monotonic() - total_start) * 1000)

    # ── Report ─────────────────────────────────────────────────
    passed = sum(1 for r in results if r["ok"])
    failed = sum(1 for r in results if not r["ok"])

    print(f"\n{'='*60}")
    print(f"  SMOKE TEST RESULTS — {base_url}")
    print(f"{'='*60}")

    for r in results:
        icon = "PASS" if r["ok"] else "FAIL"
        print(f"  [{icon}] {r['method']:4s} {r['path']:45s} {r['ms']:>6.0f}ms  {r['status']}")
        if not r["ok"] and r.get("error"):
            print(f"         Error: {r['error'][:100]}")

    print(f"\n  Total: {passed} passed, {failed} failed ({total_ms}ms)")
    print(f"{'='*60}\n")

    if failed > 0:
        sys.exit(1)


async def _check(
    client: httpx.AsyncClient,
    method: str,
    path: str,
    expect_key: str = "",
    json: dict | None = None,
) -> dict:
    """Run a single endpoint check."""
    t_start = time.monotonic()
    try:
        if method == "GET":
            resp = await client.get(path)
        else:
            resp = await client.post(path, json=json or {})

        ms = (time.monotonic() - t_start) * 1000
        ok = 200 <= resp.status_code < 300

        if ok and expect_key:
            try:
                data = resp.json()
                if expect_key not in data:
                    ok = False
            except Exception:
                pass

        return {
            "method": method,
            "path": path,
            "status": resp.status_code,
            "ms": ms,
            "ok": ok,
            "error": resp.text[:200] if not ok else None,
        }
    except Exception as e:
        ms = (time.monotonic() - t_start) * 1000
        return {
            "method": method,
            "path": path,
            "status": "ERR",
            "ms": ms,
            "ok": False,
            "error": str(e)[:200],
        }


if __name__ == "__main__":
    base = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_BASE
    secret = sys.argv[2] if len(sys.argv) > 2 else ""
    asyncio.run(smoke_test(base, secret))
