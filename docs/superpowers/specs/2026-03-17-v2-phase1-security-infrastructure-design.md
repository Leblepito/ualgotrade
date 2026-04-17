# u2Algo v2 — Faz 1: Güvenlik & Altyapı & Observability

**Tarih:** 2026-03-17
**Durum:** Onaylandı
**Yaklaşım:** Katmanlı Entegrasyon (her modül güvenlik + observability birlikte)

## Bağlam

u2Algo, AI-powered algorithmic trading platformu. .NET 9 backend, Next.js 16 frontend, Python FastAPI AI engine. Birkaç beta kullanıcı Railway'de production'da. Güvenlik audit'i kritik eksikleri ortaya çıkardı: localStorage'da access token, CSRF koruması yok, 2FA yok, audit logging yok, observability yetersiz.

Bu spec, v2 yükseltmesinin ilk fazını tanımlar: platformun güvenlik ve altyapı temelini sağlamlaştırma.

## v2 Roadmap Genel Bakış

| Faz | Kapsam | Durum |
|-----|--------|-------|
| **1. Güvenlik & Altyapı** | Bu spec | Aktif |
| 2. UI/UX Overhaul | Dashboard yeniden tasarım, design system | Beklemede |
| 3. Advanced Trading + AI Swarm v2 | Manual trading, yeni agentlar | Beklemede |
| 4. Marketplace + Social + Education | Monetizasyon, copy-trade, gamification | Beklemede |

## Mimari Kararlar

- **Yaklaşım:** Katmanlı Entegrasyon — her modül hem güvenlik hem observability ile birlikte yapılır
- **Vault:** Railway-native env encryption yeterli (beta aşaması). Application-level AES-256-GCM ek katman
- **CSRF pattern:** Double Submit Cookie (basit, stateless)
- **CSP:** Nonce-based (unsafe-inline kaldırılır)
- **2FA:** TOTP (Google Authenticator / Authy uyumlu) + backup codes
- **Audit:** DB-backed audit log, 90 gün retention, monthly partition
- **RBAC:** Subscription tier'dan derive edilen permission sistemi (ayrı permission tablosu yok)

---

## Modül 1: Temel Altyapı (Sentry + Structured Logging + Health Checks)

### 1.1 Structured Logging

**Backend (.NET):**
- Serilog entegrasyonu — JSON formatında structured log
- Paketler: `Serilog.AspNetCore`, `Serilog.Sinks.Console`, `Serilog.Sinks.File`
- Enricher'lar: RequestId, UserId, CorrelationId, MachineName
- Sensitive data maskeleme: password, token, apiKey alanları `***` ile
- Log seviyeleri: Error → Sentry, Warning → dosya, Info → console
- Rolling file: günlük, 7 gün retention

**AI Engine (Python):**
- `structlog` paketi — JSON formatter
- RequestId propagation (backend → AI engine arası)
- Binance API key'ler loglardan maskeleme
- Mevcut `logging` çağrıları `structlog` ile sarılır

**Frontend (Next.js):**
- Client-side Error Boundary → Sentry'ye otomatik raporlama
- Console.error override yok, sadece Sentry SDK

### 1.2 Error Tracking (Sentry)

**Backend:**
- `Sentry.AspNetCore` NuGet paketi
- `ExceptionHandlerMiddleware` entegrasyonu
- Environment tag: production / staging / dev
- User context: userId, email (PII scrubbing aktif)
- Transaction tracing: API endpoint performance izleme
- Release tracking: deploy bilgisi Sentry'ye gönderilir

**AI Engine:**
- `sentry-sdk[fastapi]` pip paketi
- FastAPI middleware olarak eklenir
- Bot trade hataları, WebSocket disconnect, Binance API hataları kategorize edilir
- Agent cycle hataları ayrı tag ile

**Frontend:**
- `@sentry/nextjs` npm paketi
- Client + server side error capturing
- Source map upload (production build)
- React Error Boundary entegrasyonu

### 1.3 Health Checks

**Backend:**
- `AspNetCore.HealthChecks.NpgSql` paketi
- `/health/live` — basit liveness probe (public, minimal bilgi: `{"status":"healthy"}`)
- `/health/ready` — readiness: DB bağlantısı, Sentry bağlantısı (admin auth gerekli)
- `/health/startup` — container startup probe
- Mevcut `/health` → `/health/live`'a redirect

**AI Engine:**
- `/health` — liveness (public)
- `/health/ready` — DB + Binance WS bağlantı durumu (admin auth)

### 1.4 Temel Metrics

**Backend:**
- `prometheus-net.AspNetCore` NuGet paketi
- Metrikler: HTTP request count, latency histogram (p50/p95/p99), error rate by endpoint
- `/metrics` endpoint — internal only, admin auth required

**AI Engine:**
- `prometheus-fastapi-instrumentator` pip paketi
- Metrikler: agent cycle time, signal count, consensus results, WS uptime
- `/metrics` endpoint — admin auth required

---

## Modül 2: Auth Hardening (Token Güvenliği + CSP + CSRF)

### 2.1 Token Güvenliği — localStorage → httpOnly Cookie

**Değişiklik:**
- Access token → httpOnly, Secure, SameSite=Strict cookie
  - Path: `/api`
  - Max-Age: 900 (15 dakika)
- Refresh token → SameSite=None → **SameSite=Strict** olarak güncellenir
- Frontend `auth.ts` (yüksek etkili refactor):
  - `localStorage` get/set kaldırılır
  - `getAccessToken()`, `getJson()`, `postJsonAuth()`, `patchJson()`, `getMe()`, `postAuthed()` — tüm `Authorization: Bearer` header ekleme mantığı kaldırılır
  - Token otomatik cookie'den gider, header'a manuel ekleme yok
  - `credentials: "include"` korunur
  - Retry logic (`getMe`, `postAuthed`) cookie-based akışa uyarlanır
- Auth endpoint'ler:
  - `/api/auth/signin` response body'den token kaldırılır
  - Set-Cookie header ile access + refresh token set edilir
- Logout: Cookie clear (`Set-Cookie: Max-Age=0`) + server-side session invalidation

### 2.2 CSRF Koruması

**Pattern:** Double Submit Cookie

**Akış:**
1. Login'de backend `X-CSRF-Token` değeri üretir (crypto-random, 32 byte hex)
2. Non-httpOnly, Secure, SameSite=Strict, Path=/ cookie olarak set edilir (frontend JS'in okuması gerekir)
3. Frontend her POST/PUT/DELETE request'te cookie'den okuyup `X-CSRF-Token` header'ına koyar
4. Backend `CsrfMiddleware`: cookie değeri ile header değerini karşılaştırır
5. Eşleşmezse → 403 Forbidden
6. GET/HEAD/OPTIONS → exempt

**Backend implementasyon:**
- `CsrfMiddleware` → `Program.cs`'e eklenir
- CSRF token üretimi: `RandomNumberGenerator.GetBytes(32)` → hex string

### 2.3 CSP Hardening

**Değişiklik:** `unsafe-inline` kaldırılır → nonce-based CSP

**Direktifler:**
```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'nonce-{random}';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: https:;
  connect-src 'self' wss: https://api.binance.com https://api.coingecko.com https://api.u2algo.com;
  frame-ancestors 'none';
  base-uri 'self';
  form-action 'self';
  report-uri https://sentry.io/api/{project}/security/
```

- Her response'ta `SecurityHeadersMiddleware` unique nonce üretir
- Next.js `<Script>` ve inline script'ler nonce attribute alır
- `style-src 'unsafe-inline'` kalır (TailwindCSS runtime styles için gerekli)
- Sentry CSP violation reporting aktif

### 2.4 Ek Güvenlik Header'ları

`SecurityHeadersMiddleware` güncellemeleri:
- `Referrer-Policy`, `Permissions-Policy` zaten mevcut — değerleri doğrulanır ve gerekirse genişletilir
- **Yeni:** `Cache-Control: no-store` → auth endpoint response'larında
- **Yeni:** `X-Frame-Options: DENY` (CSP frame-ancestors ile yedekli)
- Doğrulanacak mevcutlar: `X-Content-Type-Options: nosniff`, `X-XSS-Protection: 0` (doğru — legacy XSS auditor devre dışı), HSTS

---

## Modül 3: 2FA/MFA (TOTP + Backup Codes)

### 3.1 TOTP Implementasyonu

**Paket:** `OtpNet` NuGet

**Aktivasyon akışı:**
1. `POST /api/auth/2fa/setup` → Secret key üret, QR code URI döndür (otpauth:// format)
2. Kullanıcı authenticator uygulamasına tarar
3. `POST /api/auth/2fa/verify-setup` → İlk TOTP kodunu doğrula → 2FA aktif et → backup code'lar döndür
4. Backup code'lar tek seferlik gösterilir

**Login akışı (2FA aktif kullanıcı):**
1. Email + şifre doğru → response: `{ requires_2fa: true, temp_token: "..." }`
2. `POST /api/auth/2fa/validate` → TOTP kodu + temp_token → access/refresh cookie set

**Güvenlik:**
- Secret key DB'de AES-256-GCM encrypted saklanır (Modül 5 EncryptionService)
- Time window: ±1 adım tolerans (30s pencere, toplam 90s)
- Rate limiting: 5 deneme/dakika, sonra 15dk lockout
- Temp token: 5 dakika geçerli, tek kullanımlık

### 3.2 Backup Codes

- 2FA setup'ta **10 adet** 8 haneli kod üretilir
- Kodlar **bcrypt hash** olarak DB'de saklanır
- Her kullanılan kod `used_at` timestamp ile işaretlenir
- Tüm kodlar biterse → yeni set üretilebilir (mevcut 2FA doğrulaması ile)
- `POST /api/auth/2fa/backup-validate` → backup code ile login

### 3.3 Endpoint'ler

| Endpoint | Method | Açıklama | Auth |
|----------|--------|----------|------|
| `/api/auth/2fa/setup` | POST | QR code URI + secret döndür | Access token |
| `/api/auth/2fa/verify-setup` | POST | İlk kodu doğrula, aktif et | Access token |
| `/api/auth/2fa/validate` | POST | Login 2. adım TOTP | Temp token |
| `/api/auth/2fa/backup-validate` | POST | Login 2. adım backup code | Temp token |
| `/api/auth/2fa/disable` | POST | 2FA kapat | Access token + TOTP |
| `/api/auth/2fa/regenerate-backup` | POST | Yeni backup code'lar | Access token + TOTP |
| `/api/auth/2fa/status` | GET | 2FA aktif mi? | Access token |

### 3.4 DB Şema Değişiklikleri

```sql
-- Migration: 030_add_two_factor_auth.sql
ALTER TABLE app_user ADD COLUMN totp_secret_encrypted BYTEA;
ALTER TABLE app_user ADD COLUMN two_factor_enabled BOOLEAN DEFAULT FALSE;

CREATE TABLE backup_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES app_user(id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_backup_codes_user ON backup_codes(user_id) WHERE used_at IS NULL;
```

### 3.5 Frontend

- **Settings sayfası:** "2FA Etkinleştir" butonu → QR modal → 6 haneli kod input → backup code'ları göster + "İndir" butonu (text dosya)
- **Login sayfası:** email/şifre sonrası → 2FA input ekranı (6 haneli, auto-focus, paste destekli) + "Backup code kullan" linki
- **2FA devre dışı bırakma:** şifre + TOTP gerektirir

---

## Modül 4: Audit Logging & Resource-Level Authorization

### 4.1 Audit Log Sistemi

**DB Şeması:**
```sql
-- Migration: 031_add_audit_log.sql
CREATE TABLE audit_log (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES app_user(id),
    action TEXT NOT NULL,
    resource_type TEXT,
    resource_id TEXT,
    ip_address INET,
    user_agent TEXT,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
) PARTITION BY RANGE (created_at);

-- İlk 3 ay partition + pg_partman extension for auto-creation
CREATE TABLE audit_log_2026_03 PARTITION OF audit_log
    FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
CREATE TABLE audit_log_2026_04 PARTITION OF audit_log
    FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE audit_log_2026_05 PARTITION OF audit_log
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');

-- Auto partition creation: monthly cron job veya pg_partman ile yeni ayların
-- partition'ları otomatik oluşturulur. Manuel oluşturma gerekirse:
-- CREATE TABLE audit_log_YYYY_MM PARTITION OF audit_log
--     FOR VALUES FROM ('YYYY-MM-01') TO ('YYYY-{MM+1}-01');

CREATE INDEX idx_audit_user ON audit_log(user_id, created_at DESC);
CREATE INDEX idx_audit_action ON audit_log(action, created_at DESC);
```

**Loglanan aksiyonlar:**

| Kategori | Aksiyonlar |
|----------|-----------|
| Auth | login, login_failed, logout, token_refresh, password_change, password_reset |
| 2FA | 2fa_enabled, 2fa_disabled, 2fa_validated, 2fa_failed, backup_code_used |
| Account | profile_updated, email_changed, account_locked, account_unlocked |
| Trading | trade_placed, trade_closed, bot_started, bot_stopped, kill_switch_triggered |
| Admin | role_changed, user_suspended, subscription_modified, config_changed |
| API | api_key_created, api_key_revoked, rate_limit_exceeded |

**Implementasyon:**
- `IAuditService` interface → `AuditService` class
- `AuditMiddleware`: auth aksiyonları otomatik yakalar
- Controller'larda explicit `_auditService.LogAsync(...)` çağrıları
- Retention: 90 gün, partition drop ile temizlik (cron job)
- Admin endpoint: `GET /api/admin/audit-log?userId=&action=&from=&to=&page=&size=`

### 4.2 Resource-Level Authorization

**Sorun:** Kullanıcı A, kullanıcı B'nin verilerine erişebilir.

**Çözüm:**
- `[ResourceOwner]` attribute + `ResourceOwnerFilter`:
  ```csharp
  [HttpGet("{id}")]
  [ResourceOwner(resourceType: "backtest")]
  public async Task<IActionResult> GetBacktest(Guid id)
  ```
- Filter: DB'den kaydı çeker, `user_id` alanını request'teki userId ile karşılaştırır
- Eşleşmezse → 403 Forbidden
- Admin rolü → bypass (tüm kaynaklara erişim)

**Korunan endpoint'ler:**
- `/api/trades/*` — sadece kendi trade'leri
- `/api/backtests/*` — sadece kendi backtest'leri
- `/api/alerts/*` — sadece kendi alert'leri
- `/api/portfolio/*` — sadece kendi portföyü
- `/api/bots/*` — sadece kendi bot konfigürasyonu

### 4.3 Subscription-Based Permissions

**Mevcut tier sistemi korunur, permission check eklenir:**

| Permission | Free | Pro | Premium | Admin |
|-----------|------|-----|---------|-------|
| trade:read | kendi | kendi | kendi | hepsi |
| bot:manage | 1 bot | 3 bot | sınırsız | sınırsız |
| backtest:run | 5/gün | 50/gün | sınırsız | sınırsız |
| alert:create | 3 | 20 | sınırsız | sınırsız |
| marketplace:sell | hayır | evet | evet | evet |
| admin:users | hayır | hayır | hayır | evet |
| admin:audit | hayır | hayır | hayır | evet |

**Implementasyon:**
- `IPermissionService.HasPermission(userId, permission)` → tier lookup + limit check
- `[RequirePermission("bot:manage")]` attribute → controller'larda
- Ayrı permission tablosu yok — tier'dan derive edilir

### 4.4 Güvenlik Alert'leri

- 5+ başarısız login aynı IP'den → admin Telegram bildirimi
- Kill switch tetiklendi → admin Telegram + audit log
- Rate limit aşımı (aynı IP, 3+ kez) → audit log
- Yeni cihaz/IP'den login (2FA yoksa) → kullanıcıya email bildirim
- Sentry alert rules ile entegre (error spike, latency spike)

---

## Modül 5: Secrets Management & Infrastructure

### 5.1 Application-Level Encryption

**Amaç:** DB'deki hassas veriler (TOTP secret, ileride kullanıcı API key'leri) encrypted saklanır.

**Implementasyon:**
```csharp
public interface IEncryptionService
{
    string Encrypt(string plaintext);    // AES-256-GCM → Base64 ciphertext
    string Decrypt(string ciphertext);   // Base64 ciphertext → plaintext
}
```

- Algoritma: AES-256-GCM (authenticated encryption)
- Master key: `MASTER_ENCRYPTION_KEY` env variable (Railway'de encrypted)
- Key derivation: HKDF ile her kayıt için unique derived key (nonce/IV per-record)
- Kullanım alanları: `users.totp_secret_encrypted`, ileride kullanıcı Binance API key'leri

### 5.2 API Key Rotation

**Binance API key'leri:**
- Mevcut key'ler rotate edilir
- Testnet key'ler env'de kalır (application-level encrypt gereksiz)
- İleride kullanıcı key'leri → DB'de encrypted (EncryptionService ile)

**JWT signing key rotation:**
- İki key desteği: `current` + `previous`
- Yeni key aktifleşince eski key sadece verify için 24 saat daha geçerli
- `POST /api/admin/rotate-jwt-key` endpoint (admin only, audit logged)
- Key'ler env variable olarak yönetilir: `JWT_SIGNING_KEY`, `JWT_SIGNING_KEY_PREVIOUS`

**Rotation takvimi (dokümante edilir):**
- Binance API keys: 90 gün
- JWT signing key: 180 gün
- Master encryption key: yılda bir (re-encryption migration)
- 3rd party keys (Stripe, Anthropic, Gemini): sağlayıcı politikasına göre

### 5.3 CI/CD Güvenlik Eklentileri

**Pre-deploy checks:**
- `dotnet build --warnaserror` — warning'siz build
- Secret scanning: `.env`, hardcoded key pattern tespiti (regex script)
- Dependency vulnerability: `dotnet list package --vulnerable`, `pip audit`, `npm audit`

**Post-deploy:**
- `/health/ready` 200 dönene kadar rollback bekleme
- Sentry release tracking

**Git pre-commit hook:**
- `.env` dosyası commit edilmeye çalışılırsa engel
- `AKIA`, `sk-`, `-----BEGIN` gibi secret pattern tespiti

### 5.4 Database İyileştirmeleri

- Connection pooling: `NpgsqlDataSource` min/max pool size konfigürasyonu
- `audit_log` monthly partition (Modül 4.1'de tanımlandı)
- Mevcut index'lerin audit'i — eksik index'ler eklenir
- Weekly backup script: `pg_dump --format=custom` + encrypted storage

---

## Yeni DB Migration'lar Özet

| Migration | İçerik |
|-----------|--------|
| `030_add_two_factor_auth.sql` | `app_user` tablosuna 2FA kolonları + `backup_codes` tablosu |
| `031_add_audit_log.sql` | `audit_log` partitioned tablosu + index'ler + auto-partition notu |

## Yeni Paketler Özet

**Backend (.NET):**
- `Serilog.AspNetCore`, `Serilog.Sinks.Console`, `Serilog.Sinks.File`
- `Sentry.AspNetCore`
- `prometheus-net.AspNetCore`
- `OtpNet`
- `AspNetCore.HealthChecks.NpgSql`

**AI Engine (Python):**
- `structlog`
- `sentry-sdk[fastapi]`
- `prometheus-fastapi-instrumentator`

**Frontend (Next.js):**
- `@sentry/nextjs`

## Yeni Dosyalar Özet

**Backend (FinancePlatform.Infrastructure):**
- `Security/EncryptionService.cs` — AES-256-GCM encrypt/decrypt
- `Auth/TwoFactorService.cs` — TOTP setup/validate

**Backend (FinancePlatform.API):**
- `Services/AuditService.cs` — Audit log yazma
- `Services/PermissionService.cs` — Tier-based permission check
- `Middleware/CsrfMiddleware.cs` — Double Submit Cookie CSRF
- `Middleware/AuditMiddleware.cs` — Auth aksiyonları otomatik audit
- `Filters/ResourceOwnerFilter.cs` — Resource-level auth
- `Filters/RequirePermissionFilter.cs` — Permission check

**Frontend:**
- `sentry.client.config.ts` — Sentry client config
- `sentry.server.config.ts` — Sentry server config
- `components/TwoFactorSetup.tsx` — 2FA setup modal
- `components/TwoFactorInput.tsx` — 2FA login input

**Database:**
- `database/postgres/030_add_two_factor_auth.sql`
- `database/postgres/031_add_audit_log.sql`

## Kapsam Dışı (İlerideki fazlarda)

- OAuth / social login (Google, GitHub)
- WebAuthn / FIDO2 security keys
- HashiCorp Vault / AWS Secrets Manager (Railway-native yeterli)
- Full WAF / IDS kurulumu
- SOC2 / GDPR compliance sertifikasyonu
- Kullanıcı Binance API key yönetimi UI
