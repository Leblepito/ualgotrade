#!/bin/bash
# Forward Claude Code activity to COWORK-main 3D world
# Uses Python for Windows compatibility (no jq dependency)

COWORK_URL="${COWORK_BRIDGE_URL:-http://localhost:8888}"

python -c "
import sys, json, urllib.request, datetime, os

COWORK = os.environ.get('COWORK_BRIDGE_URL', 'http://localhost:8888')

try:
    data = json.load(sys.stdin)
except:
    sys.exit(0)

hook = data.get('hook_event_name', '')
tool = data.get('tool_name', '')
agent_type = data.get('agent_type', '')

agent_map = {
    'code-reviewer': 'code-reviewer',
    'trade-validator': 'trade-validator',
    'trading-core-teammate': 'ew-smc-bot',
}

if hook == 'PostToolUse':
    status_map = {
        'Bash': 'coding', 'Read': 'searching', 'Glob': 'searching',
        'Write': 'coding', 'Edit': 'coding', 'Grep': 'searching',
        'Agent': 'commanding',
    }
    agent_id = 'trading-director' if tool == 'Agent' else 'ew-smc-bot'
    event_type = 'status_change'
    payload = {'tool': tool, 'status': status_map.get(tool, 'working')}
elif hook == 'SubagentStart':
    agent_id = agent_map.get(agent_type, 'ew-smc-bot')
    event_type = 'bot_started'
    payload = {'agent_type': agent_type, 'status': 'working'}
elif hook == 'SubagentStop':
    agent_id = agent_map.get(agent_type, 'ew-smc-bot')
    event_type = 'bot_stopped'
    payload = {'agent_type': agent_type, 'status': 'idle'}
else:
    sys.exit(0)

body = json.dumps({
    'source': 'u2algo',
    'event_type': event_type,
    'agent_id': agent_id,
    'data': payload,
    'timestamp': datetime.datetime.now(datetime.timezone.utc).isoformat(),
}).encode()

try:
    req = urllib.request.Request(
        COWORK + '/api/external/event',
        data=body,
        headers={'Content-Type': 'application/json'},
        method='POST',
    )
    urllib.request.urlopen(req, timeout=2)
except:
    pass
" &

exit 0
