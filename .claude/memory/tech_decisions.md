---
name: tech_decisions
description: Mimari kararlar — proxy pattern, Railway internal URL, Binance WS, auth
type: reference
---

# U2Algo — Teknik Kararlar

## 1. Proxy-First Pattern (İHLAL EDİLEMEZ)

Frontend bileşenlerinden hiçbir zaman backend servislerine direkt HTTP çağrısı yapma.
Her çağrı `frontend/app/api/` BFF proxy route'larından geçer.

```typescript
// ❌ YANLIŞ
const data = await fetch("http://localhost:8000/signals");

// ✅ DOĞRU
const data = await fetch("/api/signals?action=list");
```

**Why:** Security (CORS bypass önleme), Railway internal networking, auth token injection.

## 2. Railway Internal Networking

Servisler arası iletişim Railway internal DNS kullanır (prod'da daha hızlı ve güvenli).

```typescript
const isRailway = !!(process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID);
const AI_ENGINE_URL = process.env.AI_ENGINE_URL ||
  (isRailway ? "http://ai-engine.railway.internal:8000" : "http://localhost:8000");
const BACKEND_URL = process.env.BACKEND_URL ||
  (isRailway ? "http://backend.railway.internal:8080" : "http://localhost:8080");
```

## 3. Binance WebSocket Architecture

- Primary: `wss://stream.binance.com:9443/ws/`
- Geo-block fallback: Binance testnet URL
- Reconnect: exponential backoff (stale detection ile)
- Kullanım: `useBinanceStream(["BTCUSDT", "ETHUSDT"])`

## 4. Auth Pattern

```typescript
// Frontend
import { getAccessToken, postAuthed } from "@/lib/auth";
const { user, isLoading, isLoggedIn, isPro } = useUser();

// isPro kontrolü HEM frontend HEM backend'de
// Backend: [Authorize] attribute + plan check
```

## 5. X-Internal-Secret Sidecar Auth

AI Engine'e her çağrıda `X-Internal-Secret` header zorunlu:
```typescript
const AI_ENGINE_SECRET = process.env.AI_ENGINE_SECRET || "";
function engineHeaders(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (AI_ENGINE_SECRET) h["X-Internal-Secret"] = AI_ENGINE_SECRET;
  return h;
}
```

## 6. fetchWithRetry (2026-04-15'ten itibaren)

Tüm AI Engine çağrılarında `fetchWithRetry` kullan:
```typescript
import { fetchWithRetry, retryErrorToNextResponse } from "@/lib/fetchWithRetry";

try {
  const res = await fetchWithRetry(url, { headers: engineHeaders() });
  if (!res.ok) return NextResponse.json({ error: `Engine ${res.status}` }, { status: res.status });
  return NextResponse.json(await res.json());
} catch (e) {
  return retryErrorToNextResponse(e);
}
```

Retry mantığı:
- 429 → `Retry-After` header'dan süre al (default 2s)
- 529 → her zaman retry
- Network error → exponential backoff: 1s → 2s → 4s (max 3 retry)
- GET timeout: 10s | POST timeout: 30s

## 7. Sandbox + Code Validator

LLM üretilen kod ASLA `exec()` ile çalıştırılmaz:
- `code_validator.py`: AST analiz + 20 forbidden pattern
- `sandbox_runner.py`: RestrictedPython, 60s timeout, memory limit

## 8. Kill Switch (DB-backed)

Kill switch asla in-memory değil. DB'de persist edilir.
Restart'ta kaybolmamalı. Trigger: %15 drawdown.
