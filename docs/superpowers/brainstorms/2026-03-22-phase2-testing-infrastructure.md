# Phase 2 Brainstorm: Testing Infrastructure

**Tarih:** 2026-03-22
**Durum:** Review bekliyor (VSCode Claude)
**Spec:** `docs/superpowers/specs/2026-03-13-backend-testing-infra-design.md`
**Plan:** `docs/superpowers/plans/2026-03-13-backend-testing-infra.md`

---

## Mevcut Durum Audit (Kod taranarak doğrulandı)

### Backend (.NET xUnit) — 26 test dosyası

| Kategori | Dosya Sayısı | Kapsam |
|----------|-------------|--------|
| Auth | 4 | Cookie auth, refresh token, 2FA, password validation |
| Controllers | 4 | Account, Admin, Auth, Stripe |
| Middleware | 4 | CSRF, ExceptionHandler, SecurityHeaders (x2) |
| Security | 1 | EncryptionService (AES-256-GCM) |
| Services | 6 | AlertBg, BotBet, FundingRate, PredictionSettlement, Stripe, Wallet |
| Validators | 3 | BacktestRequest, Game, SignUp |

**Framework:** xUnit 2.9.3 + FluentAssertions 8.0.1 + Moq 4.20.72 + coverlet
**Durum:** KAPSAMLI — Auth, middleware, services, validators iyi kapsanmış

### AI Engine (pytest) — 40 test dosyası

| Kategori | Dosya Sayısı | Kapsam |
|----------|-------------|--------|
| Root level | 26 | Trading core, risk mgmt, signals, admin, DB, security |
| indicators/ | 3 | Market regime, range confluence, wave quality |
| services/ | 6 | Hedge bot, range detection, smart TP, shared wallet, backtest |
| services/bot/ | 1 | Setup grading |
| agents/ | 1 | Hedge conflict |
| core/ | 2 | Message bus cross, portfolio risk |
| integration/ | 1 | Cooperative autonomy |

**Framework:** pytest 8.0+ + pytest-asyncio 0.24+ + httpx
**Fixtures:** conftest.py (mock_db, real_bus, test_client)
**Durum:** EN KAPSAMLI — Trading logic, hedge, reconciliation, order seal, signals tamamen kapsanmış

### Frontend Unit (Jest) — SADECE 3 dosya

| Dosya | Kapsam |
|-------|--------|
| `__tests__/components/ui/Button.test.tsx` | 8 test — variants, click, disabled, loading, icon |
| `__tests__/components/ui/Badge.test.tsx` | Badge component |
| `__tests__/lib/publicEnv.test.ts` | apiBaseUrl, requirePublicEnv |

**Framework:** Jest 30.3.0 + @testing-library/react 16.3.2
**Durum:** KRİTİK EKSİK — Tüm React app'ten sadece 3 test dosyası

### E2E (Playwright) — 9 spec dosyası + 1 fixture

| Dosya | Kapsam |
|-------|--------|
| auth.spec.ts | Signup, login, session |
| navigation.spec.ts | Routing |
| bot.spec.ts | Bot page loads, no stack traces, no API URL leakage |
| trading.spec.ts | Trading UI |
| websocket.spec.ts | Real-time WS |
| security.spec.ts | CSRF, CSP, auth checks |
| mobile.spec.ts | iPhone 14 responsive |
| leakage.spec.ts | Sensitive data leakage |
| admin.spec.ts | Admin panel |

**Framework:** Playwright 1.58.2 — Chromium + Mobile iPhone 14
**Durum:** İYİ — Güvenlik odaklı, mobile kapsamlı. Trading workflow'ları eksik.

### Office (Vitest) — 4 dosya

| Dosya | Kapsam |
|-------|--------|
| orchestrator.test.ts | Agent orchestration |
| parallel.test.ts | Parallel execution |
| state.test.ts | OfficeState persistence |

---

## Spec ile Karşılaştırma

Spec 42 test hedefliyordu (27 Python + 15 C#). Mevcut durum:

| Alan | Spec Hedefi | Mevcut | Fark |
|------|------------|--------|------|
| AI Engine pytest | 27 test (5 dosya) | **40 dosya** (yüzlerce test) | AŞILDI |
| Backend xUnit | 15 test (3 dosya) | **26 dosya** | AŞILDI |
| Frontend unit | Spec'te yok | 3 dosya | KRİTİK EKSİK |
| E2E | Spec'te yok | 9 dosya | İYİ |

**Sonuç:** Spec'in hedefleri zaten aşılmış. Asıl eksik frontend unit test'leri.

---

## Gerçek Eksikler (Öncelik Sırasıyla)

### 1. Frontend Unit Tests — KRİTİK (P0)

Sadece 3 dosya var. Eksik alanlar:
- **Sayfalar:** Bot dashboard, trading, education, marketplace, pricing — HİÇBİRİ test yok
- **Hook'lar:** useUser, useWebSocket, useBotEvents, useI18n — HİÇBİRİ test yok
- **Form'lar:** Auth form, strategy builder, backtest settings — HİÇBİRİ test yok
- **API client:** lib/auth.ts, lib/api.ts — HİÇBİRİ test yok
- **i18n:** Translation key completeness — HİÇBİRİ test yok

**Öneri:** En kritik 10 component/hook için test yaz:
1. `useUser` hook (auth state management)
2. `useI18n` hook (dil seçimi, t() fonksiyonu)
3. `lib/auth.ts` (getMe, login, register, token refresh)
4. `SymbolSelector` component (arama, seçim)
5. `FinancialChart` component (render, indicator overlay)
6. `ExpertChat` component (mesaj gönderimi, AI response)
7. `BacktestSettings` component (form validation)
8. `Navbar` component (nav items, mobile menu)
9. `Footer` component (links, i18n)
10. `CookieConsent` component (accept/decline, localStorage)

### 2. E2E Coverage Genişletme — ORTA (P1)

Mevcut 9 spec güvenlik odaklı. Eksik:
- Strategy creation flow (prompt → AI code → save)
- Backtest execution flow (config → run → results)
- Education/school flow (lesson view, quiz)
- Prediction arena flow (bet → settle)
- Bot deploy flow (config → start → monitor)

**Öneri:** 5 yeni E2E spec:
1. `strategy.spec.ts` — Create, edit, delete strategy
2. `backtest.spec.ts` — Run backtest, view results
3. `education.spec.ts` — Navigate school, play game
4. `prediction.spec.ts` — Place prediction, check result
5. `settings.spec.ts` — Change language, update profile

### 3. Backend Integration Tests — DÜŞÜK (P2)

Mevcut xUnit testleri unit test ağırlıklı. Eksik:
- DB migration test (run all migrations on fresh DB)
- Controller integration test (full pipeline with real DI)
- Payment webhook idempotency test

### 4. Test Coverage Reporting — DÜŞÜK (P2)

- coverlet mevcut ama CI'da coverage raporu yok
- CI'a coverage threshold eklenebilir (min %60)

---

## Önerilen Execution Planı

```
Chunk 1 (P0): Frontend Unit Tests — 10 test dosyası
  Hook tests: useUser, useI18n (2 dosya)
  Lib tests: auth.ts (1 dosya)
  Component tests: 7 kritik component (7 dosya)

Chunk 2 (P1): E2E Coverage — 5 yeni spec
  strategy, backtest, education, prediction, settings

Chunk 3 (P2): CI Coverage — config güncellemesi
  coverlet threshold, CI rapor, badge
```

**Tahmini süre:** Chunk 1: 2-3 saat, Chunk 2: 1-2 saat, Chunk 3: 30 dakika

---

## Review İçin Sorular (VSCode Claude)

1. Frontend unit test'ler için Jest (mevcut) mi yoksa Vitest'e geçiş mi?
2. 10 component listesi doğru mu, yoksa öncelik değişikliği var mı?
3. E2E spec'lerde mock API mi kullanılacak yoksa real backend'e mi bağlanacak?
4. Coverage threshold ne olmalı? %60 yeterli mi?
5. Chunk 1-2-3 sıralama uygun mu?
