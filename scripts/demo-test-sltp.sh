#!/bin/bash
# Demo Test: SL/TP Regular Order Migration Verification
# Run this AFTER starting the bot in demo mode
#
# Usage: bash scripts/demo-test-sltp.sh [AI_ENGINE_URL]
# Default: http://localhost:8000

ENGINE="${1:-http://localhost:8000}"
echo "=== SL/TP Regular Order Migration — Demo Test ==="
echo "Engine: $ENGINE"
echo ""

# Step 1: Health check
echo "--- Step 1: Health Check ---"
HC=$(curl -s "$ENGINE/health" 2>/dev/null)
if [ -z "$HC" ]; then
  echo "FAIL: AI Engine not reachable at $ENGINE"
  echo "Start it: cd ai-engine && uvicorn main:app --reload --port 8000"
  exit 1
fi
echo "OK: $HC"
echo ""

# Step 2: Check bot status
echo "--- Step 2: Bot Status ---"
STATUS=$(curl -s "$ENGINE/setups/bot/status" 2>/dev/null)
IS_RUNNING=$(echo "$STATUS" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('is_running', False))" 2>/dev/null)
IS_TESTNET=$(echo "$STATUS" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('is_testnet', False))" 2>/dev/null)
echo "Running: $IS_RUNNING"
echo "Testnet: $IS_TESTNET"
echo ""

if [ "$IS_RUNNING" != "True" ]; then
  echo "Bot not running. Start it first:"
  echo '  curl -X POST "'$ENGINE'/setups/bot/start" -H "Content-Type: application/json" -d "{\"mode\": \"demo\"}"'
  echo ""
  echo "Or wait for a position to open, then re-run this script."
  exit 0
fi

# Step 3: Check open orders (should be REGULAR, not algo)
echo "--- Step 3: Open Orders (Regular) ---"
ORDERS=$(curl -s "$ENGINE/setups/bot/open-orders" 2>/dev/null)
echo "$ORDERS" | python3 -c "
import sys, json
try:
    data = json.load(sys.stdin)
    if isinstance(data, list):
        orders = data
    elif isinstance(data, dict):
        orders = data.get('orders', data.get('data', []))
    else:
        orders = []

    if not orders:
        print('No open orders found. Waiting for bot to place SL/TP...')
    else:
        for o in orders:
            sym = o.get('symbol', '?')
            count = o.get('exchange_order_count', 0)
            exch = o.get('exchange_orders', [])
            print(f'{sym}: {count} orders')
            for e in exch:
                print(f'  {e.get(\"type\", \"?\")} orderId={e.get(\"order_id\", \"?\")} trigger={e.get(\"trigger_price\", \"?\")}')
            # Check for STOP_MARKET / TAKE_PROFIT_MARKET (regular)
            types = [e.get('type', '') for e in exch]
            if 'STOP_MARKET' in types or 'STOP' in types:
                print(f'  SL: PRESENT (regular order)')
            if 'TAKE_PROFIT_MARKET' in types or 'TAKE_PROFIT' in types:
                print(f'  TP: PRESENT (regular order)')
except Exception as e:
    print(f'Parse error: {e}')
"
echo ""

# Step 4: Check algo orders (should be EMPTY now)
echo "--- Step 4: Algo Orders (should be empty) ---"
ALGO=$(curl -s "$ENGINE/setups/bot/algo-orders" 2>/dev/null)
echo "$ALGO" | python3 -c "
import sys, json
try:
    data = json.load(sys.stdin)
    orders = data.get('orders', []) if isinstance(data, dict) else data if isinstance(data, list) else []
    if not orders:
        print('OK: No algo orders (expected after migration)')
    else:
        print(f'WARNING: {len(orders)} algo orders still exist!')
        for o in orders:
            print(f'  {o.get(\"symbol\", \"?\")} type={o.get(\"type\", \"?\")} algoId={o.get(\"algoId\", \"?\")}')
except Exception as e:
    print(f'Parse error: {e}')
"
echo ""

# Step 5: Check positions
echo "--- Step 5: Active Positions ---"
WALLET=$(curl -s "$ENGINE/setups/bot/wallet" 2>/dev/null)
echo "$WALLET" | python3 -c "
import sys, json
try:
    data = json.load(sys.stdin)
    positions = data.get('positions', [])
    if not positions:
        print('No active positions.')
    else:
        for p in positions:
            sym = p.get('symbol', '?')
            side = p.get('side', '?')
            amt = p.get('position_amt', 0)
            pnl = p.get('unrealized_pnl', 0)
            print(f'{sym} {side} qty={amt} PnL={pnl:.2f} USDT')
except Exception as e:
    print(f'Parse error: {e}')
"
echo ""

# Step 6: Monitor for 5 minutes
echo "--- Step 6: Order Stability Monitor (5 min) ---"
echo "Checking every 30s that order IDs don't change..."
PREV_IDS=""
for i in $(seq 1 10); do
  sleep 30
  CURRENT=$(curl -s "$ENGINE/setups/bot/open-orders" 2>/dev/null)
  IDS=$(echo "$CURRENT" | python3 -c "
import sys, json
try:
    data = json.load(sys.stdin)
    orders = data if isinstance(data, list) else data.get('orders', [])
    ids = []
    for o in orders:
        for e in o.get('exchange_orders', []):
            ids.append(str(e.get('order_id', '')))
    print(','.join(sorted(ids)))
except: print('')
" 2>/dev/null)

  NOW=$(date +%H:%M:%S)
  if [ -z "$IDS" ]; then
    echo "[$NOW] Check $i/10: No orders"
  elif [ "$IDS" = "$PREV_IDS" ]; then
    echo "[$NOW] Check $i/10: STABLE (same IDs: $IDS)"
  elif [ -z "$PREV_IDS" ]; then
    echo "[$NOW] Check $i/10: Initial IDs: $IDS"
  else
    echo "[$NOW] Check $i/10: CHANGED! Old=$PREV_IDS New=$IDS"
    echo "  WARNING: Orders changed — possible cancel+re-place loop!"
  fi
  PREV_IDS="$IDS"
done
echo ""
echo "=== Test Complete ==="
echo "If all checks show STABLE and no algo orders, migration is verified."
