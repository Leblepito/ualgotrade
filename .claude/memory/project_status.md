---
name: project_status
description: Railway deployment durumu, bilinen sorunlar ve aktif sprint özeti
type: project
---

# U2Algo — Proje Durumu

## Deploy Durumu (2026-04-30)

🚧 **Migration in progress: Railway → AWS EC2 + Docker Compose.** Plan: `~/.claude/plans/med-ui-tra-railway-to-aws-migration.md`. Railway hala canlı (rollback için), AWS sunucu kurulumu Faz 3'te.

| Servis | Platform | Durum |
|--------|----------|-------|
| Frontend | Railway (geçici) → AWS | ✅ Canlı (Railway), 🚧 AWS deploy hazırlık |
| Backend | Railway (geçici) → AWS | ✅ Canlı (Railway), 🚧 AWS deploy hazırlık |
| AI Engine | Railway (geçici) → AWS | ✅ Canlı (Railway), 🚧 AWS deploy hazırlık |
| Database | Railway PostgreSQL → self-hosted Docker | ✅ Canlı (Railway), 🚧 AWS migration |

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

## Inter-Service URLs (env var bazlı, deploy-yer bağımsız)

⚠️ **Eski Railway-specific isRailway pattern kaldırıldı 2026-04-30.** Yeni pattern her API route için:

```typescript
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || "http://localhost:8000";
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8080";
```

Production'da `AI_ENGINE_URL` ve `BACKEND_URL` env var'ları deploy ortamında ayarlanır (AWS Docker Compose'da Caddy reverse proxy üzerinden).
