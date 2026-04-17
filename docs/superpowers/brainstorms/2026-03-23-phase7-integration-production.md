# Phase 7 Brainstorm: Integration & Production

**Tarih:** 2026-03-23
**Durum:** Review bekliyor (VSCode Claude)
**Roadmap:** `docs/superpowers/plans/2026-03-22-full-platform-roadmap.md` (Phase 7)

---

## Audit Sonucu: 10 Alan, 8 DONE / 2 PARTIAL

| # | Alan | Durum | Kanıt |
|---|------|-------|-------|
| 1 | SSO / Shared Auth | **DONE** | httpOnly cookies, `useUser` hook, education/games frontend içinde (ayrı app değil) |
| 2 | U2Coin Sync | **DONE** | `WalletService.cs` + `shared_wallet.py` + DB-backed + `useCoinBalance.ts` |
| 3 | Notification System | **PARTIAL** | Telegram ✅ Discord ✅ Email alert ❌ (ResendEmailService stubbed, kill switch email yok) |
| 4 | COWORK Bridge | **DONE** | 7 topic event stream, `cowork_bridge.py`, enabled by default |
| 5 | Sentry Error Tracking | **DONE** | Backend + AI Engine + Frontend all configured, 20% prod sample |
| 6 | Lighthouse/Performance | **DONE** | WebP/AVIF images, standalone output, HSTS, CSP, bundle analyzer |
| 7 | E2E Regression | **DONE** | 14 Playwright specs, CI integrated (`test-e2e` job in ci.yml) |
| 8 | DNS/SSL | **DONE** | u2algo.com + ualgotrade.com, www→non-www redirect, Railway auto-SSL |
| 9 | Newsletter Backend | **PARTIAL** | Frontend proxy var, backend endpoint/controller YOK, DB tablosu YOK |
| 10 | DB Migrations | **DONE** | 50 migration, tüm feature'lar kapsanmış |

---

## Detaylı Kanıtlar

### 1. SSO — DONE
- Tüm education/school/games sayfaları `frontend/app/education/` altında — ayrı servis DEĞİL
- `useUser()` hook tüm sayfalarda paylaşılıyor
- httpOnly cookie backend tarafından yönetiliyor
- SSO "problemi" yok çünkü tek Next.js app

### 2. U2Coin Sync — DONE
- Backend: `WalletService.cs` — PostgreSQL `u2coin_balances` + `u2coin_transactions`
- AI Engine: `shared_wallet.py` — Singleton, EW-SMC ve Hedge bot arasında sync
- Frontend: `hooks/useCoinBalance.ts` — Wallet UI
- Migration: `024_u2coin_wallet.sql`, `047_education_hub.sql`

### 3. Notifications — PARTIAL
**Mevcut:**
- `ai-engine/src/services/notification_service.py` — Unified dispatcher, 7 event type
- `ai-engine/src/services/telegram_notifier.py` — HTML formatting, Turkish/English
- `ai-engine/src/services/discord_notifier.py` — Webhook notifier
- `ai-engine/src/services/bot/notifier.py` — Trade execution alerts
- DB: `048_notification_preferences_full.sql` — telegram_chat_id, discord_webhook_url, email_notifications flag

**Eksik:**
- Kill switch email alert — `ResendEmailService` sadece verify + reset yapıyor
- Backend'den AI Engine'e email trigger yok

### 4. COWORK Bridge — DONE
- `cowork_bridge.py` — 7 topic subscribe (position_opened/closed, tp1_hit, hedge, EW wave)
- HTTP POST to `localhost:8888/api/external/event`
- `cowork_bridge_enabled: bool = True` — default aktif

### 5. Sentry — DONE
- Backend: `Sentry.AspNetCore` + `Sentry.Serilog`, 20% sample prod
- AI Engine: `sentry-sdk[fastapi]` via `observability.py`
- Frontend: `@sentry/nextjs`, CSP whitelist, edge config

### 6. Performance — DONE
- Image formats: WebP + AVIF
- Standalone output for Railway
- Font: Inter + JetBrains Mono + Outfit (preload)
- Bundle analyzer available (`ANALYZE=true`)
- Security headers: HSTS, CSP, X-Frame-Options

### 7. E2E — DONE (14 specs)
- CI'da `test-e2e` job: Playwright Chromium, artifact upload
- 14 spec: auth, navigation, bot, trading, websocket, security, mobile, leakage, admin, strategy, backtest, education, prediction, settings

### 8. DNS/SSL — DONE
- `u2algo.com` primary, `ualgotrade.com` secondary
- www → non-www permanent redirect
- HSTS: `max-age=31536000; includeSubDomains`
- Railway auto-provisions SSL

### 9. Newsletter Backend — PARTIAL
**Mevcut:** Frontend route (`/api/newsletter/subscribe`) — email validation, rate limiting, CORS, proxy to backend
**Eksik:** Backend'de `NewsletterController` yok, `newsletter_subscribers` DB tablosu yok

### 10. DB Migrations — DONE (50 total)
Son migration'lar: `050_performance_indexes.sql`, `049_bot_deploy_tables.sql`, `048_notification_preferences_full.sql`

---

## Gerçek Eksikler

### 1. Newsletter Backend — P1

**Problem:** Frontend proxy hazır ama backend'de alıcı endpoint yok.
**Gerekli:**
- `backend/.../Controllers/NewsletterController.cs` — `POST /api/newsletter/subscribe`
- `database/postgres/051_newsletter_subscribers.sql` — email, locale, subscribed_at, unsubscribed_at
- Backend'de duplicate email kontrolü (409 response)

**Risk:** MED — Backend değişikliği. Ama sadece yeni controller, mevcut koda dokunmuyor.
**Not:** Bu backend değişikliği — CLAUDE.md kuralı gereği onay gerekiyor.

### 2. Kill Switch Email Alert — P2

**Problem:** Kill switch tetiklendiğinde Telegram + Discord bildirim gidiyor ama email gitmiyor.
**Gerekli:**
- `IEmailService`'e `SendKillSwitchAlertAsync()` method ekle
- `notification_service.py`'de email trigger ekle
- HTML template

**Risk:** LOW — Additive, mevcut flow'u değiştirmez
**Not:** Backend + AI Engine değişikliği — onay gerekiyor.

### 3. Walk-Forward Backtest (Phase 4'ten defer) — P2

**Problem:** Backtest engine synthetic OHLCV kullanıyor. Real data 70/30 split yok.
**Tavsiye:** Production hardening olarak bırakıldı. Nice-to-have.

---

## Phase 7 Roadmap Task'ları vs Gerçek Durum

| # | Task | Durum |
|---|------|-------|
| 1 | SSO across services | **DONE** — Tek app, shared auth |
| 2 | U2Coin sync | **DONE** — WalletService + SharedWallet |
| 3 | Notification unification | **PARTIAL** — Telegram+Discord done, email alert eksik |
| 4 | COWORK bridge | **DONE** — 7 event stream |
| 5 | Lighthouse audit | **DONE** — WebP/AVIF, HSTS, standalone |
| 6 | Sentry tracking | **DONE** — 3 service configured |
| 7 | E2E regression | **DONE** — 14 Playwright specs + CI |
| 8 | Load testing (k6) | **MISSING** — Hiç yok |
| 9 | Security audit (OWASP) | **DONE** — CSP, CSRF, XSS protection, rate limiting, encryption |
| 10 | DNS + SSL | **DONE** — Auto-provision, HSTS |

### Ek eksik: Load testing (k6)
k6 load test script'leri yazılmamış. 1000 concurrent user testi yok. Bu production hardening için önemli ama "must have" değil.

---

## Önerilen Execution Planı

```
Chunk 1 (P1): Newsletter Backend
  - 051_newsletter_subscribers.sql migration
  - NewsletterController.cs (POST /api/newsletter/subscribe)
  - Duplicate email check (409)

Chunk 2 (P2 — opsiyonel): Kill Switch Email Alert
  - IEmailService.SendKillSwitchAlertAsync()
  - notification_service.py email trigger

Chunk 3 (P2 — opsiyonel): k6 Load Test Script
  - k6 script for auth + indicators + signals endpoints
  - 100/500/1000 concurrent users
```

**Minimum viable:** Sadece Chunk 1 (newsletter) = Phase 7 DONE
**Full scope:** Chunk 1 + 2 + 3

---

## GYA Full Platform Kalite Kontrol

### Build Status
- Frontend: `next build` → Compiled successfully (son kontrol)
- Backend: `dotnet build` → Production'da çalışıyor (Railway)
- AI Engine: `uvicorn` → Production'da çalışıyor (Railway)

### Test Status
- Frontend Jest: 17 suite, 145 test, ALL PASS
- Frontend E2E: 14 Playwright specs, CI integrated
- Backend xUnit: 26 test dosyası
- AI Engine pytest: 40 test dosyası

### Security Status
- Auth: httpOnly cookies + 2FA + backup codes
- CSRF: Double Submit Cookie
- CSP: Nonce-based (GA4, Clarity, Stripe, Sentry whitelisted)
- Encryption: AES-256-GCM for sensitive data
- Rate limiting: .NET 9 built-in + slowapi
- Secret scanning: CI security-scan job

### 13 Bot Invariants: 13/13 PASS (Phase 4'te doğrulandı)

### Design System: CSS variables (30+ token) + 25 shadcn/ui components

---

## Review İçin Sorular (VSCode Claude)

1. **Newsletter backend:** Backend controller eklemek için onay veriyor musun? (CLAUDE.md kuralı)
2. **Kill switch email:** AI Engine + backend değişikliği — onay?
3. **k6 load test:** Yazılsın mı yoksa Phase 7 scope'undan çıkarılsın mı?
4. **Phase 7 minimum scope:** Sadece newsletter = DONE mi, yoksa email alert da zorunlu mu?
5. **Roadmap güncelleme:** Tüm phase'ler DONE — final roadmap commit yapılsın mı?
