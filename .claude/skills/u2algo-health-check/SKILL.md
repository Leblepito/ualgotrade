---
name: u2algo-health-check
description: Check health status of all u2Algo services — frontend dev server, backend API, AI engine, PostgreSQL, WebSocket, PM2 supervisor, and COWORK bridge.
---

# u2Algo Health Check

Quick diagnostic of all u2Algo services and infrastructure.

## Trigger

User says: "health check", "saglik kontrol", "servisler nasil", "status", "what's running", "neyin calisiyor"

## Checks (run all in parallel)

### Frontend
```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000 2>/dev/null || echo "DOWN"
```

### Backend (.NET)
```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:5000/health 2>/dev/null || echo "DOWN"
```

### AI Engine (FastAPI)
```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/health 2>/dev/null || echo "DOWN"
```

### PM2 Supervisor
```bash
cd office && npx pm2 status
curl -s http://localhost:3335/health 2>/dev/null || echo "Supervisor DOWN"
```

### 3D Office
```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:3333 2>/dev/null || echo "DOWN"
```

### PostgreSQL
```bash
# Check if postgres is reachable
pg_isready -h localhost -p 5432 2>/dev/null || echo "PostgreSQL DOWN"
```

## Output Format

Report as a table:

| Service | Port | Status |
|---------|------|--------|
| Frontend | 3000 | UP/DOWN |
| Backend | 5000 | UP/DOWN |
| AI Engine | 8000 | UP/DOWN |
| Supervisor | 3335 | UP/DOWN |
| 3D Office | 3333 | UP/DOWN |
| PostgreSQL | 5432 | UP/DOWN |

If any service is DOWN, suggest the startup command.
