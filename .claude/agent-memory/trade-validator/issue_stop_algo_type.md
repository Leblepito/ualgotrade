---
name: issue_stop_algo_type
description: Binance Futures Algo Order type "STOP" vs "STOP_LIMIT" — confirmed correct for /fapi/v1/algoOrder CONDITIONAL endpoint
type: project
---

The futures SL in binance_trading.py uses `"type": "STOP"` with `algoType: "CONDITIONAL"` posted to `/fapi/v1/algoOrder`.

**Finding:** For the Binance Futures Algo Order (CONDITIONAL) endpoint, the correct order type string is `"STOP"` — NOT `"STOP_LIMIT"`. The `"STOP_LIMIT"` type is used only on the regular `/fapi/v1/order` endpoint (non-algo). The CONDITIONAL algo endpoint accepts: `STOP`, `TAKE_PROFIT`, `STOP_MARKET`, `TAKE_PROFIT_MARKET`. Adding a `price` field alongside `triggerPrice` makes it behave as a stop-limit.

**Why:** Binance changed their Futures conditional order API in Dec 2025 to require the Algo endpoint. The type naming differs from the regular endpoint.

**How to apply:** When validating any futures SL/TP order — if it uses `/fapi/v1/algoOrder` with `algoType=CONDITIONAL`, accept `"STOP"` and `"TAKE_PROFIT"` as the correct type values. Reject `"STOP_LIMIT"` — that string is only valid on the regular order endpoint.
