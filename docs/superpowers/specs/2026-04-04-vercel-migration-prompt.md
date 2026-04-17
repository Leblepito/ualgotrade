> **ARCHIVED** — Bu belge artık geçersizdir. Vercel hesabı kapatılmış, tüm servisler Railway'e taşınmıştır (2026-04-10).

# U2Algo Vercel Migration — Claude Code Terminal Prompt

**Tarih:** 2026-04-04
**Kullanım:** Bu dosyayı yeni Claude Code terminaline ilk prompt olarak yapıştır.

---

## PROMPT BAŞLANGIÇ

Sen u2Algo projesinin CTO'susun. Railway'den Vercel'e geçiş yapıyoruz.

### Görev Tanımı

u2Algo platformunun deploy mimarisini Railway'den **hibrit Vercel + Railway** modeline geçiriyoruz. CEO kararı (2026-04-04). Bu geçişte:

- **Frontend (Next.js 16)** → Vercel'e taşınacak
- **Backend (.NET 8)** → Railway'de kalacak (Vercel .NET desteklemiyor)
- **AI Engine (Python FastAPI)** → Railway'de kalacak (WebSocket, Redis, persistent state)
- **PostgreSQL** → Neon'a geçecek (Vercel Marketplace entegrasyonu)
- **Redis** → Upstash'e geçecek (Vercel Marketplace entegrasyonu)

### Neden Hibrit?

Vercel şu bileşenleri desteklemiyor:
1. **.NET runtime** — Backend tamamen uyumsuz
2. **Persistent WebSocket** — `/ws/swarm` endpoint'i long-lived bağlantı gerektirir, Vercel max 12s
3. **Persistent file system** — Bot state `/app/data/bot_state.json` dosyası ephemeral
4. **Redis worker** — Background task queue (ARQ), Telegram polling
5. **Inter-service networking** — `.railway.internal` DNS çözümleme yok

### Kritik Mimari Değişiklik: `isRailway` Detection Kaldırılıyor

Tüm API route'larda şu pattern var (17 dosya):

```typescript
// ESKİ — KALDIRILACAK
const isRailway = !!(
  process.env.RAILWAY_ENVIRONMENT ||
  process.env.RAILWAY_ENVIRONMENT_NAME ||
  process.env.RAILWAY_SERVICE_NAME ||
  process.env.RAILWAY_PROJECT_ID
);
const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  process.env.BACKEND_URL ||
  (isRailway ? "http://backend.railway.internal:8080" : "http://localhost:8080");
```

```typescript
// YENİ — PLATFORM-AGNOSTIC
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
```

Vercel'de env var olarak public Railway URL'leri set edilecek:
- `BACKEND_URL=https://api.u2algo.com` (Railway public domain)
- `AI_ENGINE_URL=https://engine.u2algo.com` (Railway public domain)

Railway internal networking hâlâ çalışır ama artık hardcoded değil, env var'dan okunur.

### Değiştirilecek Dosyalar (Tam Liste)

**Frontend API Routes (isRailway → env var):**
1. `frontend/app/api/[...proxy]/route.ts` — catch-all proxy, isRailway + BACKEND_URL
2. `frontend/app/api/signals-v2/route.ts` — AI_ENGINE_URL
3. `frontend/app/api/swarm/route.ts` — AI_ENGINE_URL
4. `frontend/app/api/bot/route.ts` — AI_ENGINE_URL
5. `frontend/app/api/strategies/route.ts` — AI_ENGINE_URL (ualgotradeai.railway.internal)
6. `frontend/app/api/smc-scanner/route.ts` — AI_ENGINE_URL (ualgotradeai.railway.internal)
7. `frontend/app/api/copy-trade/route.ts` — BACKEND_URL
8. `frontend/app/api/cockpit/route.ts` — BACKEND_URL + GO_ENGINE_URL

**Frontend Lib:**
9. `frontend/lib/server-plan.ts` — isRailway + BACKEND_URL

**Frontend Hooks (WebSocket URL):**
10. `frontend/hooks/useWebSocket.ts` — WS_BASE hesaplaması
11. `frontend/hooks/useSwarmWebSocket.ts` — WebSocket bağlantısı
12. `frontend/hooks/useBotEvents.ts` — SSE event stream

**Config & Deploy:**
13. `frontend/Dockerfile` — Railway ARG'ları kaldır, Vercel uyumlu yap
14. `frontend/railway.toml` — Silinecek (Vercel'e geçiyor)
15. `frontend/vercel.json` — YENİ: Vercel config (rewrites, env, build)
16. `.env.example` — Railway env var'ları güncelle
17. `docker-compose.yml` — Frontend service güncelle

**Docs & CLAUDE.md:**
18. `CLAUDE.md` — Deploy: Railway → Hibrit Vercel+Railway
19. `frontend/CLAUDE.md` — Deploy: Railway → Vercel

### WebSocket Stratejisi

Frontend Vercel'de, backend Railway'de olduğunda WebSocket URL'i değişir:

```typescript
// ESKİ — same-origin WebSocket
const WS_BASE = window.location.protocol === "https:" ? "wss://" : "ws://" + window.location.host;
// Bu Vercel'de ÇALIŞMAZ çünkü Vercel backend değil

// YENİ — explicit WebSocket URL
const WS_BASE = process.env.NEXT_PUBLIC_WS_URL ||
  (typeof window !== "undefined"
    ? (window.location.protocol === "https:" ? "wss://" : "ws://") + window.location.host
    : "");
```

Vercel env'de: `NEXT_PUBLIC_WS_URL=wss://api.u2algo.com` (Railway backend'in public WebSocket endpoint'i)

### vercel.json Şablonu

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "nextjs",
  "buildCommand": "npm run build",
  "installCommand": "npm install",
  "outputDirectory": ".next",
  "regions": ["fra1"],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "origin-when-cross-origin" }
      ]
    }
  ]
}
```

### Neon PostgreSQL Geçişi

Railway PostgreSQL → Neon:
1. `neon` CLI ile yeni proje oluştur
2. Connection string formatı aynı: `postgresql://user:pass@host/db?sslmode=require`
3. Backend ve AI Engine'ın `DATABASE_URL` env var'ını Neon'a yönlendir
4. Neon serverless driver (`@neondatabase/serverless`) frontend'de edge function'lar için opsiyonel

### Upstash Redis Geçişi

Railway Redis → Upstash:
1. `upstash` CLI veya dashboard'dan Redis instance oluştur
2. Connection: `REDIS_URL=rediss://default:token@endpoint:6379`
3. AI Engine'ın Redis bağlantısını Upstash'e yönlendir
4. REST API alternatifi: `@upstash/redis` SDK (HTTP-based, edge uyumlu)

### Error Handling Güncellemesi

Proxy route'lardaki Railway-specific hata mesajları güncellenmeli:

```typescript
// ESKİ
if (errMsg.includes("ENOTFOUND")) {
  console.error(`Ensure BACKEND_INTERNAL_URL is set correctly in Railway Variables...`);
}
return NextResponse.json({
  hint: isRailway ? "Check Railway backend service" : "Ensure backend on port 8080"
}, { status: 502 });

// YENİ
if (errMsg.includes("ENOTFOUND")) {
  console.error(`[api-proxy] DNS resolution failed for ${BACKEND_URL}. Ensure BACKEND_URL env var is correct.`);
}
return NextResponse.json({
  error: "Backend service unavailable",
  hint: "Ensure BACKEND_URL env var points to the correct backend endpoint"
}, { status: 502 });
```

### Uygulama Sırası

```
Faz 1: isRailway Detection Kaldırma (tüm API route'lar)
  ├── 9 dosyada isRailway → env var pattern
  ├── Error mesajlarını platform-agnostic yap
  └── Build test: npm run build

Faz 2: WebSocket URL Refactor
  ├── useWebSocket.ts — NEXT_PUBLIC_WS_URL env var ekle
  ├── useSwarmWebSocket.ts — aynı pattern
  ├── useBotEvents.ts — SSE URL güncelle
  └── CORS: Backend'de Vercel domain'i whitelist'e ekle

Faz 3: Vercel Config
  ├── vercel.json oluştur
  ├── frontend/Dockerfile'dan Railway ARG'ları kaldır
  ├── frontend/railway.toml sil
  └── .env.example güncelle

Faz 4: CLAUDE.md Güncellemeleri
  ├── Root CLAUDE.md — Deploy bölümü
  ├── frontend/CLAUDE.md — Deploy + API Route Template
  └── Master CLAUDE.md (Med-UI-Tra/) — U2Algo bölümü

Faz 5: Vercel Deploy & Test
  ├── vercel login && vercel link
  ├── Env var'ları Vercel dashboard'a ekle
  ├── vercel --prod deploy
  └── Smoke test: auth, signals, bot, WebSocket
```

### Doğrulama Planı

1. `npm run build` — sıfır hata
2. `npm run lint` — sıfır hata
3. Tüm API route'larda `isRailway` string'i SIFIR sonuç döndürmeli: `grep -r "isRailway" frontend/`
4. Tüm API route'larda `.railway.internal` string'i SIFIR sonuç döndürmeli
5. `RAILWAY_ENVIRONMENT`, `RAILWAY_PROJECT_ID` referansları sadece gerçekten Railway'de çalışan servisler için kalmalı (backend/, ai-engine/)
6. Frontend'de hiçbir hardcoded service URL kalmamalı — tümü env var'dan

### Skill Kullanımı

Her adımda şu skill'leri çalıştır:
- **superpowers:brainstorming** — mimari karar öncesi
- **superpowers:writing-plans** — uygulama planı
- **superpowers:executing-plans** — plan yürütme
- **superpowers:verification-before-completion** — tamamlanma öncesi doğrulama
- **superpowers:test-driven-development** — değişiklik sonrası test
- **system-prompts-reference** — gerektiğinde rakip AI pattern analizi

## PROMPT BİTİŞ
