---
name: project_status
description: Railway deployment durumu, bilinen sorunlar ve aktif sprint özeti
type: project
---

# U2Algo — Proje Durumu

## Deploy Durumu (2026-04-15)

| Servis | Platform | URL Pattern | Durum |
|--------|----------|-------------|-------|
| Frontend | Railway | `frontend.railway.internal:3000` | ✅ Canlı |
| Backend | Railway | `backend.railway.internal:8080` | ✅ Canlı |
| AI Engine | Railway | `ai-engine.railway.internal:8000` | ✅ Canlı |
| Database | Railway PostgreSQL | managed | ✅ Canlı |

## Son Tamamlanan
- ✅ npm audit 0 vuln (Next.js 16.2.3, picomatch fix) — commit 7ef0cd3
- ✅ CI test failures düzeltildi (security health 503 mock + TradingHub i18n) — commit 3d92101
- ✅ Railway CI service alignment — commit 6958874
- ✅ Superpowers pattern entegrasyonu (fetchWithRetry, memory sistemi)

## Bilinen Sorunlar
- Backtesting CPU spike — AI Engine'de arq job queue var ama backtest isolated değil
- SSE (EventSource) `/api/bot?action=events` — Railway proxy timeout sorunu olabilir

## Çözülmüş Sorunlar
- ~~Binance WS kopunca fiyatlar donuyor~~ — exponential backoff, stale detection
- ~~isPro sadece frontend'de kontrol~~ — TradeSetupController [Authorize] + AlertController plan limiti
- ~~Railway cold start timeout~~ — AbortSignal.timeout() her route'da
- ~~.toFixed() undefined crash~~ — 26 component'te null-safe guard
- ~~Rate limit storm auth loop~~ — düzeltildi
- ~~Binance 451 geo-block~~ — testnet URL fallback

## Database: 64 Migration
Migration'lar sıralı — yeni migration eklerken 065'ten başla.
**Why:** 64 migration zaten var, sıra kırılmamalı.

## Railway Environment Detection (her API route'da zorunlu)
```typescript
const isRailway = !!(process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID);
const AI_ENGINE_URL = process.env.AI_ENGINE_URL ||
  (isRailway ? "http://ai-engine.railway.internal:8000" : "http://localhost:8000");
const BACKEND_URL = process.env.BACKEND_URL ||
  (isRailway ? "http://backend.railway.internal:8080" : "http://localhost:8080");
```
