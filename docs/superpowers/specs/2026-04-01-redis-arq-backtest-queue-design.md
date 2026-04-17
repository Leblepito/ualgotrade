# Redis + ARQ Backtest Queue — Design Spec

**Tarih:** 2026-04-01
**Proje:** u2Algo AI Engine
**Durum:** Onaylandı

---

## 1. Problem

Backtest endpoint (`POST /strategies/{id}/backtest`) senkron ve blocking. Her istek 10-30 saniye FastAPI worker'ı meşgul ediyor. 10 eşzamanlı kullanıcıda timeout, CPU spike, 503 hataları.

Mevcut rate limiter in-memory — server restart'ta sıfırlanıyor.

## 2. Çözüm

ARQ (async Redis queue) ile backtest'i async task'a dönüştür. Redis hem broker hem result store hem rate limiter olarak kullanılır.

## 3. Mimari

```
POST /strategies/{id}/backtest → validate code → arq.enqueue_job() → return {task_id}
                                                        ↓
                                                  Redis Queue
                                                        ↓
                                              ARQ Worker (4 concurrent)
                                                        ↓
                                         run_backtest() (mevcut fonksiyon)
                                                        ↓
                                      PostgreSQL (kalıcı) + Redis (cache 1h)

GET /backtest/task/{task_id} → Redis result → return {status, result}
```

## 4. Bileşenler

### 4.1 Redis Service

Docker-compose'a eklenir. In-memory (appendonly no). Port 6379.

```yaml
redis:
  image: redis:7-alpine
  restart: unless-stopped
  ports:
    - "127.0.0.1:6379:6379"
  healthcheck:
    test: ["CMD", "redis-cli", "ping"]
    interval: 5s
    timeout: 3s
    retries: 3
  command: redis-server --appendonly no --maxmemory 256mb --maxmemory-policy allkeys-lru
```

### 4.2 ARQ Worker

Dosya: `ai-engine/src/workers/arq_worker.py`

- 4 concurrent task (max_jobs=4)
- 35s hard timeout per task
- Result TTL: 3600s (1 saat)
- Retry: 1 kez, 10s delay
- 3 task fonksiyonu: `backtest_strategy`, `backtest_ew_smc`, `backtest_indicator`

Mevcut `backtest_engine.py`, `combined_backtest.py`, `indicator_backtest.py` FONKSİYONLARI DEĞİŞMEZ — ARQ wrapper onları çağırır.

### 4.3 Refactored Endpoint

Dosya: `ai-engine/src/api/endpoints/strategies.py`

**Değişen:** `POST /{strategy_id}/backtest`
- Eskisi: `result = await engine_run(...)` (30s blocking)
- Yenisi: `job = await arq_pool.enqueue_job(...)` → return `{task_id, status: "queued"}` (100ms)

**Yeni endpoint:** `GET /backtest/task/{task_id}`
- Redis'ten job durumu sorgular
- Response: `{status: "queued|running|complete|failed", result?: {...}, error?: string}`

### 4.4 Redis Rate Limiter

Dosya: `ai-engine/src/api/rate_limit.py`

Mevcut in-memory `DailyRateLimiter` → Redis-backed `RedisRateLimiter`

- Redis INCR + EXPIRE atomic operations
- Key pattern: `rl:{user_id}:{action}:{YYYY-MM-DD}`
- 24h TTL (otomatik temizlik)
- Plan limitleri değişmez: free=3, pro=50, premium=999

### 4.5 Frontend Polling

Dosya: `frontend/app/(platform)/backtest/BacktestPageClient.tsx`

- POST sonrası `task_id` alınır
- 2s interval ile `GET /backtest/task/{task_id}` poll
- Status: queued → running → complete (progress bar)
- Max 60s polling, sonra "timed out" mesajı
- Complete geldiğinde mevcut result rendering korunur

### 4.6 Config

Dosya: `ai-engine/src/config.py` veya `.env`

```
REDIS_URL=redis://localhost:6379/0
ARQ_MAX_JOBS=4
ARQ_JOB_TIMEOUT=35
ARQ_RESULT_TTL=3600
```

Railway: `REDIS_URL=redis://redis.railway.internal:6379/0`

## 5. Dosya Değişiklikleri

| Dosya | İşlem | Açıklama |
|-------|-------|----------|
| `docker-compose.yml` | MODIFY | Redis service ekle |
| `ai-engine/pyproject.toml` veya `requirements.txt` | MODIFY | `arq>=0.26`, `redis>=5.0` ekle |
| `ai-engine/src/workers/arq_worker.py` | CREATE | ARQ worker definition |
| `ai-engine/src/workers/__init__.py` | CREATE | Package marker |
| `ai-engine/src/api/endpoints/strategies.py` | MODIFY | Endpoint'i async queue'ya çevir, polling endpoint ekle |
| `ai-engine/src/api/rate_limit.py` | MODIFY | Redis-backed rate limiter |
| `ai-engine/src/config.py` | MODIFY | Redis URL + ARQ config |
| `ai-engine/src/main.py` | MODIFY | Startup'ta Redis pool init |
| `frontend/app/(platform)/backtest/BacktestPageClient.tsx` | MODIFY | Polling pattern |
| `frontend/app/api/strategies/route.ts` | MODIFY | Task status proxy endpoint |

## 6. Kapsam Dışı

- WebSocket push (polling yeterli)
- Celery/Beat/Flower (ARQ daha hafif)
- QuantStats/VectorBT (ayrı sprint — U3)
- Horizontal worker scaling (tek worker yeterli, ileride eklenebilir)
- Frontend progress bar animation (basit spinner yeterli)

## 7. Test Planı

- **Unit:** ARQ worker fonksiyonları mock Redis ile
- **Unit:** Redis rate limiter INCR/EXPIRE logic
- **Integration:** Queue → execute → result döngüsü gerçek Redis ile
- **E2E:** Frontend POST → poll → result render
- **Load:** 20 eşzamanlı backtest request → hepsi queue'ya girer, sırayla çalışır

## 8. Güvenlik

- Redis sadece localhost'tan erişilebilir (127.0.0.1:6379)
- Railway'de internal network (redis.railway.internal)
- Rate limiter bypass koruması: user_id JWT'den alınır, spoof edilemez
- Task result'lar 1 saat sonra otomatik silinir (veri minimizasyonu)

## 9. Rollback

ARQ worker durdurulursa → endpoint eski senkron moda fallback edebilir (feature flag: `USE_ARQ_QUEUE=true/false`). Redis erişilemezse → rate limiter in-memory fallback.
