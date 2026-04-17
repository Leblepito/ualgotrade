# u2Algo Load Tests (k6)

## Prerequisites

Install k6: https://grafana.com/docs/k6/latest/set-up/install-k6/

```bash
# macOS
brew install k6

# Windows (winget)
winget install k6 --source winget

# Windows (choco)
choco install k6

# Debian/Ubuntu
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg \
  --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" \
  | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update && sudo apt-get install k6

# Docker
docker pull grafana/k6
```

## Running Tests

All tests accept environment variable overrides for target URLs.

### Frontend (public pages)

```bash
k6 run tests/load/frontend.js

# Against local dev
k6 run -e BASE_URL=http://localhost:3000 tests/load/frontend.js
```

### Backend API

```bash
k6 run tests/load/backend-api.js

# Against local dev
k6 run -e BACKEND_URL=http://localhost:8080 tests/load/backend-api.js
```

### AI Engine

```bash
k6 run tests/load/ai-engine.js

# With auth secret
k6 run -e AI_ENGINE_URL=http://localhost:8000 -e AI_ENGINE_SECRET=your-secret tests/load/ai-engine.js
```

### WebSocket

```bash
k6 run tests/load/websocket.js

# Against local dev
k6 run -e WS_URL=ws://localhost:3000/ws tests/load/websocket.js
```

## Quick Smoke Test

Run each script with minimal load to verify connectivity:

```bash
k6 run --vus 1 --duration 30s tests/load/frontend.js
k6 run --vus 1 --duration 30s tests/load/backend-api.js
k6 run --vus 1 --duration 30s tests/load/ai-engine.js
k6 run --vus 1 --duration 30s tests/load/websocket.js
```

## Thresholds Summary

| Test       | Metric              | Threshold          |
|------------|---------------------|--------------------|
| Frontend   | http_req_duration   | p95 < 2 s          |
| Frontend   | error rate          | < 1 %              |
| Backend    | health_duration     | p95 < 500 ms       |
| Backend    | auth/signals        | p95 < 1 s          |
| AI Engine  | analyze/signals     | p95 < 5 s          |
| AI Engine  | error rate          | < 5 %              |
| WebSocket  | connect success     | > 99 %             |
| WebSocket  | message latency     | p95 < 500 ms       |
