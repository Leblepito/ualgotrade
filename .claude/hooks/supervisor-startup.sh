#!/bin/bash
# u2Supervisor SessionStart hook
# 1. Notify COWORK-main that u2Supervisor is active (TRADE director)
# 2. Send Telegram notification
# 3. Non-blocking, async

COWORK_URL="${COWORK_BRIDGE_URL:-http://localhost:8888}"
AI_ENGINE_URL="${AI_ENGINE_URL:-http://localhost:8001}"

# Notify COWORK-main: u2-supervisor is commanding
python -c "
import urllib.request, json, datetime

# 1. COWORK-main notification
try:
    body = json.dumps({
        'source': 'u2algo',
        'event_type': 'bot_started',
        'agent_id': 'trading-director',
        'data': {
            'status': 'commanding',
            'message': 'u2Supervisor activated - managing all trading agents',
            'agents': ['ew-smc-bot', 'hedge-bot', 'code-reviewer', 'trade-validator']
        },
        'timestamp': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }).encode()
    req = urllib.request.Request(
        '${COWORK_URL}/api/external/event',
        data=body,
        headers={'Content-Type': 'application/json'},
        method='POST',
    )
    urllib.request.urlopen(req, timeout=3)
except:
    pass
" 2>/dev/null &

exit 0
