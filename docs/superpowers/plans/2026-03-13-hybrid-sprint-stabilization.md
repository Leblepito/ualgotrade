# Implementation Plan: u2ALGO Hybrid Sprint Stabilization + Portfolio Analytics

**Date:** 2026-03-13 (v2 — post plan review)
**Design Doc:** [design-hybrid-sprint-stabilization.md](../design-hybrid-sprint-stabilization.md)
**Approach:** Incremental — each task is independently deployable

---

## Sprint 1 — Foundation (CI + Critical Safety)

### Task 1.1: GitHub Actions CI Pipeline
**Goal:** Automated build + lint on every push/PR
**Files to create:**
- `.github/workflows/ci.yml`

**Steps:**
1. Create `.github/workflows/ci.yml` with:
   ```yaml
   name: CI
   on:
     push:
       branches: [main]
     pull_request:
       branches: [main]

   jobs:
     build-backend:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-dotnet@v4
           with:
             dotnet-version: '9.0.x'
         - run: dotnet restore backend/src/FinancePlatform.API/FinancePlatform.API.csproj
         - run: dotnet build backend/src/FinancePlatform.API/FinancePlatform.API.csproj --no-restore
         # Sprint 3 will add: dotnet test

     build-frontend:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-node@v4
           with:
             node-version: '20'
             cache: 'npm'
             cache-dependency-path: frontend/package-lock.json
         - run: cd frontend && npm ci
         - run: cd frontend && npm run build
         - run: cd frontend && npx eslint . --max-warnings 0
           continue-on-error: false
         # Sprint 3 will add: npm test

     build-ai-engine:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-python@v5
           with:
             python-version: '3.12'
         - run: cd ai-engine && pip install -e ".[dev]" 2>/dev/null || pip install -e .
         - run: cd ai-engine && python -m flake8 src/ --max-line-length=120 --ignore=E501,W503
           continue-on-error: false
   ```
2. Commit and push to verify workflow runs

**Verification:** GitHub Actions shows green build for all 3 jobs. Lint failures block the build (no `|| true`).

---

### Task 1.2: AI Engine Shared-Secret Auth Middleware
**Goal:** Prevent unauthorized access to AI engine endpoints
**Files to modify:**
- `ai-engine/src/main.py` — add middleware after CORS middleware block (search for `app.add_middleware(CORSMiddleware`)
- `ai-engine/src/core/config.py` or wherever `settings` is defined — add `ai_engine_secret` field
- `backend/src/FinancePlatform.API/Services/AiSidecarClient.cs` — add header to all requests
- `docker-compose.yml` — add `AI_ENGINE_SECRET` env var to `ai-engine` service
- `.env.example` — add `AI_ENGINE_SECRET` placeholder
- `backend/.env.example` — add `AiEngine__Secret` placeholder

**Steps:**
1. Find settings/config class in AI engine (search for `class Settings` or `BaseSettings` in `ai-engine/src/core/`). Add:
   ```python
   ai_engine_secret: str = ""
   ```
   This reads from env var `AI_ENGINE_SECRET` automatically via Pydantic BaseSettings.

2. In `ai-engine/src/main.py`, find the CORS middleware block (`app.add_middleware(CORSMiddleware, ...)`). **Immediately AFTER** it, add:
   ```python
   from starlette.responses import JSONResponse

   @app.middleware("http")
   async def verify_internal_secret(request: Request, call_next):
       # Exempt health, docs, and OpenAPI endpoints
       if request.url.path in ("/health", "/docs", "/openapi.json", "/redoc"):
           return await call_next(request)
       # Exempt WebSocket upgrade requests
       if request.headers.get("upgrade", "").lower() == "websocket":
           return await call_next(request)

       expected = settings.ai_engine_secret
       if expected and request.headers.get("X-Internal-Secret") != expected:
           return JSONResponse(status_code=401, content={"detail": "Unauthorized"})
       return await call_next(request)
   ```
   This must be placed BEFORE `app.include_router(api_router)`.

3. In `AiSidecarClient.cs`, add a field and update constructor:
   ```csharp
   private readonly string? _internalSecret;

   public AiSidecarClient(HttpClient httpClient, IConfiguration configuration)
   {
       // ... existing code ...
       _internalSecret = configuration["AiEngine:Secret"];
   }
   ```

4. In `AiSidecarClient.cs` private `GetAsync` method, before `var response = await _httpClient.SendAsync(...)`:
   ```csharp
   if (!string.IsNullOrEmpty(_internalSecret))
       request.Headers.Add("X-Internal-Secret", _internalSecret);
   ```
   Do the same in `PostAsync` method.

5. In `docker-compose.yml`, under `ai-engine` service `environment:` section, add:
   ```yaml
   AI_ENGINE_SECRET: ${AI_ENGINE_SECRET:-dev-secret-change-in-prod}
   ```
   Under `backend` service `environment:`, add:
   ```yaml
   AiEngine__Secret: ${AI_ENGINE_SECRET:-dev-secret-change-in-prod}
   ```

6. In `.env.example`, add:
   ```
   AI_ENGINE_SECRET=change-me-in-production
   ```

**Verification:**
- `curl http://localhost:8000/agents/status` → 401 Unauthorized
- `curl -H "X-Internal-Secret: dev-secret-change-in-prod" http://localhost:8000/agents/status` → 200
- `curl http://localhost:8000/health` → 200 (no secret needed)

---

### Task 1.3: Kill Switch PostgreSQL Persistence
**Goal:** Kill switch survives AI engine restart
**Files to create:**
- `database/postgres/022_kill_switch_state.sql`
- `ai-engine/src/api/endpoints/admin.py` (new file for admin REST endpoints)
**Files to modify:**
- `ai-engine/src/services/db.py` — add table DDL + DB methods
- `ai-engine/src/agents/risk_sentinel.py` — modify activate/deactivate + add startup load
- `ai-engine/src/main.py` — call startup load in lifespan
- `ai-engine/src/api/router.py` or equivalent — register admin router
- `backend/src/FinancePlatform.API/Services/AiSidecarClient.cs` — add kill switch methods
- `backend/src/FinancePlatform.API/Controllers/AgentSwarmController.cs` or new admin controller — add admin endpoint

**Steps:**

1. Create `database/postgres/022_kill_switch_state.sql`:
   ```sql
   CREATE TABLE IF NOT EXISTS ualgo_kill_switch_state (
       id SERIAL PRIMARY KEY,
       active BOOLEAN NOT NULL DEFAULT false,
       activated_at TIMESTAMPTZ,
       deactivated_at TIMESTAMPTZ,
       reason TEXT,
       activated_by TEXT DEFAULT 'system',
       created_at TIMESTAMPTZ DEFAULT NOW()
   );

   INSERT INTO ualgo_kill_switch_state (active, reason, activated_by)
   SELECT false, 'initial state', 'system'
   WHERE NOT EXISTS (SELECT 1 FROM ualgo_kill_switch_state);
   ```

2. In `ai-engine/src/services/db.py`, find `_ensure_tables()` method. Inside the multi-line `ddl` string (search for the closing `"""`), add before the closing triple-quote:
   ```sql
   CREATE TABLE IF NOT EXISTS ualgo_kill_switch_state (
       id SERIAL PRIMARY KEY,
       active BOOLEAN NOT NULL DEFAULT false,
       activated_at TIMESTAMPTZ,
       deactivated_at TIMESTAMPTZ,
       reason TEXT,
       activated_by TEXT DEFAULT 'system',
       created_at TIMESTAMPTZ DEFAULT NOW()
   );
   ```

3. In `db.py` `DatabasePool` class, add methods after existing `execute`/`fetch` methods:
   ```python
   async def get_kill_switch_state(self) -> bool:
       """Returns True if kill switch is active, False otherwise."""
       row = await self.fetchrow(
           "SELECT active FROM ualgo_kill_switch_state ORDER BY id DESC LIMIT 1"
       )
       return bool(row["active"]) if row else False

   async def set_kill_switch_state(self, active: bool, reason: str, operator: str = "system"):
       """Insert a new kill switch state record (audit trail)."""
       await self.execute(
           """INSERT INTO ualgo_kill_switch_state
              (active, activated_at, deactivated_at, reason, activated_by)
              VALUES ($1,
                      CASE WHEN $1 THEN NOW() ELSE NULL END,
                      CASE WHEN NOT $1 THEN NOW() ELSE NULL END,
                      $2, $3)""",
           active, reason, operator
       )
   ```

4. In `ai-engine/src/agents/risk_sentinel.py`:

   a. At top of file, add import:
   ```python
   from src.services.db import db_pool
   ```

   b. In `_activate_kill_switch()` method (search for `async def _activate_kill_switch`), after the line that sets `self.kill_switch_active = True`, add:
   ```python
   # Persist to DB for restart survival
   try:
       await db_pool.set_kill_switch_state(True, reason, "risk_sentinel")
   except Exception as e:
       logger.error(f"Failed to persist kill switch state to DB: {e}")
   ```

   c. In `deactivate_kill_switch()` method (search for `async def deactivate_kill_switch`), after clearing in-memory state, add:
   ```python
   try:
       await db_pool.set_kill_switch_state(False, f"deactivated by {operator}", operator)
   except Exception as e:
       logger.error(f"Failed to persist kill switch deactivation to DB: {e}")
   ```

   d. Add new method to `RiskSentinelAgent` class:
   ```python
   async def load_kill_switch_from_db(self):
       """Load kill switch state from DB on startup."""
       try:
           state = await db_pool.get_kill_switch_state()
           if state:
               self.kill_switch_active = True
               self.kill_switch_reason = "Loaded from DB — was active before restart"
               self.kill_switch_activated_at = datetime.now()
               logger.warning("⚠️ Kill switch loaded from DB: ACTIVE")
           else:
               logger.info("Kill switch loaded from DB: inactive")
       except Exception as e:
           logger.error(f"Failed to load kill switch state from DB: {e}")
   ```

5. In `ai-engine/src/main.py`, find the `lifespan` async context manager (search for `async def lifespan` or `@asynccontextmanager`). After the `await db_pool.connect()` line (or equivalent DB initialization), add:
   ```python
   from src.agents.risk_sentinel import risk_sentinel
   await risk_sentinel.load_kill_switch_from_db()
   ```

6. Create `ai-engine/src/api/endpoints/admin.py`:
   ```python
   from fastapi import APIRouter
   from src.agents.risk_sentinel import risk_sentinel

   router = APIRouter(prefix="/admin", tags=["admin"])

   @router.get("/kill-switch")
   async def get_kill_switch_status():
       return {
           "active": risk_sentinel.kill_switch_active,
           "reason": getattr(risk_sentinel, "kill_switch_reason", None),
           "activated_at": getattr(risk_sentinel, "kill_switch_activated_at", None),
       }

   @router.post("/kill-switch/deactivate")
   async def deactivate_kill_switch():
       if not risk_sentinel.kill_switch_active:
           return {"status": "already_inactive"}
       await risk_sentinel.deactivate_kill_switch(operator="admin_api")
       return {"status": "deactivated"}

   @router.post("/kill-switch/activate")
   async def activate_kill_switch():
       await risk_sentinel._activate_kill_switch(reason="Manual activation via admin API")
       return {"status": "activated"}
   ```
   Register this router in the AI engine's router setup (find where `api_router` includes other routers, add `api_router.include_router(admin.router)`).

7. In `AiSidecarClient.cs`, add:
   ```csharp
   public async Task<JsonNode?> GetKillSwitchStatusAsync()
       => await GetAsync("/admin/kill-switch");

   public async Task<JsonNode?> DeactivateKillSwitchAsync()
       => await PostAsync("/admin/kill-switch/deactivate", new { });
   ```

8. Add admin endpoint in .NET backend. In an appropriate controller (e.g., `AgentSwarmController` or a new `AdminController`):
   ```csharp
   [HttpPost("api/admin/kill-switch/deactivate")]
   [Authorize(Roles = "admin")]
   public async Task<IActionResult> DeactivateKillSwitch()
   {
       var result = await _aiClient.DeactivateKillSwitchAsync();
       if (result == null)
           return StatusCode(503, new { error = "AI engine unavailable" });

       // Audit log
       var userId = AuthService.GetUserId(User);
       // Log to user_audit_event table if audit repository exists, otherwise just log
       _logger.LogWarning("Kill switch deactivated by admin {UserId}", userId);

       return Ok(result);
   }
   ```

**Verification:**
1. Start AI engine → `GET /admin/kill-switch` returns `{"active": false}`
2. Trigger kill switch via risk threshold breach → DB row with `active=true` inserted
3. `GET /admin/kill-switch` returns `{"active": true}`
4. Restart AI engine → `GET /admin/kill-switch` still returns `{"active": true}` (loaded from DB)
5. `POST /admin/kill-switch/deactivate` → returns `{"status": "deactivated"}`, DB row with `active=false` inserted
6. `GET /admin/kill-switch` returns `{"active": false}`

---

## Sprint 2 — Security + Auth Flows

### Task 2.1: Rate Limiting (.NET 9 Built-in + slowapi)
**Goal:** Protect endpoints from abuse
**Files to modify:**
- `backend/src/FinancePlatform.API/Program.cs` — add rate limiting services + middleware
- `backend/src/FinancePlatform.API/Controllers/AuthController.cs` — add `[EnableRateLimiting]` attribute
- `backend/src/FinancePlatform.API/Controllers/AIController.cs` — add rate limit attribute
- `backend/src/FinancePlatform.API/Controllers/BacktestController.cs` — add rate limit attribute
- `ai-engine/pyproject.toml` or `requirements.txt` — add `slowapi` dependency
- `ai-engine/src/main.py` — add slowapi limiter
- `ai-engine/src/api/endpoints/signals.py` — add rate limit decorators
- `ai-engine/src/api/endpoints/orchestrator.py` — add rate limit decorators

**Steps:**

**Backend (.NET):**
1. In `Program.cs`, add `using System.Threading.RateLimiting;` and `using Microsoft.AspNetCore.RateLimiting;` at the top.
2. After JWT services registration (search for `AddAuthentication`), add:
   ```csharp
   builder.Services.AddRateLimiter(options =>
   {
       options.RejectionStatusCode = 429;

       options.AddFixedWindowLimiter("general", opt =>
       {
           opt.PermitLimit = 100;
           opt.Window = TimeSpan.FromMinutes(1);
       });

       options.AddFixedWindowLimiter("auth", opt =>
       {
           opt.PermitLimit = 5;
           opt.Window = TimeSpan.FromMinutes(1);
       });

       options.AddFixedWindowLimiter("password-reset", opt =>
       {
           opt.PermitLimit = 3;
           opt.Window = TimeSpan.FromHours(1);
       });

       options.AddFixedWindowLimiter("ai-chat", opt =>
       {
           opt.PermitLimit = 10;
           opt.Window = TimeSpan.FromMinutes(1);
       });

       options.AddFixedWindowLimiter("backtest", opt =>
       {
           opt.PermitLimit = 5;
           opt.Window = TimeSpan.FromMinutes(1);
       });

       options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
           RateLimitPartition.GetFixedWindowLimiter(
               partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
               factory: _ => new FixedWindowRateLimiterOptions
               {
                   PermitLimit = 100,
                   Window = TimeSpan.FromMinutes(1)
               }));
   });
   ```
3. In middleware pipeline (after `app.UseAuthorization();`), add: `app.UseRateLimiter();`
4. Add `[EnableRateLimiting("auth")]` attribute to `AuthController` class
5. Add `[EnableRateLimiting("ai-chat")]` attribute to `AIController` class
6. Add `[EnableRateLimiting("backtest")]` attribute to `BacktestController` class

**AI Engine (Python):**
7. Add `slowapi` to dependencies (pyproject.toml or requirements.txt)
8. In `ai-engine/src/main.py`, add:
   ```python
   from slowapi import Limiter, _rate_limit_exceeded_handler
   from slowapi.util import get_remote_address
   from slowapi.errors import RateLimitExceeded

   limiter = Limiter(key_func=get_remote_address)
   app.state.limiter = limiter
   app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
   ```
9. In signal endpoints file (search for `/signals/scan` route), add decorator:
   ```python
   @router.post("/scan")
   @limiter.limit("2/minute")
   async def scan_signals(request: Request, ...):
   ```
10. In orchestrator endpoints, add `@limiter.limit("10/minute")` to signal query endpoints.

**Verification:**
- Send 6 rapid POST requests to `/api/auth/signin` → 6th returns HTTP 429
- Send 3 requests to AI engine `/signals/scan` within 1 minute → 3rd returns 429
- Normal usage unaffected

---

### Task 2.2: Input Validation (FluentValidation)
**Goal:** Reject malformed requests at API boundary
**Files to create:**
- `backend/src/FinancePlatform.API/Validators/SignUpRequestValidator.cs`
- `backend/src/FinancePlatform.API/Validators/SignInRequestValidator.cs`
- `backend/src/FinancePlatform.API/Validators/BacktestRequestValidator.cs`
- `backend/src/FinancePlatform.API/Validators/AlertRequestValidator.cs`
**Files to modify:**
- `backend/src/FinancePlatform.API/FinancePlatform.API.csproj` — add FluentValidation.AspNetCore
- `backend/src/FinancePlatform.API/Program.cs` — register validators

**Steps:**
1. `cd backend/src/FinancePlatform.API && dotnet add package FluentValidation.AspNetCore`
2. Create `Validators/SignUpRequestValidator.cs`:
   ```csharp
   using FluentValidation;
   using FinancePlatform.API.Auth;

   namespace FinancePlatform.API.Validators;

   public class SignUpRequestValidator : AbstractValidator<SignUpRequest>
   {
       public SignUpRequestValidator()
       {
           RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(254);
           RuleFor(x => x.Password).NotEmpty().MinimumLength(12).MaximumLength(128);
           RuleFor(x => x.DisplayName).MaximumLength(100).When(x => x.DisplayName != null);
       }
   }
   ```
3. Create `Validators/SignInRequestValidator.cs`:
   ```csharp
   using FluentValidation;
   using FinancePlatform.API.Auth;

   namespace FinancePlatform.API.Validators;

   public class SignInRequestValidator : AbstractValidator<SignInRequest>
   {
       public SignInRequestValidator()
       {
           RuleFor(x => x.Email).NotEmpty().EmailAddress();
           RuleFor(x => x.Password).NotEmpty();
       }
   }
   ```
4. Create `Validators/BacktestRequestValidator.cs` — find BacktestRequest DTO, add NotEmpty for required fields (symbol, strategy), range checks for numeric params.
5. Create `Validators/AlertRequestValidator.cs` — find AlertRequest DTO, add NotEmpty for required fields, validate price > 0.
6. In `Program.cs`, add:
   ```csharp
   using FluentValidation;
   using FluentValidation.AspNetCore;
   // After AddControllers():
   builder.Services.AddFluentValidationAutoValidation();
   builder.Services.AddValidatorsFromAssemblyContaining<Program>();
   ```

**Separation of concerns:** FluentValidation handles request-level validation (email format, string length, field presence). `AuthService.ValidatePassword()` keeps its business rules (must have uppercase, lowercase, digit, symbol). No duplication — FluentValidation catches malformed requests before they reach services.

**Verification:** POST `/api/auth/signup` with `{"email": "notanemail", "password": "x"}` → 400 with structured validation errors before AuthService is ever called.

---

### Task 2.3: Email Verification (Resend)
**Goal:** Verify new user emails
**Files to create:**
- `backend/src/FinancePlatform.API/Services/IEmailService.cs`
- `backend/src/FinancePlatform.API/Services/ResendEmailService.cs`
**Files to modify:**
- `backend/src/FinancePlatform.API/Auth/AuthRequests.cs` — add DTOs
- `backend/src/FinancePlatform.API/Auth/AuthService.cs` — add verification methods
- `backend/src/FinancePlatform.API/Auth/PostgresAuthRepository.cs` — add token CRUD
- `backend/src/FinancePlatform.API/Controllers/AuthController.cs` — add endpoints
- `backend/src/FinancePlatform.API/Program.cs` — register email service
- `backend/src/FinancePlatform.API/FinancePlatform.API.csproj` — add HttpClient (Resend uses REST API)
- `.env.example` — add `RESEND_API_KEY`, `APP_BASE_URL`

**Steps:**
1. Create `Services/IEmailService.cs`:
   ```csharp
   namespace FinancePlatform.API.Services;

   public interface IEmailService
   {
       Task SendVerificationEmailAsync(string toEmail, string token, string? displayName);
       Task SendPasswordResetEmailAsync(string toEmail, string token, string? displayName);
   }
   ```

2. Create `Services/ResendEmailService.cs`:
   ```csharp
   namespace FinancePlatform.API.Services;

   public class ResendEmailService : IEmailService
   {
       private readonly HttpClient _httpClient;
       private readonly string _fromEmail;
       private readonly string _appBaseUrl;

       public ResendEmailService(HttpClient httpClient, IConfiguration config)
       {
           _httpClient = httpClient;
           _httpClient.BaseAddress = new Uri("https://api.resend.com/");
           _httpClient.DefaultRequestHeaders.Authorization =
               new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", config["Resend:ApiKey"]);
           _fromEmail = config["Resend:FromEmail"] ?? "noreply@u2algo.com";
           _appBaseUrl = config["App:BaseUrl"] ?? "https://u2algo.com";
       }

       public async Task SendVerificationEmailAsync(string toEmail, string token, string? displayName)
       {
           var verifyUrl = $"{_appBaseUrl}/auth/verify?token={Uri.EscapeDataString(token)}";
           var body = new
           {
               from = _fromEmail,
               to = new[] { toEmail },
               subject = "Verify your u2ALGO account",
               html = $"<h2>Welcome{(displayName != null ? $", {displayName}" : "")}!</h2>" +
                      $"<p>Click the link below to verify your email:</p>" +
                      $"<p><a href=\"{verifyUrl}\">Verify Email</a></p>" +
                      $"<p>This link expires in 24 hours.</p>" +
                      $"<p>If you didn't create this account, you can ignore this email.</p>"
           };
           await _httpClient.PostAsJsonAsync("emails", body);
       }

       public async Task SendPasswordResetEmailAsync(string toEmail, string token, string? displayName)
       {
           var resetUrl = $"{_appBaseUrl}/auth/reset-password?token={Uri.EscapeDataString(token)}";
           var body = new
           {
               from = _fromEmail,
               to = new[] { toEmail },
               subject = "Reset your u2ALGO password",
               html = $"<h2>Password Reset</h2>" +
                      $"<p>Click the link below to reset your password:</p>" +
                      $"<p><a href=\"{resetUrl}\">Reset Password</a></p>" +
                      $"<p>This link expires in 1 hour.</p>" +
                      $"<p>If you didn't request this, you can ignore this email.</p>"
           };
           await _httpClient.PostAsJsonAsync("emails", body);
       }
   }
   ```

3. Add DTOs to `AuthRequests.cs`:
   ```csharp
   public sealed record VerifyEmailRequest(string Token);
   public sealed record ResendVerificationRequest(string Email);
   ```

4. Add repository methods to `PostgresAuthRepository.cs`:
   ```csharp
   public async Task<string> CreateEmailVerificationTokenAsync(Guid userId)
   {
       var rawToken = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
       var tokenHash = Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(rawToken)));
       await using var conn = new NpgsqlConnection(_connectionString);
       await conn.OpenAsync();
       await conn.ExecuteAsync(
           """INSERT INTO user_email_verification_token (id, user_id, token_hash, expires_at)
              VALUES (@id, @userId, @tokenHash, @expiresAt)""",
           new { id = Guid.NewGuid(), userId, tokenHash, expiresAt = DateTimeOffset.UtcNow.AddHours(24) });
       return rawToken;
   }

   public async Task<bool> ConsumeEmailVerificationTokenAsync(string rawToken)
   {
       var tokenHash = Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(rawToken)));
       await using var conn = new NpgsqlConnection(_connectionString);
       await conn.OpenAsync();
       await using var tx = await conn.BeginTransactionAsync();

       // Find valid token: not consumed, not expired
       var row = await conn.QuerySingleOrDefaultAsync(
           """SELECT t.id, t.user_id FROM user_email_verification_token t
              WHERE t.token_hash = @tokenHash
                AND t.consumed_at IS NULL
                AND t.expires_at > NOW()""",
           new { tokenHash });

       if (row == null) return false;

       // Mark token consumed
       await conn.ExecuteAsync(
           "UPDATE user_email_verification_token SET consumed_at = NOW() WHERE id = @id",
           new { id = row.id });

       // Mark user verified
       await conn.ExecuteAsync(
           "UPDATE app_user SET is_email_verified = true, email_verified_at = NOW() WHERE id = @userId",
           new { userId = row.user_id });

       await tx.CommitAsync();
       return true;
   }
   ```

5. Add service methods to `AuthService.cs`:
   ```csharp
   public async Task RequestEmailVerificationAsync(string email)
   {
       var user = await _repo.FindByEmailAsync(email);
       if (user == null || user.IsEmailVerified) return; // Silent — no email enumeration
       var token = await _repo.CreateEmailVerificationTokenAsync(user.Id);
       await _emailService.SendVerificationEmailAsync(email, token, user.DisplayName);
   }

   public async Task VerifyEmailAsync(string token)
   {
       var consumed = await _repo.ConsumeEmailVerificationTokenAsync(token);
       if (!consumed)
           throw new AuthException(400, "Invalid or expired verification token");
   }
   ```
   **Note:** `AuthService` constructor needs `IEmailService _emailService` added as a dependency.

6. In `SignUpAsync` (AuthService), after creating user successfully, add:
   ```csharp
   // Send verification email (fire-and-forget, don't block signup)
   _ = Task.Run(async () =>
   {
       try { await RequestEmailVerificationAsync(request.Email); }
       catch (Exception ex) { _logger.LogError(ex, "Failed to send verification email"); }
   });
   ```

7. Add endpoints to `AuthController.cs`:
   ```csharp
   [HttpPost("verify-email")]
   public async Task<IActionResult> VerifyEmail([FromBody] VerifyEmailRequest request)
   {
       try
       {
           await _auth.VerifyEmailAsync(request.Token);
           return Ok(new { message = "Email verified successfully" });
       }
       catch (AuthException ex) { return StatusCode(ex.StatusCode, new { error = ex.Message }); }
   }

   [HttpPost("resend-verification")]
   public async Task<IActionResult> ResendVerification([FromBody] ResendVerificationRequest request)
   {
       await _auth.RequestEmailVerificationAsync(request.Email);
       return Ok(new { message = "If the email exists and is unverified, a verification email has been sent" });
   }
   ```

8. Register in `Program.cs`:
   ```csharp
   builder.Services.AddHttpClient<ResendEmailService>();
   builder.Services.AddSingleton<IEmailService>(sp => sp.GetRequiredService<ResendEmailService>());
   ```

9. Update `.env.example`:
   ```
   RESEND_API_KEY=re_xxxxxxxxxxxx
   APP_BASE_URL=https://u2algo.com
   ```

**DB note:** Tables `user_email_verification_token` and `app_user.is_email_verified` already exist from migration 001. No new migration needed.

**Verification:**
1. POST `/api/auth/signup` with valid email → user created, verification email sent
2. Check Resend dashboard → email delivered with link `https://u2algo.com/auth/verify?token=...`
3. POST `/api/auth/verify-email` with token from email → 200, `is_email_verified = true` in DB
4. POST `/api/auth/verify-email` with same token again → 400 "Invalid or expired"
5. POST `/api/auth/verify-email` with expired token → 400 "Invalid or expired"

---

### Task 2.4: Password Reset
**Goal:** Enable forgot/reset password flow
**Files to modify:**
- `backend/src/FinancePlatform.API/Auth/AuthRequests.cs` — add DTOs
- `backend/src/FinancePlatform.API/Auth/AuthService.cs` — add reset methods
- `backend/src/FinancePlatform.API/Auth/PostgresAuthRepository.cs` — add token CRUD
- `backend/src/FinancePlatform.API/Controllers/AuthController.cs` — add endpoints

**Steps:**
1. Add DTOs to `AuthRequests.cs`:
   ```csharp
   public sealed record ForgotPasswordRequest(string Email);
   public sealed record ResetPasswordRequest(string Token, string NewPassword);
   ```

2. Add repository methods to `PostgresAuthRepository.cs`:
   ```csharp
   public async Task<string> CreatePasswordResetTokenAsync(Guid userId)
   {
       var rawToken = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
       var tokenHash = Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(rawToken)));
       await using var conn = new NpgsqlConnection(_connectionString);
       await conn.OpenAsync();
       await conn.ExecuteAsync(
           """INSERT INTO user_password_reset_token (id, user_id, token_hash, expires_at)
              VALUES (@id, @userId, @tokenHash, @expiresAt)""",
           new { id = Guid.NewGuid(), userId, tokenHash, expiresAt = DateTimeOffset.UtcNow.AddHours(1) });
       return rawToken;
   }

   public async Task<bool> ConsumePasswordResetTokenAsync(string rawToken, string newPasswordHash)
   {
       var tokenHash = Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(rawToken)));
       await using var conn = new NpgsqlConnection(_connectionString);
       await conn.OpenAsync();
       await using var tx = await conn.BeginTransactionAsync();

       // Find valid token: not consumed, not expired
       var row = await conn.QuerySingleOrDefaultAsync(
           """SELECT t.id, t.user_id FROM user_password_reset_token t
              WHERE t.token_hash = @tokenHash
                AND t.consumed_at IS NULL
                AND t.expires_at > NOW()""",
           new { tokenHash });

       if (row == null) return false;

       // Mark token consumed
       await conn.ExecuteAsync(
           "UPDATE user_password_reset_token SET consumed_at = NOW() WHERE id = @id",
           new { id = row.id });

       // Update password
       await conn.ExecuteAsync(
           "UPDATE app_user SET password_hash = @newPasswordHash, password_changed_at = NOW() WHERE id = @userId",
           new { newPasswordHash, userId = row.user_id });

       await tx.CommitAsync();
       return true;
   }
   ```

3. Add service methods to `AuthService.cs`:
   ```csharp
   public async Task RequestPasswordResetAsync(string email)
   {
       var user = await _repo.FindByEmailAsync(email);
       if (user == null) return; // Silent — no email enumeration
       var token = await _repo.CreatePasswordResetTokenAsync(user.Id);
       await _emailService.SendPasswordResetEmailAsync(email, token, user.DisplayName);
   }

   public async Task ResetPasswordAsync(string token, string newPassword)
   {
       ValidatePassword(newPassword); // Existing business rule validation
       var passwordHash = _passwordHasher.HashPassword(null!, newPassword);
       var consumed = await _repo.ConsumePasswordResetTokenAsync(token, passwordHash);
       if (!consumed)
           throw new AuthException(400, "Invalid or expired reset token");
   }
   ```

4. Add endpoints to `AuthController.cs`:
   ```csharp
   [HttpPost("forgot-password")]
   [EnableRateLimiting("password-reset")]
   public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request)
   {
       await _auth.RequestPasswordResetAsync(request.Email);
       // Always 200 — prevents email enumeration
       return Ok(new { message = "If the email exists, a password reset link has been sent" });
   }

   [HttpPost("reset-password")]
   public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request)
   {
       try
       {
           await _auth.ResetPasswordAsync(request.Token, request.NewPassword);
           return Ok(new { message = "Password reset successfully" });
       }
       catch (AuthException ex) { return StatusCode(ex.StatusCode, new { error = ex.Message }); }
   }
   ```

**Note:** `forgot-password` uses `[EnableRateLimiting("password-reset")]` (3 req/hour) instead of the general `auth` policy (5 req/min). This is a separate policy defined in Task 2.1.

**DB note:** `user_password_reset_token` table already exists from migration 001. Token has 1h expiry (vs 24h for email verification).

**Verification:**
1. POST `/api/auth/forgot-password` with registered email → 200, reset email sent
2. POST `/api/auth/forgot-password` with unknown email → 200 (no email enumeration)
3. POST `/api/auth/reset-password` with valid token + strong password → 200, password updated
4. Login with new password → success
5. POST `/api/auth/reset-password` with same token again → 400 "Invalid or expired"
6. POST `/api/auth/forgot-password` 4 times in 1 hour → 4th returns 429

---

## Sprint 3 — Test Coverage

### Task 3.1: Backend Test Project Setup
**Goal:** xUnit test infrastructure with 60%+ coverage on critical paths
**Files to create:**
- `backend/src/FinancePlatform.Tests/FinancePlatform.Tests.csproj`
- `backend/src/FinancePlatform.Tests/Auth/ValidatePasswordTests.cs`
- `backend/src/FinancePlatform.Tests/Auth/AuthServiceTests.cs`
- `backend/src/FinancePlatform.Tests/Auth/EmailVerificationTests.cs`
- `backend/src/FinancePlatform.Tests/Indicators/RsiCalculationTests.cs`
- `backend/src/FinancePlatform.Tests/Validators/SignUpRequestValidatorTests.cs`
- `backend/src/FinancePlatform.Tests/RateLimiting/RateLimitTests.cs`
- `backend/src/FinancePlatform.Tests/Integration/AuthFlowTests.cs`

**Steps:**
1. Create test project and add dependencies:
   ```bash
   cd backend/src
   dotnet new xunit -o FinancePlatform.Tests
   dotnet add FinancePlatform.Tests reference FinancePlatform.API/FinancePlatform.API.csproj
   dotnet add FinancePlatform.Tests package Moq
   dotnet add FinancePlatform.Tests package Microsoft.AspNetCore.Mvc.Testing
   dotnet add FinancePlatform.Tests package FluentAssertions
   ```

2. Create `Auth/ValidatePasswordTests.cs`:
   ```csharp
   public class ValidatePasswordTests
   {
       [Theory]
       [InlineData("short1A!", false)]           // too short (<12)
       [InlineData("alllowercasenodigits!", false)] // no uppercase, no digit
       [InlineData("ValidPass123!", true)]        // valid
       [InlineData("", false)]                    // empty
       public void ValidatePassword_EnforcesRules(string password, bool shouldPass) { ... }
   }
   ```

3. Create `Auth/AuthServiceTests.cs` — mock repository, test:
   - Signup creates user with correct password hash
   - Signin returns tokens for valid credentials
   - Signin throws on wrong password
   - Account lockout after N failed attempts
   - Token refresh with valid/expired/revoked tokens

4. Create `Auth/EmailVerificationTests.cs` — test:
   - Token generation produces unique hashes
   - Token consumption marks user verified
   - Expired token consumption fails
   - Already-consumed token fails

5. Create `Indicators/RsiCalculationTests.cs` — known input/output pairs for RSI(14)

6. Create `Validators/SignUpRequestValidatorTests.cs`:
   ```csharp
   public class SignUpRequestValidatorTests
   {
       private readonly SignUpRequestValidator _validator = new();

       [Fact]
       public void InvalidEmail_Fails() =>
           _validator.Validate(new SignUpRequest("bad", "ValidPass123!", null, null))
                     .IsValid.Should().BeFalse();

       [Fact]
       public void ShortPassword_Fails() =>
           _validator.Validate(new SignUpRequest("a@b.com", "short", null, null))
                     .IsValid.Should().BeFalse();
   }
   ```

7. Create `RateLimiting/RateLimitTests.cs` — use `WebApplicationFactory` to verify:
   - 5 requests to auth endpoint succeed
   - 6th request returns 429

8. Create `Integration/AuthFlowTests.cs` — full flow test using `WebApplicationFactory`:
   - Signup → Verify email → Signin → Refresh → Signout

**Verification:** `dotnet test --verbosity normal` → all tests pass, output shows test count

---

### Task 3.2: Frontend Test Setup
**Goal:** Jest + React Testing Library for critical components
**Files to create:**
- `frontend/jest.config.ts`
- `frontend/jest.setup.ts`
- `frontend/__tests__/components/PortfolioSummary.test.tsx`
- `frontend/__tests__/components/RiskGauge.test.tsx`
- `frontend/__tests__/lib/api.test.ts`

**Steps:**
1. Install dev dependencies:
   ```bash
   cd frontend && npm i -D jest @testing-library/react @testing-library/jest-dom @types/jest ts-jest jest-environment-jsdom
   ```

2. Create `jest.config.ts`:
   ```typescript
   import type { Config } from 'jest';
   import nextJest from 'next/jest';

   const createJestConfig = nextJest({ dir: './' });

   const config: Config = {
     testEnvironment: 'jsdom',
     setupFilesAfterSetup: ['<rootDir>/jest.setup.ts'],
     moduleNameMapper: {
       '^@/(.*)$': '<rootDir>/$1',
     },
   };

   export default createJestConfig(config);
   ```

3. Create `jest.setup.ts`:
   ```typescript
   import '@testing-library/jest-dom';
   ```

4. Add to `package.json` scripts: `"test": "jest"`

5. Create `__tests__/components/PortfolioSummary.test.tsx`:
   ```tsx
   import { render, screen } from '@testing-library/react';
   import PortfolioSummary from '@/components/PortfolioSummary';

   describe('PortfolioSummary', () => {
     it('renders portfolio value', () => {
       render(<PortfolioSummary latest={{ total_value: 10000, total_pnl_pct: 5.2, win_rate: 0.65, sharpe_ratio: 1.8 }} totalSignalsToday={3} />);
       expect(screen.getByText(/10,000/)).toBeInTheDocument();
     });

     it('renders null state', () => {
       render(<PortfolioSummary latest={null} totalSignalsToday={0} />);
       // Should not crash
     });
   });
   ```

6. Create `__tests__/components/RiskGauge.test.tsx` — test risk level labels (LOW, MODERATE, HIGH, KILL SWITCH)

7. Create `__tests__/lib/api.test.ts` — test API client error handling

**Verification:** `npm test` → all tests pass

---

### Task 3.3: CI Test Integration
**Goal:** Tests run on every PR, failures block merge
**Files to modify:**
- `.github/workflows/ci.yml`

**Steps:**
1. In `build-backend` job, after the build step, add:
   ```yaml
   - run: dotnet test backend/src/FinancePlatform.Tests/FinancePlatform.Tests.csproj --no-restore --verbosity normal
   ```

2. In `build-frontend` job, after the build step, add:
   ```yaml
   - run: cd frontend && npm test -- --ci --passWithNoTests
   ```

**Verification:** Create a PR with a deliberately failing test → CI fails → PR shows red check

---

## Sprint 4 — Portfolio Analytics Enhancement

### Task 4.1: Trade History Migration
**Goal:** Track completed trades with PnL
**Files to create:**
- `database/postgres/023_trade_history.sql` (NOTE: 023, not 022 — 022 is kill switch)
**Files to modify:**
- `ai-engine/src/services/db.py` — add DDL to `_ensure_tables` + DB methods

**Steps:**
1. Create `database/postgres/023_trade_history.sql`:
   ```sql
   -- Trade history for completed trades
   CREATE TABLE IF NOT EXISTS ualgo_trade_history (
       id BIGSERIAL PRIMARY KEY,
       user_id UUID,
       symbol TEXT NOT NULL,
       side TEXT NOT NULL CHECK (side IN ('LONG', 'SHORT')),
       entry_price NUMERIC(20,8) NOT NULL,
       exit_price NUMERIC(20,8) NOT NULL,
       quantity NUMERIC(20,8) NOT NULL,
       realized_pnl NUMERIC(20,8) NOT NULL,
       realized_pnl_pct NUMERIC(10,4),
       fees NUMERIC(20,8) DEFAULT 0,
       strategy_id TEXT DEFAULT 'default',
       entry_time TIMESTAMPTZ NOT NULL,
       exit_time TIMESTAMPTZ NOT NULL,
       duration_seconds INTEGER,
       signal_id BIGINT REFERENCES ualgo_signal(id),
       created_at TIMESTAMPTZ DEFAULT NOW()
   );

   CREATE INDEX IF NOT EXISTS idx_trade_history_user_exit
       ON ualgo_trade_history(user_id, exit_time DESC);
   CREATE INDEX IF NOT EXISTS idx_trade_history_symbol
       ON ualgo_trade_history(symbol, exit_time DESC);

   -- Extend existing portfolio snapshot with Sortino and daily PnL
   ALTER TABLE ualgo_portfolio_snapshot
       ADD COLUMN IF NOT EXISTS sortino_ratio NUMERIC(8,4),
       ADD COLUMN IF NOT EXISTS daily_pnl NUMERIC(20,8);
   ```

2. Add DDL to `db.py` `_ensure_tables()` — same CREATE TABLE IF NOT EXISTS block

3. Add DB methods to `DatabasePool`:
   ```python
   async def insert_trade_history(self, trade: dict):
       await self.execute(
           """INSERT INTO ualgo_trade_history
              (user_id, symbol, side, entry_price, exit_price, quantity,
               realized_pnl, realized_pnl_pct, fees, strategy_id,
               entry_time, exit_time, duration_seconds, signal_id)
              VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)""",
           trade.get("user_id"), trade["symbol"], trade["side"],
           trade["entry_price"], trade["exit_price"], trade["quantity"],
           trade["realized_pnl"], trade.get("realized_pnl_pct"),
           trade.get("fees", 0), trade.get("strategy_id", "default"),
           trade["entry_time"], trade["exit_time"],
           trade.get("duration_seconds"), trade.get("signal_id")
       )

   async def get_trade_history(self, user_id=None, page=1, size=20):
       offset = (page - 1) * size
       if user_id:
           return await self.fetch(
               "SELECT * FROM ualgo_trade_history WHERE user_id = $1 ORDER BY exit_time DESC LIMIT $2 OFFSET $3",
               user_id, size, offset
           )
       return await self.fetch(
           "SELECT * FROM ualgo_trade_history ORDER BY exit_time DESC LIMIT $1 OFFSET $2",
           size, offset
       )

   async def get_daily_pnl(self, days=30, strategy_id="default"):
       return await self.fetch(
           """SELECT snapshot_date, daily_pnl, total_pnl, total_pnl_pct
              FROM ualgo_portfolio_snapshot
              WHERE snapshot_date >= CURRENT_DATE - $1::int
                AND strategy_id = $2
              ORDER BY snapshot_date ASC""",
           days, strategy_id
       )
   ```

**Verification:** Connect to DB → `SELECT * FROM ualgo_trade_history LIMIT 1` succeeds → `\d ualgo_portfolio_snapshot` shows `sortino_ratio` and `daily_pnl` columns

---

### Task 4.2: Portfolio API Endpoints
**Goal:** Backend endpoints for trade history and daily PnL
**Files to modify:**
- `ai-engine/src/api/endpoints/optimization.py` — add new endpoints
- `backend/src/FinancePlatform.API/Services/AiSidecarClient.cs` — add new methods
- `backend/src/FinancePlatform.API/Controllers/PerformanceController.cs` — add new endpoints

**Steps:**
1. In `ai-engine/src/api/endpoints/optimization.py`, add:
   ```python
   @router.get("/optimize/trades")
   async def get_trade_history(page: int = 1, size: int = 20, strategy_id: str = "default"):
       trades = await db_pool.get_trade_history(page=page, size=size)
       return {
           "trades": [dict(t) for t in trades],
           "page": page,
           "size": size,
           "has_more": len(trades) == size
       }

   @router.get("/optimize/daily-pnl")
   async def get_daily_pnl(days: int = 30, strategy_id: str = "default"):
       data = await db_pool.get_daily_pnl(days=days, strategy_id=strategy_id)
       return {
           "daily_pnl": [dict(d) for d in data],
           "days": days
       }
   ```

2. In `AiSidecarClient.cs`, add:
   ```csharp
   public async Task<JsonNode?> GetTradeHistoryAsync(int page = 1, int size = 20)
       => await GetAsync($"/optimize/trades?page={page}&size={size}");

   public async Task<JsonNode?> GetDailyPnlAsync(int days = 30)
       => await GetAsync($"/optimize/daily-pnl?days={days}");
   ```

3. In `PerformanceController.cs`, add:
   ```csharp
   [HttpGet("trades")]
   public async Task<IActionResult> GetTradeHistory([FromQuery] int page = 1, [FromQuery] int size = 20)
   {
       var result = await _aiClient.GetTradeHistoryAsync(page, size);
       return result != null ? Ok(result) : StatusCode(503, new { error = "AI engine unavailable" });
   }

   [HttpGet("daily-pnl")]
   public async Task<IActionResult> GetDailyPnl([FromQuery] int days = 30)
   {
       var result = await _aiClient.GetDailyPnlAsync(days);
       return result != null ? Ok(result) : StatusCode(503, new { error = "AI engine unavailable" });
   }
   ```

**Response format:**
- `GET /api/performance/trades` → `{"trades": [{"id": 1, "symbol": "BTCUSDT", "side": "LONG", "entry_price": 50000, "exit_price": 52000, "realized_pnl": 200, ...}], "page": 1, "size": 20, "has_more": true}`
- `GET /api/performance/daily-pnl` → `{"daily_pnl": [{"snapshot_date": "2026-03-01", "daily_pnl": 150.5, "total_pnl": 2500, "total_pnl_pct": 12.5}], "days": 30}`

**Verification:**
- `GET /api/performance/trades` → returns paginated trade list (empty initially, populated after trades execute)
- `GET /api/performance/daily-pnl?days=7` → returns daily PnL array

---

### Task 4.3: Frontend Portfolio Enhancement
**Goal:** PnL calendar + drawdown chart + enhanced trade table on existing `/portfolio` page
**Files to create:**
- `frontend/components/PnLCalendar.tsx`
- `frontend/components/DrawdownChart.tsx`
**Files to modify:**
- `frontend/app/portfolio/page.tsx` — integrate new components
- `frontend/lib/swarm.ts` — add API calls for trade history and daily PnL
- `frontend/types/swarm.ts` — add `TradeHistoryItem` and `DailyPnL` types

**Steps:**
1. Add types to `frontend/types/swarm.ts`:
   ```typescript
   export interface TradeHistoryItem {
     id: number;
     symbol: string;
     side: 'LONG' | 'SHORT';
     entry_price: number;
     exit_price: number;
     quantity: number;
     realized_pnl: number;
     realized_pnl_pct: number;
     fees: number;
     strategy_id: string;
     entry_time: string;
     exit_time: string;
     duration_seconds: number;
   }

   export interface DailyPnL {
     snapshot_date: string;
     daily_pnl: number;
     total_pnl: number;
     total_pnl_pct: number;
   }
   ```

2. Add API calls to `frontend/lib/swarm.ts`:
   ```typescript
   export async function getTradeHistory(page = 1, size = 20): Promise<{ trades: TradeHistoryItem[], has_more: boolean }> {
     const res = await fetch(`/api/performance/trades?page=${page}&size=${size}`);
     return res.json();
   }

   export async function getDailyPnl(days = 30): Promise<{ daily_pnl: DailyPnL[] }> {
     const res = await fetch(`/api/performance/daily-pnl?days=${days}`);
     return res.json();
   }
   ```

3. Create `frontend/components/PnLCalendar.tsx`:
   - Props: `data: DailyPnL[]`
   - Renders a grid of 7 columns (Mon-Sun) with squares colored:
     - Green intensity proportional to positive PnL
     - Red intensity proportional to negative PnL
     - Gray for no data
   - Shows month labels and day-of-week headers
   - Tooltip on hover showing exact PnL value and date

4. Create `frontend/components/DrawdownChart.tsx`:
   - Props: `data: PortfolioSnapshot[]`
   - Calculate drawdown series: for each point, `(value - peak) / peak * 100`
   - Render area chart using `<svg>` (consistent with existing `EquityCurveLarge` pattern)
   - Red fill area below 0% line showing underwater periods
   - Max drawdown annotation

5. Update `frontend/app/portfolio/page.tsx`:
   - Import new components + API calls
   - Add state for `dailyPnl` and `tradeHistory`
   - Fetch data in `useEffect` alongside existing performance data
   - Add PnLCalendar below equity curve
   - Add DrawdownChart after PnLCalendar
   - Add trade history section (use existing `TradeTable` adapted for `TradeHistoryItem` type, or create a simple table)
   - Plan-based gating: check user plan, limit `days` parameter accordingly:
     ```typescript
     const maxDays = plan === 'premium' ? 365 : plan === 'pro' ? 90 : 7;
     ```

**Verification:**
1. Navigate to `/portfolio` → page loads without errors
2. Equity curve shows (existing)
3. PnL calendar renders with color-coded daily squares
4. Drawdown chart shows underwater periods
5. Trade history table shows completed trades with pagination
6. Free plan users see only 7 days of data

---

## Pre-Implementation Checklist

Before starting each task:
- [ ] `git pull origin main` — sync with other Claude Code instance working on same repo
- [ ] `git status` — check for uncommitted changes from other sessions
- [ ] Review any new commits with `git log --oneline -5` to avoid conflicts
- [ ] After completing each task, commit with descriptive message
- [ ] Verify the commit doesn't break existing functionality
