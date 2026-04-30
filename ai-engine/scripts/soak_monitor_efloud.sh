#!/usr/bin/env bash
# soak_monitor_efloud.sh — 1-hour autonomous testnet soak watcher.
#
# Polls https://u2algo.com/api/bot?action=status every 60s for 60 min.
# No auth required (status GET is public).
#
# ABORTS (exit 2) if any of:
#   - is_running flips to false mid-soak
#   - kill_switch_triggered becomes true
#   - 3 consecutive HTTP non-200 responses
#
# Usage:
#   ./soak_monitor_efloud.sh                          # default: u2algo.com, 60 min
#   STATUS_URL=... DURATION_MIN=30 ./soak_monitor_efloud.sh
set -euo pipefail

STATUS_URL="${STATUS_URL:-https://u2algo.com/api/bot?action=status}"
STRATEGY_URL="${STRATEGY_URL:-https://u2algo.com/api/bot?action=strategy}"
DURATION_MIN="${DURATION_MIN:-60}"
POLL_INTERVAL_S="${POLL_INTERVAL_S:-60}"

START_TS=$(date -u +%s)
START_ISO=$(date -u +%FT%TZ)
END_TS=$((START_TS + DURATION_MIN * 60))

CONSECUTIVE_HTTP_FAILS=0
POLL_COUNT=0
LAST_SIGNALS=-1

abort() {
    local reason="$1"
    echo
    echo "===================================================================="
    echo "[ABORT $(date -u +%FT%TZ)] $reason"
    echo "Soak FAILED after $POLL_COUNT polls (~$(((POLL_COUNT * POLL_INTERVAL_S) / 60)) min)"
    echo "===================================================================="
    exit 2
}

echo "===================================================================="
echo "efloud testnet soak — autonomous monitor"
echo "Started:    $START_ISO"
echo "Duration:   ${DURATION_MIN} min   Poll interval: ${POLL_INTERVAL_S}s"
echo "Status URL: $STATUS_URL"
echo "===================================================================="

# Pre-flight: make sure strategy is efloud + testnet=true
PRE=$(curl -sS "$STRATEGY_URL" || true)
echo "[pre] strategy: $PRE"
if ! echo "$PRE" | grep -q '"strategy":"efloud"'; then
    abort "pre-flight: strategy is not efloud — flip via panel first"
fi
if ! echo "$PRE" | grep -q '"testnet":true'; then
    abort "pre-flight: testnet is not true — refusing to soak with mainnet config"
fi
echo "[pre] strategy=efloud, testnet=true — OK"

while [[ $(date -u +%s) -lt $END_TS ]]; do
    POLL_COUNT=$((POLL_COUNT + 1))
    NOW_ISO=$(date -u +%FT%TZ)
    HTTP_CODE=$(curl -sS -o /tmp/_soak_body -w "%{http_code}" "$STATUS_URL" || echo "000")
    BODY=$(cat /tmp/_soak_body 2>/dev/null || echo "{}")

    if [[ "$HTTP_CODE" != "200" ]]; then
        CONSECUTIVE_HTTP_FAILS=$((CONSECUTIVE_HTTP_FAILS + 1))
        echo "[poll $POLL_COUNT $NOW_ISO] HTTP $HTTP_CODE (consecutive fails: $CONSECUTIVE_HTTP_FAILS)"
        if [[ $CONSECUTIVE_HTTP_FAILS -ge 3 ]]; then
            abort "3 consecutive HTTP failures (last: $HTTP_CODE)"
        fi
        sleep "$POLL_INTERVAL_S"
        continue
    fi
    CONSECUTIVE_HTTP_FAILS=0

    IS_RUNNING=$(echo "$BODY" | grep -oE '"is_running":[a-z]+' | head -1 | cut -d: -f2 || echo "?")
    KILL_TRIPPED=$(echo "$BODY" | grep -oE '"kill_switch_triggered":[a-z]+' | head -1 | cut -d: -f2 || echo "?")
    KILL_REASON=$(echo "$BODY" | grep -oE '"kill_switch_reason":"[^"]*"|"kill_switch_reason":null' | head -1 | cut -d: -f2- || echo "null")
    SIGNALS=$(echo "$BODY" | grep -oE '"signals_generated":[0-9]+' | head -1 | cut -d: -f2 || echo "0")
    ACTIVE=$(echo "$BODY" | grep -oE '"active_trades":[0-9]+' | head -1 | cut -d: -f2 || echo "0")
    CLOSED=$(echo "$BODY" | grep -oE '"closed_trades":[0-9]+' | head -1 | cut -d: -f2 || echo "0")
    PNL=$(echo "$BODY" | grep -oE '"total_pnl":-?[0-9.]+' | head -1 | cut -d: -f2 || echo "0")
    DD=$(echo "$BODY" | grep -oE '"current_drawdown_pct":-?[0-9.]+' | head -1 | cut -d: -f2 || echo "0")

    echo "[poll $POLL_COUNT $NOW_ISO] running=$IS_RUNNING kill=$KILL_TRIPPED signals=$SIGNALS active=$ACTIVE closed=$CLOSED pnl=$PNL dd=$DD"

    if [[ "$IS_RUNNING" != "true" ]]; then
        abort "is_running flipped to '$IS_RUNNING' — bot crashed or was stopped externally"
    fi
    if [[ "$KILL_TRIPPED" == "true" ]]; then
        abort "kill_switch_triggered=true reason=$KILL_REASON"
    fi

    if [[ "$LAST_SIGNALS" -ge 0 && "$SIGNALS" -gt "$LAST_SIGNALS" ]]; then
        echo "       → signals advanced: $LAST_SIGNALS → $SIGNALS"
    fi
    LAST_SIGNALS=$SIGNALS

    sleep "$POLL_INTERVAL_S"
done

# Final fetch for the report
FINAL=$(curl -sS "$STATUS_URL" || echo "{}")
FINAL_RUNNING=$(echo "$FINAL" | grep -oE '"is_running":[a-z]+' | head -1 | cut -d: -f2 || echo "?")
FINAL_SIGNALS=$(echo "$FINAL" | grep -oE '"signals_generated":[0-9]+' | head -1 | cut -d: -f2 || echo "0")
FINAL_CLOSED=$(echo "$FINAL" | grep -oE '"closed_trades":[0-9]+' | head -1 | cut -d: -f2 || echo "0")
FINAL_PNL=$(echo "$FINAL" | grep -oE '"total_pnl":-?[0-9.]+' | head -1 | cut -d: -f2 || echo "0")

echo
echo "===================================================================="
echo "[PASS $(date -u +%FT%TZ)] soak completed clean"
echo "Total polls: $POLL_COUNT     Duration: ${DURATION_MIN} min"
echo "Final state: is_running=$FINAL_RUNNING signals=$FINAL_SIGNALS closed=$FINAL_CLOSED pnl=$FINAL_PNL"
echo "===================================================================="
echo "Next: present results to operator and ask explicitly before Faz 7 mainnet."
exit 0
