#!/usr/bin/env bash
# verify_efloud_testnet.sh — 6-step testnet verification for the efloud strategy.
#
# Usage:
#   AI_ENGINE_URL=https://<railway-url> JWT=<admin-bearer> \
#     ./verify_efloud_testnet.sh
#
# Outputs each step's HTTP status + JSON snippet, then prints PASS/FAIL.
# Designed to run against a live testnet deployment after migration 065
# has been applied. Pair with ../docs/efloud-cutover-verification.md.
set -euo pipefail

: "${AI_ENGINE_URL:?AI_ENGINE_URL must be set (e.g. https://ai-engine.up.railway.app)}"
: "${JWT:?JWT must be set (admin Bearer token)}"

WAIT_CYCLE_SECONDS="${WAIT_CYCLE_SECONDS:-300}"  # 5 min default

curl_json() {
    # $1 = method, $2 = path, $3 = optional body
    local method="$1"
    local path="$2"
    local body="${3:-}"
    if [[ -n "$body" ]]; then
        curl -sS -X "$method" \
            -H "Authorization: Bearer $JWT" \
            -H "Content-Type: application/json" \
            -d "$body" \
            -w "\n[HTTP %{http_code}]\n" \
            "$AI_ENGINE_URL$path"
    else
        curl -sS -X "$method" \
            -H "Authorization: Bearer $JWT" \
            -w "\n[HTTP %{http_code}]\n" \
            "$AI_ENGINE_URL$path"
    fi
}

assert_http_2xx() {
    local label="$1"
    local resp="$2"
    if echo "$resp" | grep -qE '^\[HTTP 2[0-9]{2}\]'; then
        echo "[PASS] $label"
    else
        echo "[FAIL] $label"
        exit 1
    fi
}

echo "===================================================================="
echo "efloud testnet verification — 6 steps"
echo "Engine: $AI_ENGINE_URL"
echo "Started: $(date -u +%FT%TZ)"
echo "===================================================================="

# 1. Health
echo
echo "[1/6] /health"
RESP=$(curl_json GET /health)
echo "$RESP"
assert_http_2xx "health" "$RESP"

# 2. Strategy config (DB-backed)
echo
echo "[2/6] /setups/bot/strategy (expect strategy=efloud, testnet=true)"
RESP=$(curl_json GET /setups/bot/strategy)
echo "$RESP"
assert_http_2xx "strategy config" "$RESP"
echo "$RESP" | grep -q '"strategy"\s*:\s*"efloud"' && echo "  ✓ strategy=efloud" || \
    { echo "  ✗ expected strategy=efloud — switch via PATCH first"; exit 1; }
echo "$RESP" | grep -q '"testnet"\s*:\s*true' && echo "  ✓ testnet=true" || \
    { echo "  ✗ expected testnet=true"; exit 1; }

# 3. Start bot
echo
echo "[3/6] POST /setups/bot/start with strategy=efloud"
RESP=$(curl_json POST /setups/bot/start '{"strategy":"efloud"}')
echo "$RESP"
assert_http_2xx "start" "$RESP"

# Bot status — is_running should flip to true
echo "       …polling status…"
sleep 3
RESP=$(curl_json GET /setups/bot/status)
echo "$RESP"
echo "$RESP" | grep -q '"is_running"\s*:\s*true' && echo "  ✓ is_running=true" || \
    { echo "  ✗ bot did not start"; exit 1; }

# 4. Cycle progress — wait WAIT_CYCLE_SECONDS, expect cycle_count > 0
echo
echo "[4/6] Cycle progress (waiting ${WAIT_CYCLE_SECONDS}s)…"
sleep "$WAIT_CYCLE_SECONDS"
RESP=$(curl_json GET /setups/bot/status)
echo "$RESP"
CYCLE_COUNT=$(echo "$RESP" | grep -oE '"cycle_count"\s*:\s*[0-9]+' | head -1 | grep -oE '[0-9]+$' || echo "0")
if [[ "${CYCLE_COUNT:-0}" -gt 0 ]]; then
    echo "  ✓ cycle_count=$CYCLE_COUNT (>0)"
else
    echo "  ✗ cycle_count did not advance (got: ${CYCLE_COUNT:-0})"
    exit 1
fi

# 5. Positions
echo
echo "[5/6] /setups/bot/positions (testnet — usually empty list)"
RESP=$(curl_json GET /setups/bot/positions)
echo "$RESP"
assert_http_2xx "positions" "$RESP"

# 6. Config secret masking — API key fields should be starred / absent
echo
echo "[6/6] /setups/bot/config (verify no plaintext secrets in response)"
RESP=$(curl_json GET /setups/bot/config)
echo "$RESP"
assert_http_2xx "config" "$RESP"
# Heuristic: a real Binance key is 64 chars hex/base64. Reject anything matching that shape.
if echo "$RESP" | grep -qE '"api_key"\s*:\s*"[A-Za-z0-9]{30,}"'; then
    echo "  ✗ config endpoint exposes a plaintext-looking api_key — STOP, check masking logic"
    exit 1
fi
echo "  ✓ no plaintext api_key field in response"

echo
echo "===================================================================="
echo "All 6 steps passed — efloud testnet verification COMPLETE"
echo "Now run a 1-hour soak per docs/efloud-cutover-verification.md"
echo "===================================================================="
