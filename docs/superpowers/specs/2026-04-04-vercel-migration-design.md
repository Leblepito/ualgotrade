> **ARCHIVED** — Bu belge artık geçersizdir. Vercel hesabı kapatılmış, tüm servisler Railway'e taşınmıştır (2026-04-10).

# U2Algo Vercel Migration — Design Spec

**Tarih:** 2026-04-04
**Durum:** Onaylandı
**Scope:** Frontend Railway → Vercel taşıma (database/backend Railway'de kalıyor)

---

## 1. Bağlam ve Motivasyon

u2Algo frontend'i (Next.js 16) Railway'den Vercel'e taşınıyor. Backend (.NET 8) ve AI Engine (Python FastAPI) Railway'de kalıyor — Vercel bu runtime'ları desteklemiyor. PostgreSQL ve Redis de Railway'de kalıyor (Neon/Upstash geçişi ayrı spec).

**Neden hibrit:**
- Vercel: .NET runtime yok, persistent WebSocket yok (max 12s), persistent filesystem yok
- Railway: Backend, AI Engine, Go Engine, Redis worker, Telegram polling kalacak
- Frontend Next.js → Vercel'in en güçlü olduğu alan (edge network, ISR, preview deploys)

## 2. Scope

### Bu Migration (Şimdi)
- Frontend Vercel'e taşıma
- `isRailway` detection kaldırma → env var pattern
- WebSocket URL warn eklemesi
- `vercel.json` oluşturma + `railway.toml` silme
- `.env.example` + CLAUDE.md güncellemeleri
- Vercel deploy + smoke test
- Railway CORS env var güncellemesi (backend koduna dokunulmaz)

### Scope Dışı (Ayrı Spec)
- Railway PostgreSQL → Neon
- Railway Redis → Upstash
- Backend + AI Engine kod değişiklikleri
- Custom domain yapılandırması (api.u2algo.com, engine.u2algo.com)

### Prompt'tan Scope Değişiklikleri
Orijinal prompt spec (`2026-04-04-vercel-migration-prompt.md`) 19 dosya listeliyordu. Aşağıdakiler incelendi ve değişiklik gerekmediği tespit edildi:

- **`hooks/useSwarmWebSocket.ts`** — `useWebSocket` hook'unu sarmalıyor, kendi URL logic'i yok. Değişiklik gerekmez.
- **`hooks/useBotEvents.ts`** — Relative path `/api/bot?action=events` kullanıyor, Vercel proxy'si üzerinden çalışır. Değişiklik gerekmez.
- **`docker-compose.yml`** — Local dev orchestration dosyası. `BACKEND_INTERNAL_URL: "http://backend:8080"` Docker DNS kullanır, Railway ile ilgisi yok. PR1'de güncellemeye gerek yok ama env var isimleri uyumu için PR2'de `BACKEND_URL` olarak rename edilebilir (opsiyonel).
- **Neon PostgreSQL / Upstash Redis bölümleri** — Prompt'ta detaylı anlatılmış ama bu migration'ın scope'u dışında. Ayrı spec ile ele alınacak.

## 3. PR Stratejisi

İki PR, sırayla merge:

### PR1: isRailway Temizliği + WebSocket Warn + .env.example
Geriye uyumlu — Railway'de de çalışır (env var'lar set edildiği sürece).

### PR2: Vercel Config + Deploy + CLAUDE.md
Vercel'e geçişin fiili adımı.

## 4. PR1 Detayı — isRailway Temizliği

### 4.1 Dönüşüm Pattern'i

10 dosyada aynı dönüşüm uygulanacak:

```typescript
// KALDIRILACAK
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

// YENİ — platform-agnostic
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";
```

### 4.2 Dosya Bazlı Dönüşüm Tablosu

| # | Dosya | Eski Hardcoded URL | Yeni Env Var |
|---|-------|-------------------|-------------|
| 1 | `app/api/[...proxy]/route.ts` | `backend.railway.internal:8080` | `BACKEND_URL` |
| 2 | `app/api/copy-trade/route.ts` | `backend.railway.internal:8080` | `BACKEND_URL` |
| 3 | `app/api/cockpit/route.ts` | `backend.railway.internal:8080` + `go-engine.railway.internal:8081` | `BACKEND_URL` + `GO_ENGINE_URL` |
| 4 | `app/api/signals-v2/route.ts` | `ai-engine.railway.internal:8000` | `AI_ENGINE_URL` |
| 5 | `app/api/swarm/route.ts` | `ai-engine.railway.internal:8000` | `AI_ENGINE_URL` |
| 6 | `app/api/bot/route.ts` | `ualgotradeai.railway.internal:8000` | `AI_ENGINE_URL` |
| 7 | `app/api/smc-scanner/route.ts` | `ualgotradeai.railway.internal:8000` | `AI_ENGINE_URL` |
| 8 | `app/api/strategies/route.ts` | `ualgotradeai.railway.internal:8000` | `AI_ENGINE_URL` |
| 9 | `lib/server-plan.ts` | `backend.railway.internal:8080` | `BACKEND_URL` |
| 10 | `hooks/useWebSocket.ts` | N/A (zaten env var var) | `console.warn` ekleme |
| 11 | `Dockerfile` | `BACKEND_INTERNAL_URL` ARG | ARG kaldır, `BACKEND_URL` kullan |
| 12 | `cockpit/Dockerfile` | `NEXT_PUBLIC_GO_ENGINE_URL` ARG | ARG kaldır veya `GO_ENGINE_URL` kullan |

**Not:** `ualgotradeai.railway.internal` ve `ai-engine.railway.internal` tutarsızlığı — ikisi de `AI_ENGINE_URL` env var'a birleşecek. `resolveEngineUrl()` helper fonksiyonları kaldırılacak.

### 4.3 Hata Mesajları

```typescript
// ESKİ — Railway-specific
hint: isRailway ? "Check Railway backend service" : "Ensure backend on port 8080"

// YENİ — platform-agnostic
hint: "Ensure BACKEND_URL env var points to the correct backend endpoint"
```

### 4.4 WebSocket Warn Eklentisi

`hooks/useWebSocket.ts`'e production'da eksik env var uyarısı:

```typescript
if (typeof window !== "undefined" && !process.env.NEXT_PUBLIC_WS_URL && window.location.protocol === "https:") {
  console.warn("[useWebSocket] NEXT_PUBLIC_WS_URL not set — WebSocket will connect to frontend host, which may not be the backend.");
}
```

### 4.5 .env.example Güncellemesi

```env
# Service URLs (set in deployment platform)
BACKEND_URL=http://localhost:8080
AI_ENGINE_URL=http://localhost:8000
GO_ENGINE_URL=http://localhost:8081

# WebSocket (client-side, set when frontend != backend host)
NEXT_PUBLIC_WS_URL=
```

### 4.6 Geriye Uyumluluk

Railway'de `BACKEND_URL=http://backend.railway.internal:8080` env var'ı set edilir → kod aynı şekilde çalışmaya devam eder. Sıfır downtime.

### 4.7 PR1 Doğrulama

1. `npm run build` — sıfır hata
2. `grep -r "isRailway" frontend/` — sıfır sonuç
3. `grep -r ".railway.internal" frontend/` — sıfır sonuç
4. Mevcut E2E testler pass

## 5. PR2 Detayı — Vercel Config + Deploy

### 5.1 Yeni Dosya: `frontend/vercel.json`

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "nextjs",
  "buildCommand": "npm run build",
  "installCommand": "npm install",
  "outputDirectory": ".next",
  "regions": ["fra1"],
  "functions": {
    "app/api/**/*.ts": {
      "maxDuration": 30
    }
  },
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

**`functions.maxDuration: 30`** — Bot backtest gibi uzun işlemler için. Hobby plan max 60s, Pro plan max 300s.

### 5.2 Silinecek: `frontend/railway.toml`

Frontend artık Railway'de deploy edilmeyecek.

### 5.3 Dockerfile Temizliği

Silinmeyecek (local Docker dev + rollback için). Railway-specific ARG'lar (`BACKEND_INTERNAL_URL`) kaldırılacak — PR1'de zaten env var pattern'e geçildi.

### 5.4 CLAUDE.md Güncellemeleri (3 dosya)

1. **`u2Algo/CLAUDE.md`** — Deploy: `Railway` → `Hibrit: Frontend Vercel + Backend/AI Engine Railway`. API Route Template güncelle.
2. **`u2Algo/frontend/CLAUDE.md`** (varsa) — Deploy: Vercel
3. **`Med-UI-Tra/CLAUDE.md`** — U2Algo Stack tablosunda Deploy satırı güncelle

### 5.5 Deploy Adımları

1. `vercel login && vercel link` — projeyi bağla
2. Vercel dashboard'da env var'ları set et:
   - `BACKEND_URL` = mevcut Railway backend `*.up.railway.app` URL'i
   - `AI_ENGINE_URL` = mevcut Railway AI engine `*.up.railway.app` URL'i
   - `GO_ENGINE_URL` = mevcut Railway Go engine `*.up.railway.app` URL'i
   - `NEXT_PUBLIC_WS_URL` = `wss://<railway-backend>.up.railway.app`
3. Railway dashboard'da backend `CORS_ORIGINS` env var'ına Vercel domain ekle
4. `vercel --prod` deploy
5. Smoke test

### 5.6 PR2 Doğrulama

1. `vercel.json` geçerli JSON
2. `railway.toml` silinmiş
3. CLAUDE.md'lerde "Hibrit Vercel+Railway" güncel
4. Vercel preview deploy başarılı
5. Tüm API endpoint'ler Railway backend'e ulaşabiliyor
6. WebSocket handshake başarılı (CORS geçiyor)

## 6. CORS Stratejisi

| Bağlantı Türü | Yol | CORS Sorunu |
|---------------|-----|-------------|
| REST API (`/api/*`) | Browser → Vercel API Route → Railway Backend (server-side fetch) | YOK — proxy bypass |
| SSE (useBotEvents) | Browser → `/api/bot?action=events` → Vercel proxy → Railway | YOK — relative path |
| WebSocket (`/ws/swarm`) | Browser → doğrudan Railway backend'e | VAR — client-side |

**Çözüm:** Backend koduna dokunulmaz. Railway dashboard'da `CORS_ORIGINS` env var'ına Vercel domain eklenir.

## 7. Değişmeyen Dosyalar

- `app/api/binance/route.ts` — Binance REST proxy, isRailway yok
- `app/api/chat/route.ts` — Claude/Gemini API, isRailway yok
- `hooks/useSwarmWebSocket.ts` — useWebSocket'i sarmalıyor, kendi URL logic'i yok
- `hooks/useBotEvents.ts` — Relative path, değişiklik gerekmez
- `components/chart/useWebSocket.ts` — Direkt Binance WS, internal URL yok

## 8. Risk ve Rollback

| Risk | Olasılık | Etki | Mitigasyon |
|------|---------|------|-----------|
| Env var set edilmemiş | Düşük | Backend ulaşılamaz | `.env.example` dokümantasyonu + deploy checklist |
| CORS bloklanması | Orta | WebSocket çalışmaz | Deploy sonrası hemen smoke test |
| Vercel function timeout | Düşük | Uzun işlemler fail | `maxDuration: 30` config |
| Railway internal DNS çözümleme | N/A | N/A | Public URL kullanılıyor, internal DNS artık gerekli değil |
| Vercel cold start latency | Orta | API route'lar yavaşlar | `fra1` region (Railway EU'ya yakın) + `maxDuration: 30` |

**Rollback:** PR1 geriye uyumlu — Railway env var'ları set edilmiş olduğu sürece Railway'de çalışmaya devam eder. PR2 rollback: (1) `railway.toml` geri ekle, (2) Vercel'i deaktif et, (3) Railway backend `CORS_ORIGINS`'den Vercel domain'ini kaldır, (4) Railway frontend auto-deploy'u tekrar aktif et.
