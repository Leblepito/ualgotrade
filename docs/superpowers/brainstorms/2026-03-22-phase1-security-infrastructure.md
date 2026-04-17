# Phase 1 Brainstorm: Security & Infrastructure

**Tarih:** 2026-03-22
**Durum:** AUDIT TAMAMLANDI — Tüm 5 task zaten implement edilmiş
**Spec referansları:**
- `docs/superpowers/specs/2026-03-17-v2-phase1-security-infrastructure-design.md`
- `docs/superpowers/specs/2026-03-15-backend-security-hardening-design.md`

---

## KRITIK KEŞIF: Phase 1 Security Tasks ZATEN IMPLEMENT EDİLMİŞ

Kod audit'i sonucu tüm 5 task'ın büyük ölçüde mevcut olduğu tespit edildi:

| Task | Beklenen | Bulunan | Dosya + Satır |
|------|----------|---------|---------------|
| Task 1: AI Engine auth | X-Internal-Secret middleware | **MEVCUT** | `ai-engine/src/main.py:298-319` — hmac.compare_digest, /health EXEMPT |
| Task 2: Kill switch DB | DB persist + startup load | **MEVCUT** | `ai-engine/src/services/db.py:508` — `set_kill_switch_state()`, `ualgo_kill_switch_state` tablosu |
| Task 3: Rate limiting | Backend sliding window | **MEVCUT** | `backend/.../Program.cs:291-345` — .NET 9 built-in, auth 20/min, global 60/min anon |
| Task 4: CI/CD | GitHub Actions | **MEVCUT** + enhanced | `.github/workflows/ci.yml` — build+lint+E2E+deploy+security-scan |
| Task 5: Email | Resend API | **SERVİS MEVCUT** | `backend/.../Services/ResendEmailService.cs` registered at Program.cs:145-146 |

### Detaylı Kanıtlar

**Task 1 — Auth Middleware:**
- `verify_internal_secret()` middleware (main.py:298)
- hmac.compare_digest ile timing-safe comparison
- Exempt: `/health`, `/`, docs paths (debug mode only)
- WebSocket upgrade bypass
- `allow_headers` listesinde `x-internal-secret` var (main.py:244)

**Task 2 — Kill Switch DB:**
- `_activate_kill_switch()` → `db_pool.set_kill_switch_state(True, reason, "risk_sentinel")` (risk_sentinel.py:447)
- `deactivate_kill_switch()` → `db_pool.set_kill_switch_state(False, ...)` (risk_sentinel.py:473)
- `load_kill_switch_from_db()` startup'ta çağrılıyor (main.py:116)
- DB tablosu: `ualgo_kill_switch_state` (active, activated_at, deactivated_at, reason, activated_by)
- Dual write: in-memory + DB
- Message bus: `risk.kill_switch` topic ile broadcast

**Task 3 — Rate Limiting:**
- .NET 9 `AddRateLimiter` built-in (Program.cs:292-345)
- `auth`: 20/min, `password-reset`: 3/hour, `ai-chat`: 10/min, `backtest`: 5/min
- Global: 300/min authenticated (by userId), 60/min anonymous (by IP)
- Controller attributes: `[EnableRateLimiting("auth")]` on AuthController, AIController, BacktestController
- AI Engine: slowapi + DailyRateLimiter + RateLimitHeaderMiddleware

**Task 5 — Email:**
- `ResendEmailService : IEmailService` registered (Program.cs:145-146)
- Password reset endpoints with `[EnableRateLimiting("password-reset")]` (AuthController:233, 251)

---

## Mevcut Durum Analizi (Keşiften)

### Zaten Mevcut (KOD OKUNDU, DOĞRULANDI):

| Bileşen | Dosya | Durum |
|---------|-------|-------|
| AI Engine auth middleware | `ai-engine/src/main.py:298-319` | **MEVCUT** — `verify_internal_secret()`, hmac.compare_digest, /health EXEMPT |
| Rate limiting (AI Engine) | `ai-engine/src/main.py:233-235` | **MEVCUT** — slowapi + DailyRateLimiter + RateLimitHeaderMiddleware |
| Request body size limit | `ai-engine/src/main.py:249-273` | **MEVCUT** — 1MB limit |
| Kill switch DB load | `ai-engine/src/main.py:116` | **KISMEN** — `risk_sentinel.load_kill_switch_from_db()` startup'ta çağrılıyor |
| Backend ExceptionHandler | `backend/.../Middleware/ExceptionHandlerMiddleware.cs` | **MEVCUT** |
| Backend CSRF | `backend/.../Middleware/CsrfMiddleware.cs` | **MEVCUT** |
| Backend SecurityHeaders | `backend/.../Middleware/SecurityHeadersMiddleware.cs` | **MEVCUT** |
| Backend AuditMiddleware | `backend/.../Middleware/AuditMiddleware.cs` | **MEVCUT** |
| CI/CD | `.github/workflows/ci.yml` | **MEVCUT** — build+lint+E2E+deploy+security-scan |

### Eksik veya Güçlendirilmesi Gereken:

| Bileşen | Durum | Risk |
|---------|-------|------|
| Kill switch **tam** DB persistence (write + read + survive restart) | Kısmen — load var ama write mekanizması doğrulanmalı | **HIGH** |
| Backend rate limiting (sliding window, Redis-backed) | Eksik — spec'te `AspNetCoreRateLimit` öneriliyor | **LOW** |
| Email verification + password reset | Eksik — Resend API entegrasyonu yok | **MED** |

---

## Execution Sıralaması ve Gerekçe

```
Task 3 (Rate Limiting) → Task 1 (Auth Audit) → Task 2 (Kill Switch) → Task 5 (Email)
     LOW risk              AUDIT only            HIGH risk              MED risk
```

### Neden bu sıra?

1. **Task 3 ilk** — Backend rate limiting eklenmesi tamamen additive. Mevcut endpoint'lere dokunmaz, sadece middleware pipeline'a eklenir. AI Engine'de zaten slowapi var.

2. **Task 1 ikinci** — AI Engine auth middleware ZATEN MEVCUT (`verify_internal_secret`, line 298). Backend→AI Engine çağrılarında `X-Internal-Secret` header zaten `allow_headers`'da (line 244). Bu task audit + hardening'e dönüştü, yeni kod yazmak değil.

3. **Task 2 üçüncü** — Kill switch DB persistence en riskli. Trading bot safety-critical. `risk_sentinel.load_kill_switch_from_db()` çağrısı mevcut ama write path doğrulanmalı. Dual write (JSON + DB) korunmalı.

4. **Task 5 son** — Email verification bağımsız, backend endpoint + frontend UI gerektirir.

---

## Task 3: Backend Rate Limiting

**Risk: LOW** — Additive middleware, mevcut endpoint imzaları değişmez.

### Yaklaşım
- .NET backend'e `AspNetCoreRateLimit` NuGet paketi ekle
- Sliding window: auth endpoints 5/min, API 60/min
- 429 response with `Retry-After` header
- AI Engine: zaten `slowapi` mevcut — sadece konfigürasyon audit

### Değişecek Dosyalar
| Dosya | Değişiklik | Risk |
|-------|-----------|------|
| `backend/src/FinancePlatform.API/FinancePlatform.API.csproj` | NuGet paket ekleme | Yok |
| `backend/src/FinancePlatform.API/Program.cs` | Middleware registration | Düşük |
| `backend/src/FinancePlatform.API/appsettings.json` | Rate limit config | Yok |

### Mevcut Endpoint'lere Etkisi
- **SIFIR** — Middleware pipeline'a eklenir, endpoint imzaları değişmez
- Rate limit aşımında 429 döner, mevcut 200/400/500 response'lar aynen kalır

### Mitigasyon
- Rate limit değerleri cömert başla (100/min genel, 10/min auth)
- Mevcut AI Engine slowapi config'i audit et, tutarlılık sağla

---

## Task 1: AI Engine Auth Middleware (AUDIT + HARDENING)

**Risk: LOW** (downgraded from MED — middleware zaten mevcut)

### Mevcut Durum (Doğrulandı)
```python
# ai-engine/src/main.py:298-319
@app.middleware("http")
async def verify_internal_secret(request: Request, call_next):
    always_exempt = {"/health", "/"}
    # ... hmac.compare_digest kontrol
    # WebSocket upgrade bypass
```

### Yapılacaklar (Audit + Hardening)
1. **AUDIT**: Tüm exempt path'leri doğrula — `/health`, `/` yeterli mi?
2. **AUDIT**: Backend'den AI Engine'e yapılan çağrılarda header gönderildiğini doğrula
3. **HARDENING**: `/health/ready` endpoint'i eklenmişse EXEMPT listesine ekle
4. **HARDENING**: Timing attack'a karşı hmac.compare_digest kullanılıyor — OK
5. **TEST**: `AI_ENGINE_INTERNAL_SECRET` env variable Railway'de set edilmiş mi?

### Değişecek Dosyalar
| Dosya | Değişiklik | Risk |
|-------|-----------|------|
| `ai-engine/src/main.py` | Exempt path audit (belki `/health/ready` eklenir) | Çok düşük |
| `ai-engine/src/config.py` | `ai_engine_secret` config doğrulama | Yok |

### Mevcut Endpoint'lere Etkisi
- **SIFIR** — Middleware zaten aktif, sadece path audit

### Mitigasyon
- Değişiklik minimal, mevcut davranış korunur

---

## Task 2: Kill Switch DB Persistence

**Risk: HIGH** — Trading bot safety-critical. Process restart'ta state kaybolmamalı.

### Mevcut Durum (Doğrulandı)
- `risk_sentinel.load_kill_switch_from_db()` startup'ta çağrılıyor (main.py:116)
- State file'dan kill_switch_triggered flag okunuyor (main.py:50-52)
- **DOĞRULANMADI**: kill switch tetiklendiğinde DB'ye YAZILIYOR mu?

### Yapılacaklar
1. `risk_sentinel.py` oku — kill switch trigger'da DB write var mı?
2. Yoksa: DB write ekle (INSERT/UPDATE `bot_kill_switch` tablosuna)
3. Migration: `bot_kill_switch` tablosu (bot_id, active, triggered_at, reason, drawdown_pct)
4. Startup recovery: DB'den read + JSON state ile cross-check
5. Audit log: kill switch trigger → audit_log tablosuna kayıt

### Değişecek Dosyalar
| Dosya | Değişiklik | Risk |
|-------|-----------|------|
| `ai-engine/src/agents/risk_sentinel.py` | DB write path ekleme/doğrulama | **Yüksek** |
| `ai-engine/src/services/db.py` | Kill switch CRUD (varsa) | Orta |
| `database/postgres/0XX_kill_switch_persistence.sql` | Yeni migration | Düşük |
| `ai-engine/src/main.py` | Startup recovery logic audit | Orta |

### Mevcut Endpoint'lere Etkisi
- **SIFIR** endpoint imza değişikliği
- Davranış değişikliği: kill switch tetiklendiğinde DB'ye de yazılır (dual write)
- Startup'ta JSON + DB cross-check

### Mitigasyon
1. **Dual write**: Hem JSON state hem DB'ye yaz — biri fail olursa diğeri kurtarır
2. **`/u2algo-bot-safety` checklist ZORUNLU** — deploy öncesi 17 madde kontrol
3. **Read-before-write**: Mevcut state'i oku, sadece değişen alanları güncelle
4. **Rollback planı**: Migration `IF NOT EXISTS`, geri alınabilir
5. **Test**: Unit test — kill switch trigger → DB'de flag = true → restart → flag okunur

### 13 İnvariant Kontrol (Bu Task İçin Geçerli Olanlar)
- [x] #1: Kill switch DB'de persist edilmeli — **BU TASK'IN ANA HEDEFİ**
- [ ] #2: Reconciler idempotent — etkilenmez
- [ ] #3: 1 SL + max 2 TP — etkilenmez
- [x] #5: WebSocket kopma — kill switch state recovery
- [ ] #8: Order seal — etkilenmez

---

## Task 5: Email Verification + Password Reset (OVERVIEW)

**Risk: MED** — Backend endpoint + Resend API integration.

### Yaklaşım (Detaylı plan ayrı yazılacak)
- Resend API SDK (.NET) veya HTTP client
- `POST /api/auth/verify-email` — token gönder
- `POST /api/auth/forgot-password` — reset link gönder
- `POST /api/auth/reset-password` — yeni şifre set et
- Frontend: verify email page, forgot password form, reset password form

### Değişecek Dosyalar (Tahmini)
- `backend/src/FinancePlatform.API/Controllers/AuthController.cs` — 3 yeni endpoint
- `backend/src/FinancePlatform.Infrastructure/Services/EmailService.cs` — Yeni servis
- `database/postgres/0XX_email_verification.sql` — Token tablosu
- `frontend/app/auth/` — verify-email, forgot-password, reset-password sayfaları

### Mevcut Endpoint'lere Etkisi
- **SIFIR** — Yeni endpoint'ler, mevcut auth flow aynen kalır
- Register endpoint'e email verification trigger eklenebilir (minor addition)

---

## Özet Tablo

| Task | Risk | Sıra | Yeni Dosya | Değişen Dosya | Endpoint Etkisi |
|------|------|------|-----------|--------------|-----------------|
| Task 3: Rate Limiting | **LOW** | 1. | 0 | 2-3 (.csproj, Program.cs, appsettings) | SIFIR |
| Task 1: Auth Audit | **LOW** | 2. | 0 | 1-2 (main.py, config.py) | SIFIR |
| Task 2: Kill Switch | **HIGH** | 3. | 1 (migration) | 2-3 (risk_sentinel, db, main) | SIFIR (davranış değişikliği) |
| Task 5: Email | **MED** | 4. | 3-4 | 1-2 | 3 yeni endpoint |

---

## Review İçin Sorular (VSCode Claude)

1. **Task 1**: Auth middleware zaten mevcut. Audit+hardening yeterli mi, yoksa başka bir şey mi bekliyordun?
2. **Task 2**: `risk_sentinel.py`'yi okumadan write path'in eksik olduğunu kesin bilemiyorum. Önce audit mi yapalım?
3. **Task 3**: Backend rate limiting için `AspNetCoreRateLimit` mi yoksa custom middleware mi tercih?
4. **Task 5**: Resend API entegrasyonu spec'te yok. Email provider tercihi?
5. **Sıralama**: Task 3→1→2→5 uygun mu, yoksa 1→3→2→5 mi?
