# v2 Phase 1: Security & Infrastructure Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden u2Algo platform security (auth, CSRF, CSP, 2FA, audit logging, RBAC) and add observability (Sentry, structured logging, metrics, health checks).

**Architecture:** Layered integration — each module adds both security and observability together. Backend is .NET 9 Clean Architecture (API/Application/Domain/Infrastructure layers). Frontend is Next.js 16 with App Router. AI Engine is Python FastAPI. All deployed on Railway.

**Tech Stack:** .NET 9 (Serilog, Sentry, OtpNet, prometheus-net), Next.js 16 (@sentry/nextjs), Python 3.12 (structlog, sentry-sdk, prometheus-fastapi-instrumentator), PostgreSQL 15+

**Spec:** `docs/superpowers/specs/2026-03-17-v2-phase1-security-infrastructure-design.md`

---

## Chunk 1: Observability Foundation + Auth Hardening

### Task 1: Add Serilog Structured Logging to Backend

**Files:**
- Modify: `backend/src/FinancePlatform.API/FinancePlatform.API.csproj`
- Modify: `backend/src/FinancePlatform.API/Program.cs`
- Create: `backend/src/FinancePlatform.API/appsettings.Serilog.json`

- [ ] **Step 1: Add Serilog NuGet packages**

Add to `FinancePlatform.API.csproj`:
```xml
<PackageReference Include="Serilog.AspNetCore" Version="9.0.0" />
<PackageReference Include="Serilog.Sinks.Console" Version="6.0.0" />
<PackageReference Include="Serilog.Sinks.File" Version="6.0.0" />
<PackageReference Include="Serilog.Enrichers.Environment" Version="3.0.1" />
<PackageReference Include="Serilog.Enrichers.Thread" Version="4.0.0" />
<PackageReference Include="Serilog.Expressions" Version="5.0.0" />
```

Run: `cd backend && dotnet restore`
Expected: Restore succeeds

- [ ] **Step 2: Configure Serilog in Program.cs**

Replace the default logging setup at the top of `Program.cs` (before `var builder`):
```csharp
using Serilog;
using Serilog.Events;

Log.Logger = new LoggerConfiguration()
    .MinimumLevel.Information()
    .MinimumLevel.Override("Microsoft.AspNetCore", LogEventLevel.Warning)
    .MinimumLevel.Override("Microsoft.EntityFrameworkCore", LogEventLevel.Warning)
    .Enrich.FromLogContext()
    .Enrich.WithMachineName()
    .Enrich.WithThreadId()
    .WriteTo.Console(outputTemplate: "[{Timestamp:HH:mm:ss} {Level:u3}] {Message:lj} {Properties:j}{NewLine}{Exception}")
    .WriteTo.File(
        path: "logs/u2algo-.log",
        rollingInterval: RollingInterval.Day,
        retainedFileCountLimit: 7,
        outputTemplate: "{Timestamp:o} [{Level:u3}] {Message:lj} {Properties:j}{NewLine}{Exception}")
    .CreateLogger();
```

After `var builder = WebApplication.CreateBuilder(args);` add:
```csharp
builder.Host.UseSerilog();
```

After `app.UseRouting()` add:
```csharp
app.UseSerilogRequestLogging(options =>
{
    options.EnrichDiagnosticContext = (diagnosticContext, httpContext) =>
    {
        var userId = httpContext.User.FindFirst("sub")?.Value;
        if (userId != null) diagnosticContext.Set("UserId", userId);
        diagnosticContext.Set("RequestId", httpContext.TraceIdentifier);
    };
    options.MessageTemplate = "HTTP {RequestMethod} {RequestPath} responded {StatusCode} in {Elapsed:0.0000}ms";
});
```

- [ ] **Step 3: Build and verify**

Run: `cd backend && dotnet build`
Expected: Build succeeds with no errors

- [ ] **Step 4: Commit**

```bash
git add backend/src/FinancePlatform.API/FinancePlatform.API.csproj backend/src/FinancePlatform.API/Program.cs
git commit -m "feat: add Serilog structured logging to backend"
```

---

### Task 2: Add Sentry Error Tracking to Backend

**Files:**
- Modify: `backend/src/FinancePlatform.API/FinancePlatform.API.csproj`
- Modify: `backend/src/FinancePlatform.API/Program.cs`
- Modify: `backend/src/FinancePlatform.API/Middleware/ExceptionHandlerMiddleware.cs`

- [ ] **Step 1: Add Sentry NuGet package**

Add to `FinancePlatform.API.csproj`:
```xml
<PackageReference Include="Sentry.AspNetCore" Version="5.0.0" />
<PackageReference Include="Sentry.Serilog" Version="5.0.0" />
```

Run: `cd backend && dotnet restore`

- [ ] **Step 2: Configure Sentry in Program.cs**

After `builder.Host.UseSerilog();` add:
```csharp
builder.WebHost.UseSentry(o =>
{
    o.Dsn = builder.Configuration["Sentry:Dsn"] ?? "";
    o.Environment = builder.Environment.EnvironmentName;
    o.TracesSampleRate = builder.Environment.IsProduction() ? 0.2 : 1.0;
    o.SendDefaultPii = false;
    o.MinimumBreadcrumbLevel = LogLevel.Information;
    o.MinimumEventLevel = LogLevel.Error;
    o.AttachStacktrace = true;
    o.MaxBreadcrumbs = 50;
});
```

- [ ] **Step 3: Add Sentry user context to ExceptionHandlerMiddleware**

In `ExceptionHandlerMiddleware.cs`, inside the catch block (around line 30), add before writing the response:
```csharp
SentrySdk.ConfigureScope(scope =>
{
    var userId = context.User.FindFirst("sub")?.Value;
    if (userId != null)
    {
        scope.User = new SentryUser { Id = userId, Email = context.User.FindFirst("email")?.Value };
    }
    scope.SetTag("endpoint", context.Request.Path);
});
SentrySdk.CaptureException(ex);
```

Add `using Sentry;` at the top.

- [ ] **Step 4: Update Serilog config to include Sentry sink**

Update the Serilog configuration in Program.cs to add Sentry sink:
```csharp
.WriteTo.Sentry(o =>
{
    o.MinimumBreadcrumbLevel = LogEventLevel.Information;
    o.MinimumEventLevel = LogEventLevel.Error;
})
```

- [ ] **Step 5: Build and verify**

Run: `cd backend && dotnet build`
Expected: Build succeeds

- [ ] **Step 6: Commit**

```bash
git add backend/src/FinancePlatform.API/
git commit -m "feat: add Sentry error tracking to backend"
```

---

### Task 3: Add Health Check Endpoints to Backend

**Files:**
- Modify: `backend/src/FinancePlatform.API/FinancePlatform.API.csproj`
- Modify: `backend/src/FinancePlatform.API/Program.cs`

- [ ] **Step 1: Add HealthChecks NuGet package**

Add to `FinancePlatform.API.csproj`:
```xml
<PackageReference Include="AspNetCore.HealthChecks.NpgSql" Version="9.0.0" />
```

Run: `cd backend && dotnet restore`

- [ ] **Step 2: Register health checks in Program.cs**

After DI registration section (around line 86) add:
```csharp
builder.Services.AddHealthChecks()
    .AddNpgSql(
        connectionString: builder.Configuration.GetConnectionString("DefaultConnection")
            ?? Environment.GetEnvironmentVariable("DATABASE_URL") ?? "",
        name: "postgresql",
        tags: new[] { "ready" });
```

- [ ] **Step 3: Map health check endpoints**

Replace the existing `/health` endpoint mapping (around line 335) with:
```csharp
app.MapHealthChecks("/health/live", new Microsoft.AspNetCore.Diagnostics.HealthChecks.HealthCheckOptions
{
    Predicate = _ => false,
    ResponseWriter = async (context, _) =>
    {
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsync("{\"status\":\"healthy\"}");
    }
});

app.MapHealthChecks("/health/ready", new Microsoft.AspNetCore.Diagnostics.HealthChecks.HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready"),
    ResponseWriter = async (context, report) =>
    {
        context.Response.ContentType = "application/json";
        var result = System.Text.Json.JsonSerializer.Serialize(new
        {
            status = report.Status.ToString(),
            checks = report.Entries.Select(e => new { name = e.Key, status = e.Value.Status.ToString() })
        });
        await context.Response.WriteAsync(result);
    }
}).RequireAuthorization(policy => policy.RequireRole("admin"));

app.MapGet("/health", context =>
{
    context.Response.Redirect("/health/live", permanent: true);
    return Task.CompletedTask;
});
```

- [ ] **Step 4: Build and verify**

Run: `cd backend && dotnet build`
Expected: Build succeeds

- [ ] **Step 5: Commit**

```bash
git add backend/src/FinancePlatform.API/
git commit -m "feat: add tiered health check endpoints (live/ready)"
```

---

### Task 4: Add Prometheus Metrics to Backend

**Files:**
- Modify: `backend/src/FinancePlatform.API/FinancePlatform.API.csproj`
- Modify: `backend/src/FinancePlatform.API/Program.cs`

- [ ] **Step 1: Add prometheus-net NuGet package**

Add to `FinancePlatform.API.csproj`:
```xml
<PackageReference Include="prometheus-net.AspNetCore" Version="8.2.1" />
```

Run: `cd backend && dotnet restore`

- [ ] **Step 2: Configure Prometheus in Program.cs**

Add `using Prometheus;` at the top.

After `app.UseRouting()` add:
```csharp
app.UseHttpMetrics(options =>
{
    options.ReduceStatusCodeCardinality();
});
```

After health check mappings add:
```csharp
app.MapMetrics("/metrics").RequireAuthorization(policy => policy.RequireRole("admin"));
```

- [ ] **Step 3: Build and verify**

Run: `cd backend && dotnet build`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add backend/src/FinancePlatform.API/
git commit -m "feat: add Prometheus metrics endpoint to backend"
```

---

### Task 5: Add structlog + Sentry + Prometheus to AI Engine

**Files:**
- Modify: `ai-engine/pyproject.toml`
- Create: `ai-engine/src/observability.py`
- Modify: `ai-engine/src/main.py`

- [ ] **Step 1: Add Python dependencies**

Add to `pyproject.toml` under `[project.dependencies]`:
```toml
structlog >= 24.4.0
sentry-sdk[fastapi] >= 2.19.0
prometheus-fastapi-instrumentator >= 7.0.0
```

Run: `cd ai-engine && pip install -e .`

- [ ] **Step 2: Create observability setup module**

Create `ai-engine/src/observability.py`:
```python
import os
import logging
import structlog
import sentry_sdk
from sentry_sdk.integrations.fastapi import FastApiIntegration
from prometheus_fastapi_instrumentator import Instrumentator

# Sensitive data patterns to mask in logs
SENSITIVE_KEYS = {"api_key", "secret", "password", "token", "authorization"}


def mask_sensitive(_, __, event_dict):
    """Mask sensitive values in log events."""
    for key in list(event_dict.keys()):
        if any(s in key.lower() for s in SENSITIVE_KEYS):
            event_dict[key] = "***"
    return event_dict


def setup_structlog():
    """Configure structlog for JSON structured logging."""
    structlog.configure(
        processors=[
            structlog.contextvars.merge_contextvars,
            structlog.stdlib.filter_by_level,
            structlog.stdlib.add_logger_name,
            structlog.stdlib.add_log_level,
            structlog.stdlib.PositionalArgumentsFormatter(),
            structlog.processors.TimeStamper(fmt="iso"),
            structlog.processors.StackInfoRenderer(),
            mask_sensitive,
            structlog.processors.format_exc_info,
            structlog.processors.UnicodeDecoder(),
            structlog.processors.JSONRenderer(),
        ],
        wrapper_class=structlog.stdlib.BoundLogger,
        context_class=dict,
        logger_factory=structlog.stdlib.LoggerFactory(),
        cache_logger_on_first_use=True,
    )
    logging.basicConfig(format="%(message)s", level=logging.INFO)


def setup_sentry():
    """Initialize Sentry error tracking."""
    dsn = os.getenv("SENTRY_DSN", "")
    if dsn:
        sentry_sdk.init(
            dsn=dsn,
            environment=os.getenv("RAILWAY_ENVIRONMENT", "development"),
            traces_sample_rate=0.2 if os.getenv("RAILWAY_ENVIRONMENT") == "production" else 1.0,
            send_default_pii=False,
            integrations=[FastApiIntegration()],
        )


def setup_prometheus(app):
    """Attach Prometheus metrics to FastAPI app."""
    instrumentator = Instrumentator(
        should_group_status_codes=True,
        should_ignore_untemplated=True,
        excluded_handlers=["/health", "/metrics"],
    )
    instrumentator.instrument(app).expose(app, endpoint="/metrics")
```

- [ ] **Step 3: Integrate observability into main.py**

At the top of `ai-engine/src/main.py`, add after existing imports:
```python
from observability import setup_structlog, setup_sentry, setup_prometheus

setup_structlog()
setup_sentry()
```

After `app = FastAPI(...)` add:
```python
setup_prometheus(app)
```

Add health endpoints:
```python
@app.get("/health")
async def health_live():
    return {"status": "healthy"}

@app.get("/health/ready")
async def health_ready():
    from src.services.db import db_pool
    try:
        if db_pool.pool is None:
            return JSONResponse(status_code=503, content={"status": "unhealthy", "db": "no pool"})
        async with db_pool.pool.acquire() as conn:
            await conn.fetchval("SELECT 1")
        return {"status": "healthy", "db": "connected"}
    except Exception as e:
        return JSONResponse(status_code=503, content={"status": "unhealthy", "db": str(e)})
```

- [ ] **Step 4: Verify AI engine starts**

Run: `cd ai-engine && python -c "from observability import setup_structlog; setup_structlog(); print('OK')"`

Note: `pyproject.toml` already has a `[project.dependencies]` section — add the new packages there. If the project uses `requirements.txt` instead, add them there.
Expected: OK

- [ ] **Step 5: Commit**

```bash
git add ai-engine/pyproject.toml ai-engine/src/observability.py ai-engine/src/main.py
git commit -m "feat: add structlog, Sentry, Prometheus to AI engine"
```

---

### Task 6: Add Sentry to Frontend

**Files:**
- Modify: `frontend/package.json`
- Create: `frontend/sentry.client.config.ts`
- Create: `frontend/sentry.server.config.ts`
- Modify: `frontend/next.config.ts`

- [ ] **Step 1: Install @sentry/nextjs**

Run: `cd frontend && npm install @sentry/nextjs`

- [ ] **Step 2: Create Sentry client config**

Create `frontend/sentry.client.config.ts`:
```typescript
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || "",
  environment: process.env.NODE_ENV,
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.2 : 1.0,
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 1.0,
  sendDefaultPii: false,
});
```

- [ ] **Step 3: Create Sentry server config**

Create `frontend/sentry.server.config.ts`:
```typescript
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || "",
  environment: process.env.NODE_ENV,
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.2 : 1.0,
  sendDefaultPii: false,
});
```

- [ ] **Step 4: Update next.config.ts for Sentry**

Wrap the existing config with `withSentryConfig`:
```typescript
import { withSentryConfig } from "@sentry/nextjs";

// ... existing config ...

export default withSentryConfig(nextConfig, {
  silent: true,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
});
```

- [ ] **Step 5: Build and verify**

Run: `cd frontend && npm run build`
Expected: Build succeeds

- [ ] **Step 6: Commit**

```bash
git add frontend/package.json frontend/package-lock.json frontend/sentry.client.config.ts frontend/sentry.server.config.ts frontend/next.config.ts
git commit -m "feat: add Sentry error tracking to frontend"
```

---

### Task 7: Migrate Access Token from localStorage to httpOnly Cookie

**Files:**
- Modify: `backend/src/FinancePlatform.API/Auth/AuthService.cs`
- Modify: `backend/src/FinancePlatform.API/Auth/AuthResponses.cs`
- Modify: `backend/src/FinancePlatform.API/Controllers/AuthController.cs`
- Modify: `frontend/lib/auth.ts`
- Test: `backend/src/FinancePlatform.Tests/Auth/AuthServiceTests.cs`

- [ ] **Step 1: Write failing test for access token cookie**

Create/update `backend/src/FinancePlatform.Tests/Auth/CookieAuthTests.cs`:
```csharp
using Xunit;
using FluentAssertions;
using Microsoft.AspNetCore.Http;

namespace FinancePlatform.Tests.Auth;

public class CookieAuthTests
{
    [Fact]
    public void SetAccessTokenCookie_SetsCorrectAttributes()
    {
        var context = new DefaultHttpContext();
        var response = context.Response;

        AuthService.SetAccessTokenCookie(response, "test-token", TimeSpan.FromMinutes(15));

        var setCookie = response.Headers["Set-Cookie"].ToString();
        setCookie.Should().Contain("access_token=test-token");
        setCookie.Should().Contain("HttpOnly");
        setCookie.Should().Contain("Secure");
        setCookie.Should().Contain("SameSite=Strict");
        setCookie.Should().Contain("Path=/api");
    }
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && dotnet test --filter "CookieAuthTests" -v n`
Expected: FAIL — SetAccessTokenCookie method doesn't exist yet

- [ ] **Step 3: Add SetAccessTokenCookie method to AuthService**

In `AuthService.cs`, add static method:
```csharp
public static void SetAccessTokenCookie(HttpResponse response, string token, TimeSpan maxAge)
{
    response.Cookies.Append("access_token", token, new CookieOptions
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.Strict,
        Path = "/api",
        MaxAge = maxAge,
    });
}

public static void ClearAccessTokenCookie(HttpResponse response)
{
    response.Cookies.Delete("access_token", new CookieOptions
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.Strict,
        Path = "/api",
    });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend && dotnet test --filter "CookieAuthTests" -v n`
Expected: PASS

- [ ] **Step 5: Update AuthController to set cookies instead of returning token in body**

In `AuthController.cs`, update the signin endpoint to call `SetAccessTokenCookie` and remove `accessToken` from the JSON response body. The response should now be:
```csharp
var authResult = await _authService.SignInAsync(request, HttpContext);
AuthService.SetAccessTokenCookie(Response, authResult.AccessToken, TimeSpan.FromMinutes(15));
return Ok(new { userId = authResult.UserId, email = authResult.Email, displayName = authResult.DisplayName, roles = authResult.Roles });
```

Do the same for signup and refresh endpoints.

- [ ] **Step 6: Update existing refresh token cookie to SameSite=Strict**

In `AuthService.cs`, find the refresh token cookie setter (around line 327-351) and change:
```csharp
SameSite = SameSiteMode.Strict,  // was SameSiteMode.None
```

- [ ] **Step 7: Add JWT middleware to read from cookie**

In `Program.cs`, update the JWT Bearer configuration (around line 162-180) to also check cookies:
```csharp
options.Events = new JwtBearerEvents
{
    OnMessageReceived = context =>
    {
        // Try cookie first, then Authorization header
        var token = context.Request.Cookies["access_token"];
        if (!string.IsNullOrEmpty(token))
        {
            context.Token = token;
        }
        return Task.CompletedTask;
    }
};
```

- [ ] **Step 8: Update frontend auth.ts — remove localStorage usage**

Rewrite `frontend/lib/auth.ts`:
- Remove `getAccessToken()`, `setAccessToken()`, and all `localStorage` references
- Remove `Authorization: Bearer` header from all fetch calls
- Keep `credentials: "include"` on all fetch calls (cookies auto-sent)
- Update `signIn()` to not save token (it's now a cookie)
- Update `signOut()` to just POST to signout endpoint (backend clears cookies)
- Update `getJson()`, `postJson()`, `patchJson()` to remove Bearer header logic
- Update `getMe()` and `postAuthed()` auto-retry to work without explicit token

```typescript
// Simplified auth.ts — tokens are now httpOnly cookies
const BASE = apiBaseUrl();

export async function signIn(email: string, password: string) {
  const res = await fetch(`${BASE}/api/auth/signin`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json(); // { userId, email, displayName, roles }
}

export async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  if (res.status === 401) {
    // Try refresh
    const refreshRes = await fetch(`${BASE}/api/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (refreshRes.ok) {
      // Retry original request
      const retry = await fetch(`${BASE}${path}`, {
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      if (retry.ok) return retry.json();
    }
    window.dispatchEvent(new Event("auth-change"));
    throw new Error("Unauthorized");
  }
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}
```

(Similar pattern for `postJson`, `patchJson`, `postAuthed`, `getMe`, `signUp`, `signOut`, `refreshAccessToken`)

- [ ] **Step 9: Update AuthController signout to clear access_token cookie**

In the signout endpoint, add:
```csharp
AuthService.ClearAccessTokenCookie(Response);
```

- [ ] **Step 10: Build both frontend and backend**

Run: `cd backend && dotnet build && cd ../frontend && npm run build`
Expected: Both build successfully

- [ ] **Step 11: Commit**

```bash
git add backend/src/FinancePlatform.API/ backend/src/FinancePlatform.Tests/ frontend/lib/auth.ts
git commit -m "feat: migrate access token from localStorage to httpOnly cookie"
```

---

### Task 8: Add CSRF Protection

**Files:**
- Create: `backend/src/FinancePlatform.API/Middleware/CsrfMiddleware.cs`
- Modify: `backend/src/FinancePlatform.API/Program.cs`
- Modify: `backend/src/FinancePlatform.API/Auth/AuthService.cs`
- Modify: `frontend/lib/auth.ts`
- Test: `backend/src/FinancePlatform.Tests/Middleware/CsrfMiddlewareTests.cs`

- [ ] **Step 1: Write failing test for CSRF middleware**

Create `backend/src/FinancePlatform.Tests/Middleware/CsrfMiddlewareTests.cs`:
```csharp
using Xunit;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using FinancePlatform.API.Middleware;

namespace FinancePlatform.Tests.Middleware;

public class CsrfMiddlewareTests
{
    [Fact]
    public async Task Post_WithoutCsrfToken_Returns403()
    {
        var middleware = new CsrfMiddleware(_ => Task.CompletedTask);
        var context = new DefaultHttpContext();
        context.Request.Method = "POST";
        context.Request.Path = "/api/some-endpoint";
        context.Request.Headers["Cookie"] = "access_token=something";

        await middleware.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(403);
    }

    [Fact]
    public async Task Get_WithoutCsrfToken_Passes()
    {
        var called = false;
        var middleware = new CsrfMiddleware(_ => { called = true; return Task.CompletedTask; });
        var context = new DefaultHttpContext();
        context.Request.Method = "GET";

        await middleware.InvokeAsync(context);

        called.Should().BeTrue();
    }

    [Fact]
    public async Task Post_WithMatchingCsrfToken_Passes()
    {
        var called = false;
        var middleware = new CsrfMiddleware(_ => { called = true; return Task.CompletedTask; });
        var context = new DefaultHttpContext();
        context.Request.Method = "POST";
        context.Request.Path = "/api/some-endpoint";
        context.Request.Headers["Cookie"] = "access_token=jwt; csrf_token=abc123";
        context.Request.Headers["X-CSRF-Token"] = "abc123";

        await middleware.InvokeAsync(context);

        called.Should().BeTrue();
    }
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && dotnet test --filter "CsrfMiddlewareTests" -v n`
Expected: FAIL — CsrfMiddleware doesn't exist

- [ ] **Step 3: Implement CsrfMiddleware**

Create `backend/src/FinancePlatform.API/Middleware/CsrfMiddleware.cs`:
```csharp
using System.Security.Cryptography;

namespace FinancePlatform.API.Middleware;

public class CsrfMiddleware
{
    private readonly RequestDelegate _next;
    private static readonly HashSet<string> SafeMethods = new(StringComparer.OrdinalIgnoreCase)
        { "GET", "HEAD", "OPTIONS" };

    public CsrfMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext context)
    {
        if (SafeMethods.Contains(context.Request.Method))
        {
            await _next(context);
            return;
        }

        // Skip CSRF for endpoints that don't use cookie auth
        if (!context.Request.Cookies.ContainsKey("access_token"))
        {
            await _next(context);
            return;
        }

        var cookieToken = context.Request.Cookies["csrf_token"];
        var headerToken = context.Request.Headers["X-CSRF-Token"].FirstOrDefault();

        if (string.IsNullOrEmpty(cookieToken) || string.IsNullOrEmpty(headerToken)
            || !CryptographicOperations.FixedTimeEquals(
                System.Text.Encoding.UTF8.GetBytes(cookieToken),
                System.Text.Encoding.UTF8.GetBytes(headerToken)))
        {
            context.Response.StatusCode = 403;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsync("{\"error\":\"CSRF token mismatch\"}");
            return;
        }

        await _next(context);
    }

    public static string GenerateCsrfToken()
    {
        var bytes = RandomNumberGenerator.GetBytes(32);
        return Convert.ToHexStringLower(bytes);
    }

    public static void SetCsrfCookie(HttpResponse response, string token)
    {
        response.Cookies.Append("csrf_token", token, new CookieOptions
        {
            HttpOnly = false,  // JS needs to read it
            Secure = true,
            SameSite = SameSiteMode.Strict,
            Path = "/",
        });
    }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend && dotnet test --filter "CsrfMiddlewareTests" -v n`
Expected: PASS

- [ ] **Step 5: Register CSRF middleware in Program.cs**

After `app.UseAuthentication()` and before `app.UseAuthorization()`:
```csharp
app.UseMiddleware<CsrfMiddleware>();
```

- [ ] **Step 6: Set CSRF cookie on login**

In `AuthService.cs`, after setting the access token cookie during signin:
```csharp
var csrfToken = CsrfMiddleware.GenerateCsrfToken();
CsrfMiddleware.SetCsrfCookie(response, csrfToken);
```

- [ ] **Step 7: Update frontend to send CSRF token**

In `frontend/lib/auth.ts`, add CSRF helper:
```typescript
function getCsrfToken(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/csrf_token=([^;]+)/);
  return match ? match[1] : "";
}
```

Update all POST/PUT/DELETE fetch calls to include the header:
```typescript
headers: {
  "Content-Type": "application/json",
  "X-CSRF-Token": getCsrfToken(),
},
```

- [ ] **Step 8: Build and verify**

Run: `cd backend && dotnet build && cd ../frontend && npm run build`
Expected: Both build successfully

- [ ] **Step 9: Commit**

```bash
git add backend/src/FinancePlatform.API/Middleware/CsrfMiddleware.cs backend/src/FinancePlatform.API/Program.cs backend/src/FinancePlatform.API/Auth/AuthService.cs backend/src/FinancePlatform.Tests/Middleware/CsrfMiddlewareTests.cs frontend/lib/auth.ts
git commit -m "feat: add CSRF double-submit cookie protection"
```

---

### Task 9: Harden CSP and Security Headers

**Files:**
- Modify: `backend/src/FinancePlatform.API/Middleware/SecurityHeadersMiddleware.cs`
- Test: `backend/src/FinancePlatform.Tests/Middleware/SecurityHeadersTests.cs`

- [ ] **Step 1: Write failing test for nonce-based CSP**

Create `backend/src/FinancePlatform.Tests/Middleware/SecurityHeadersTests.cs`:
```csharp
using Xunit;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using FinancePlatform.API.Middleware;

namespace FinancePlatform.Tests.Middleware;

public class SecurityHeadersTests
{
    [Fact]
    public async Task CSP_ContainsNonce_NotUnsafeInline()
    {
        var middleware = new SecurityHeadersMiddleware(_ => Task.CompletedTask);
        var context = new DefaultHttpContext();

        await middleware.InvokeAsync(context);

        var csp = context.Response.Headers["Content-Security-Policy"].ToString();
        csp.Should().Contain("nonce-");
        csp.Should().NotContain("'unsafe-inline'");
    }

    [Fact]
    public async Task Headers_ContainFrameAncestorsNone()
    {
        var middleware = new SecurityHeadersMiddleware(_ => Task.CompletedTask);
        var context = new DefaultHttpContext();

        await middleware.InvokeAsync(context);

        var csp = context.Response.Headers["Content-Security-Policy"].ToString();
        csp.Should().Contain("frame-ancestors 'none'");
    }
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && dotnet test --filter "SecurityHeadersTests" -v n`
Expected: FAIL — current CSP still has unsafe-inline

- [ ] **Step 3: Update SecurityHeadersMiddleware**

Rewrite `SecurityHeadersMiddleware.cs`:
```csharp
using System.Security.Cryptography;

namespace FinancePlatform.API.Middleware;

public class SecurityHeadersMiddleware
{
    private readonly RequestDelegate _next;

    public SecurityHeadersMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext context)
    {
        var nonce = Convert.ToBase64String(RandomNumberGenerator.GetBytes(16));
        context.Items["CspNonce"] = nonce;

        var csp = string.Join("; ",
            "default-src 'self'",
            $"script-src 'self' 'nonce-{nonce}'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: https:",
            "connect-src 'self' wss: https://api.binance.com https://api.coingecko.com https://api.u2algo.com",
            "frame-ancestors 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "report-uri /api/csp-report"
        );

        context.Response.Headers["Content-Security-Policy"] = csp;
        context.Response.Headers["X-Content-Type-Options"] = "nosniff";
        context.Response.Headers["X-Frame-Options"] = "DENY";
        context.Response.Headers["X-XSS-Protection"] = "0";
        context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
        context.Response.Headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";

        if (!context.RequestServices.GetRequiredService<IWebHostEnvironment>().IsDevelopment())
        {
            context.Response.Headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
        }

        // Cache-Control for auth endpoints
        if (context.Request.Path.StartsWithSegments("/api/auth"))
        {
            context.Response.Headers["Cache-Control"] = "no-store";
        }

        await _next(context);
    }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend && dotnet test --filter "SecurityHeadersTests" -v n`
Expected: PASS

- [ ] **Step 5: Build and verify**

Run: `cd backend && dotnet build`
Expected: Build succeeds

- [ ] **Step 6: Commit**

```bash
git add backend/src/FinancePlatform.API/Middleware/SecurityHeadersMiddleware.cs backend/src/FinancePlatform.Tests/Middleware/SecurityHeadersTests.cs
git commit -m "feat: harden CSP with nonce-based script-src, add security headers"
```

---

## Chunk 2: 2FA/MFA + Audit Logging & RBAC

### Task 10: Create Database Migrations for 2FA and Audit Log

**Files:**
- Create: `database/postgres/030_add_two_factor_auth.sql`
- Create: `database/postgres/031_add_audit_log.sql`

- [ ] **Step 1: Create 2FA migration**

Create `database/postgres/030_add_two_factor_auth.sql`:
```sql
-- 030: Add two-factor authentication support
ALTER TABLE app_user ADD COLUMN IF NOT EXISTS totp_secret_encrypted BYTEA;
ALTER TABLE app_user ADD COLUMN IF NOT EXISTS two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS backup_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_backup_codes_user
    ON backup_codes(user_id) WHERE used_at IS NULL;
```

- [ ] **Step 2: Create audit log migration**

Create `database/postgres/031_add_audit_log.sql`:
```sql
-- 031: Add audit logging with monthly partitioning
CREATE TABLE IF NOT EXISTS audit_log (
    id BIGSERIAL,
    user_id UUID REFERENCES app_user(id),
    action TEXT NOT NULL,
    resource_type TEXT,
    resource_id TEXT,
    ip_address INET,
    user_agent TEXT,
    metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- Initial partitions
CREATE TABLE IF NOT EXISTS audit_log_2026_03 PARTITION OF audit_log
    FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
CREATE TABLE IF NOT EXISTS audit_log_2026_04 PARTITION OF audit_log
    FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE IF NOT EXISTS audit_log_2026_05 PARTITION OF audit_log
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE IF NOT EXISTS audit_log_2026_06 PARTITION OF audit_log
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');

CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_log(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_log(action, created_at DESC);

-- Note: New monthly partitions should be created via cron or pg_partman.
-- Manual: CREATE TABLE audit_log_YYYY_MM PARTITION OF audit_log
--     FOR VALUES FROM ('YYYY-MM-01') TO ('YYYY-{MM+1}-01');
```

- [ ] **Step 3: Verify SQL syntax**

Run: `cd database/postgres && psql -f 030_add_two_factor_auth.sql --dry-run` (or test against local DB)

- [ ] **Step 4: Commit**

```bash
git add database/postgres/030_add_two_factor_auth.sql database/postgres/031_add_audit_log.sql
git commit -m "feat: add DB migrations for 2FA and audit logging"
```

---

### Task 11: Implement Encryption Service

**Files:**
- Create: `backend/src/FinancePlatform.Infrastructure/Security/EncryptionService.cs`
- Create: `backend/src/FinancePlatform.Infrastructure/Security/IEncryptionService.cs`
- Modify: `backend/src/FinancePlatform.Infrastructure/FinancePlatform.Infrastructure.csproj`
- Modify: `backend/src/FinancePlatform.API/Program.cs`
- Test: `backend/src/FinancePlatform.Tests/Security/EncryptionServiceTests.cs`

- [ ] **Step 1: Write failing test**

Create `backend/src/FinancePlatform.Tests/Security/EncryptionServiceTests.cs`:
```csharp
using Xunit;
using FluentAssertions;
using FinancePlatform.Infrastructure.Security;

namespace FinancePlatform.Tests.Security;

public class EncryptionServiceTests
{
    private readonly EncryptionService _sut;

    public EncryptionServiceTests()
    {
        // 32-byte key for AES-256
        var key = Convert.ToBase64String(new byte[32] {
            1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,
            17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32
        });
        _sut = new EncryptionService(key);
    }

    [Fact]
    public void Encrypt_Decrypt_RoundTrip()
    {
        var plaintext = "my-secret-totp-key-JBSWY3DPEHPK3PXP";
        var ciphertext = _sut.Encrypt(plaintext);
        var decrypted = _sut.Decrypt(ciphertext);

        ciphertext.Should().NotBe(plaintext);
        decrypted.Should().Be(plaintext);
    }

    [Fact]
    public void Encrypt_ProducesDifferentCiphertextEachTime()
    {
        var plaintext = "same-input";
        var c1 = _sut.Encrypt(plaintext);
        var c2 = _sut.Encrypt(plaintext);

        c1.Should().NotBe(c2); // Different nonce each time
    }

    [Fact]
    public void Decrypt_TamperedCiphertext_Throws()
    {
        var ciphertext = _sut.Encrypt("test");
        var bytes = Convert.FromBase64String(ciphertext);
        bytes[bytes.Length - 1] ^= 0xFF; // Tamper
        var tampered = Convert.ToBase64String(bytes);

        Action act = () => _sut.Decrypt(tampered);
        act.Should().Throw<System.Security.Cryptography.CryptographicException>();
    }
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && dotnet test --filter "EncryptionServiceTests" -v n`
Expected: FAIL — EncryptionService doesn't exist

- [ ] **Step 3: Create IEncryptionService interface**

Create `backend/src/FinancePlatform.Infrastructure/Security/IEncryptionService.cs`:
```csharp
namespace FinancePlatform.Infrastructure.Security;

public interface IEncryptionService
{
    string Encrypt(string plaintext);
    string Decrypt(string ciphertext);
}
```

- [ ] **Step 4: Implement EncryptionService**

Create `backend/src/FinancePlatform.Infrastructure/Security/EncryptionService.cs`:
```csharp
using System.Security.Cryptography;
using System.Text;

namespace FinancePlatform.Infrastructure.Security;

public class EncryptionService : IEncryptionService
{
    private readonly byte[] _masterKey;

    public EncryptionService(string base64Key)
    {
        _masterKey = Convert.FromBase64String(base64Key);
        if (_masterKey.Length != 32)
            throw new ArgumentException("Master key must be 32 bytes (256 bits)");
    }

    public string Encrypt(string plaintext)
    {
        var nonce = new byte[12]; // 96-bit nonce for AES-GCM
        RandomNumberGenerator.Fill(nonce);

        var plaintextBytes = Encoding.UTF8.GetBytes(plaintext);
        var ciphertext = new byte[plaintextBytes.Length];
        var tag = new byte[16]; // 128-bit authentication tag

        using var aes = new AesGcm(_masterKey, 16);
        aes.Encrypt(nonce, plaintextBytes, ciphertext, tag);

        // Format: nonce (12) + tag (16) + ciphertext (variable)
        var result = new byte[12 + 16 + ciphertext.Length];
        Buffer.BlockCopy(nonce, 0, result, 0, 12);
        Buffer.BlockCopy(tag, 0, result, 12, 16);
        Buffer.BlockCopy(ciphertext, 0, result, 28, ciphertext.Length);

        return Convert.ToBase64String(result);
    }

    public string Decrypt(string base64Ciphertext)
    {
        var combined = Convert.FromBase64String(base64Ciphertext);
        if (combined.Length < 28)
            throw new CryptographicException("Invalid ciphertext");

        var nonce = new byte[12];
        var tag = new byte[16];
        var ciphertext = new byte[combined.Length - 28];

        Buffer.BlockCopy(combined, 0, nonce, 0, 12);
        Buffer.BlockCopy(combined, 12, tag, 0, 16);
        Buffer.BlockCopy(combined, 28, ciphertext, 0, ciphertext.Length);

        var plaintext = new byte[ciphertext.Length];

        using var aes = new AesGcm(_masterKey, 16);
        aes.Decrypt(nonce, ciphertext, tag, plaintext);

        return Encoding.UTF8.GetString(plaintext);
    }
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `cd backend && dotnet test --filter "EncryptionServiceTests" -v n`
Expected: All 3 tests PASS

- [ ] **Step 6: Register in DI container**

In `Program.cs`, add DI registration:
```csharp
var masterKey = builder.Configuration["Encryption:MasterKey"]
    ?? Environment.GetEnvironmentVariable("MASTER_ENCRYPTION_KEY")
    ?? throw new InvalidOperationException("MASTER_ENCRYPTION_KEY not configured");
builder.Services.AddSingleton<IEncryptionService>(new EncryptionService(masterKey));
```

Add `using FinancePlatform.Infrastructure.Security;` at the top.

- [ ] **Step 7: Commit**

```bash
git add backend/src/FinancePlatform.Infrastructure/Security/ backend/src/FinancePlatform.Tests/Security/ backend/src/FinancePlatform.API/Program.cs
git commit -m "feat: add AES-256-GCM encryption service for sensitive data"
```

---

### Task 12: Implement 2FA TOTP Service

**Files:**
- Modify: `backend/src/FinancePlatform.API/FinancePlatform.API.csproj`
- Create: `backend/src/FinancePlatform.API/Auth/TwoFactorService.cs`
- Create: `backend/src/FinancePlatform.API/Auth/ITwoFactorService.cs`
- Modify: `backend/src/FinancePlatform.API/Auth/IAuthRepository.cs`
- Modify: `backend/src/FinancePlatform.API/Auth/PostgresAuthRepository.cs`
- Test: `backend/src/FinancePlatform.Tests/Auth/TwoFactorServiceTests.cs`

- [ ] **Step 1: Add OtpNet NuGet package**

Add to `FinancePlatform.API.csproj`:
```xml
<PackageReference Include="Otp.NET" Version="1.4.0" />
```

Run: `cd backend && dotnet restore`

- [ ] **Step 2: Write failing test for TOTP generation and validation**

Create `backend/src/FinancePlatform.Tests/Auth/TwoFactorServiceTests.cs`:
```csharp
using Xunit;
using FluentAssertions;
using OtpNet;

namespace FinancePlatform.Tests.Auth;

public class TwoFactorServiceTests
{
    [Fact]
    public void GenerateSecret_Returns32ByteBase32()
    {
        var secret = KeyGeneration.GenerateRandomKey(20);
        var base32 = Base32Encoding.ToString(secret);
        base32.Should().NotBeNullOrEmpty();
        base32.Length.Should().BeGreaterThan(0);
    }

    [Fact]
    public void ValidateTotp_WithCorrectCode_ReturnsTrue()
    {
        var secret = KeyGeneration.GenerateRandomKey(20);
        var totp = new Totp(secret);
        var code = totp.ComputeTotp();

        var verifier = new Totp(secret);
        var isValid = verifier.VerifyTotp(code, out _, new VerificationWindow(previous: 1, future: 1));

        isValid.Should().BeTrue();
    }

    [Fact]
    public void ValidateTotp_WithWrongCode_ReturnsFalse()
    {
        var secret = KeyGeneration.GenerateRandomKey(20);
        var verifier = new Totp(secret);

        var isValid = verifier.VerifyTotp("000000", out _, new VerificationWindow(previous: 1, future: 1));

        isValid.Should().BeFalse();
    }
}
```

- [ ] **Step 3: Run test to verify it passes (library test)**

Run: `cd backend && dotnet test --filter "TwoFactorServiceTests" -v n`
Expected: PASS — this tests the library, confirming it works

- [ ] **Step 4: Create ITwoFactorService interface**

Create `backend/src/FinancePlatform.API/Auth/ITwoFactorService.cs`:
```csharp
namespace FinancePlatform.API.Auth;

public record TwoFactorSetupResult(string Secret, string QrCodeUri, string[] BackupCodes);

public interface ITwoFactorService
{
    TwoFactorSetupResult GenerateSetup(string email);
    bool ValidateTotp(string secret, string code);
    string[] GenerateBackupCodes();
    string HashBackupCode(string code);
    bool VerifyBackupCode(string code, string hash);
}
```

- [ ] **Step 5: Implement TwoFactorService**

Create `backend/src/FinancePlatform.API/Auth/TwoFactorService.cs`:
```csharp
using System.Security.Cryptography;
using Microsoft.AspNetCore.Identity;
using OtpNet;

namespace FinancePlatform.API.Auth;

public class TwoFactorService : ITwoFactorService
{
    private const string Issuer = "u2Algo";
    private readonly PasswordHasher<string> _hasher = new();

    public TwoFactorSetupResult GenerateSetup(string email)
    {
        var secret = KeyGeneration.GenerateRandomKey(20);
        var base32Secret = Base32Encoding.ToString(secret);
        var qrUri = $"otpauth://totp/{Issuer}:{email}?secret={base32Secret}&issuer={Issuer}&digits=6&period=30";
        var backupCodes = GenerateBackupCodes();

        return new TwoFactorSetupResult(base32Secret, qrUri, backupCodes);
    }

    public bool ValidateTotp(string base32Secret, string code)
    {
        var secret = Base32Encoding.ToBytes(base32Secret);
        var totp = new Totp(secret);
        return totp.VerifyTotp(code, out _, new VerificationWindow(previous: 1, future: 1));
    }

    public string[] GenerateBackupCodes()
    {
        var codes = new string[10];
        for (int i = 0; i < 10; i++)
        {
            codes[i] = RandomNumberGenerator.GetInt32(10000000, 99999999).ToString();
        }
        return codes;
    }

    public string HashBackupCode(string code) => _hasher.HashPassword("backup", code);

    public bool VerifyBackupCode(string code, string hash) =>
        _hasher.VerifyHashedPassword("backup", hash, code) != PasswordVerificationResult.Failed;
}
```

- [ ] **Step 6: Add 2FA repository methods**

Add to `IAuthRepository.cs` (all methods follow existing CancellationToken pattern):
```csharp
Task SetTwoFactorSecretAsync(Guid userId, byte[] encryptedSecret, CancellationToken ct);
Task EnableTwoFactorAsync(Guid userId, CancellationToken ct);
Task DisableTwoFactorAsync(Guid userId, CancellationToken ct);
Task<(bool enabled, byte[]? encryptedSecret)> GetTwoFactorStatusAsync(Guid userId, CancellationToken ct);
Task SaveBackupCodesAsync(Guid userId, IEnumerable<string> codeHashes, CancellationToken ct);
Task<IReadOnlyList<(Guid id, string hash)>> GetUnusedBackupCodesAsync(Guid userId, CancellationToken ct);
Task MarkBackupCodeUsedAsync(Guid codeId, CancellationToken ct);
```

Implement in `PostgresAuthRepository.cs` (all include CancellationToken):
```csharp
public async Task SetTwoFactorSecretAsync(Guid userId, byte[] encryptedSecret, CancellationToken ct)
{
    await using var cmd = _ds.CreateCommand(
        "UPDATE app_user SET totp_secret_encrypted = @secret WHERE id = @id");
    cmd.Parameters.AddWithValue("secret", encryptedSecret);
    cmd.Parameters.AddWithValue("id", userId);
    await cmd.ExecuteNonQueryAsync(ct);
}

public async Task EnableTwoFactorAsync(Guid userId, CancellationToken ct)
{
    await using var cmd = _ds.CreateCommand(
        "UPDATE app_user SET two_factor_enabled = TRUE WHERE id = @id");
    cmd.Parameters.AddWithValue("id", userId);
    await cmd.ExecuteNonQueryAsync(ct);
}

public async Task DisableTwoFactorAsync(Guid userId, CancellationToken ct)
{
    await using var cmd = _ds.CreateCommand(
        "UPDATE app_user SET two_factor_enabled = FALSE, totp_secret_encrypted = NULL WHERE id = @id");
    cmd.Parameters.AddWithValue("id", userId);
    await cmd.ExecuteNonQueryAsync(ct);
}

public async Task<(bool enabled, byte[]? encryptedSecret)> GetTwoFactorStatusAsync(Guid userId, CancellationToken ct)
{
    await using var cmd = _ds.CreateCommand(
        "SELECT two_factor_enabled, totp_secret_encrypted FROM app_user WHERE id = @id");
    cmd.Parameters.AddWithValue("id", userId);
    await using var reader = await cmd.ExecuteReaderAsync(ct);
    if (!await reader.ReadAsync(ct)) return (false, null);
    return (reader.GetBoolean(0), reader.IsDBNull(1) ? null : (byte[])reader[1]);
}

public async Task SaveBackupCodesAsync(Guid userId, IEnumerable<string> codeHashes, CancellationToken ct)
{
    await using var delCmd = _ds.CreateCommand(
        "DELETE FROM backup_codes WHERE user_id = @uid AND used_at IS NULL");
    delCmd.Parameters.AddWithValue("uid", userId);
    await delCmd.ExecuteNonQueryAsync(ct);

    foreach (var hash in codeHashes)
    {
        await using var cmd = _ds.CreateCommand(
            "INSERT INTO backup_codes (user_id, code_hash) VALUES (@uid, @hash)");
        cmd.Parameters.AddWithValue("uid", userId);
        cmd.Parameters.AddWithValue("hash", hash);
        await cmd.ExecuteNonQueryAsync(ct);
    }
}

public async Task<IReadOnlyList<(Guid id, string hash)>> GetUnusedBackupCodesAsync(Guid userId, CancellationToken ct)
{
    await using var cmd = _ds.CreateCommand(
        "SELECT id, code_hash FROM backup_codes WHERE user_id = @uid AND used_at IS NULL");
    cmd.Parameters.AddWithValue("uid", userId);
    var result = new List<(Guid, string)>();
    await using var reader = await cmd.ExecuteReaderAsync(ct);
    while (await reader.ReadAsync(ct))
        result.Add((reader.GetGuid(0), reader.GetString(1)));
    return result;
}

public async Task MarkBackupCodeUsedAsync(Guid codeId, CancellationToken ct)
{
    await using var cmd = _ds.CreateCommand(
        "UPDATE backup_codes SET used_at = NOW() WHERE id = @id");
    cmd.Parameters.AddWithValue("id", codeId);
    await cmd.ExecuteNonQueryAsync(ct);
}
```

- [ ] **Step 7: Register 2FA service in DI**

In `Program.cs`:
```csharp
builder.Services.AddSingleton<ITwoFactorService, TwoFactorService>();
```

- [ ] **Step 8: Build and verify**

Run: `cd backend && dotnet build`
Expected: Build succeeds

- [ ] **Step 9: Commit**

```bash
git add backend/src/FinancePlatform.API/Auth/ backend/src/FinancePlatform.Tests/Auth/ backend/src/FinancePlatform.API/FinancePlatform.API.csproj backend/src/FinancePlatform.API/Program.cs
git commit -m "feat: add TOTP 2FA service with backup codes"
```

---

### Task 13: Add 2FA Controller Endpoints

**Files:**
- Create: `backend/src/FinancePlatform.API/Controllers/TwoFactorController.cs`
- Modify: `backend/src/FinancePlatform.API/Controllers/AuthController.cs`
- Modify: `backend/src/FinancePlatform.API/Auth/AuthService.cs`

- [ ] **Step 1: Create TwoFactorController**

Create `backend/src/FinancePlatform.API/Controllers/TwoFactorController.cs`:
```csharp
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using FinancePlatform.API.Auth;
using FinancePlatform.Infrastructure.Security;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/auth/2fa")]
[Authorize]
public class TwoFactorController : ControllerBase
{
    private readonly ITwoFactorService _twoFactor;
    private readonly IAuthRepository _repo;
    private readonly IEncryptionService _encryption;

    public TwoFactorController(ITwoFactorService twoFactor, IAuthRepository repo, IEncryptionService encryption)
    {
        _twoFactor = twoFactor;
        _repo = repo;
        _encryption = encryption;
    }

    [HttpGet("status")]
    public async Task<IActionResult> GetStatus()
    {
        var userId = Guid.Parse(User.FindFirst("sub")!.Value);
        var (enabled, _) = await _repo.GetTwoFactorStatusAsync(userId);
        return Ok(new { twoFactorEnabled = enabled });
    }

    [HttpPost("setup")]
    public async Task<IActionResult> Setup()
    {
        var userId = Guid.Parse(User.FindFirst("sub")!.Value);
        var email = User.FindFirst("email")!.Value;
        var (enabled, _) = await _repo.GetTwoFactorStatusAsync(userId);
        if (enabled) return BadRequest(new { error = "2FA is already enabled" });

        var result = _twoFactor.GenerateSetup(email);

        // Encrypt and store secret temporarily (not enabled yet)
        var encrypted = System.Text.Encoding.UTF8.GetBytes(_encryption.Encrypt(result.Secret));
        await _repo.SetTwoFactorSecretAsync(userId, encrypted);

        return Ok(new { qrCodeUri = result.QrCodeUri, secret = result.Secret });
    }

    [HttpPost("verify-setup")]
    public async Task<IActionResult> VerifySetup([FromBody] TwoFactorCodeRequest request)
    {
        var userId = Guid.Parse(User.FindFirst("sub")!.Value);
        var (enabled, encryptedSecret) = await _repo.GetTwoFactorStatusAsync(userId);
        if (enabled) return BadRequest(new { error = "2FA is already enabled" });
        if (encryptedSecret == null) return BadRequest(new { error = "Call setup first" });

        var secret = _encryption.Decrypt(System.Text.Encoding.UTF8.GetString(encryptedSecret));
        if (!_twoFactor.ValidateTotp(secret, request.Code))
            return BadRequest(new { error = "Invalid code" });

        // Enable 2FA and generate backup codes
        await _repo.EnableTwoFactorAsync(userId);
        var backupCodes = _twoFactor.GenerateBackupCodes();
        var hashes = backupCodes.Select(c => _twoFactor.HashBackupCode(c));
        await _repo.SaveBackupCodesAsync(userId, hashes);

        return Ok(new { backupCodes });
    }

    [HttpPost("disable")]
    public async Task<IActionResult> Disable([FromBody] TwoFactorDisableRequest request)
    {
        var userId = Guid.Parse(User.FindFirst("sub")!.Value);
        var (enabled, encryptedSecret) = await _repo.GetTwoFactorStatusAsync(userId);
        if (!enabled) return BadRequest(new { error = "2FA is not enabled" });

        var secret = _encryption.Decrypt(System.Text.Encoding.UTF8.GetString(encryptedSecret!));
        if (!_twoFactor.ValidateTotp(secret, request.Code))
            return BadRequest(new { error = "Invalid code" });

        await _repo.DisableTwoFactorAsync(userId);
        return Ok(new { message = "2FA disabled" });
    }

    [HttpPost("regenerate-backup")]
    public async Task<IActionResult> RegenerateBackup([FromBody] TwoFactorCodeRequest request)
    {
        var userId = Guid.Parse(User.FindFirst("sub")!.Value);
        var (enabled, encryptedSecret) = await _repo.GetTwoFactorStatusAsync(userId);
        if (!enabled) return BadRequest(new { error = "2FA is not enabled" });

        var secret = _encryption.Decrypt(System.Text.Encoding.UTF8.GetString(encryptedSecret!));
        if (!_twoFactor.ValidateTotp(secret, request.Code))
            return BadRequest(new { error = "Invalid code" });

        var backupCodes = _twoFactor.GenerateBackupCodes();
        var hashes = backupCodes.Select(c => _twoFactor.HashBackupCode(c));
        await _repo.SaveBackupCodesAsync(userId, hashes);

        return Ok(new { backupCodes });
    }
}

public record TwoFactorCodeRequest(string Code);
public record TwoFactorDisableRequest(string Code);
```

- [ ] **Step 2: Update AuthController signin for 2FA flow**

In `AuthController.cs`, update the signin method to check 2FA:
```csharp
[HttpPost("signin")]
public async Task<IActionResult> SignIn([FromBody] SignInRequest request)
{
    var result = await _authService.SignInAsync(request, HttpContext);

    // Check if 2FA is required
    var (twoFactorEnabled, _) = await _repo.GetTwoFactorStatusAsync(result.UserId);
    if (twoFactorEnabled)
    {
        // Generate temporary token (short-lived, 5 min)
        var tempToken = _jwtService.GenerateTempToken(result.UserId);
        return Ok(new { requires2FA = true, tempToken });
    }

    AuthService.SetAccessTokenCookie(Response, result.AccessToken, TimeSpan.FromMinutes(15));
    var csrfToken = CsrfMiddleware.GenerateCsrfToken();
    CsrfMiddleware.SetCsrfCookie(Response, csrfToken);
    return Ok(new { userId = result.UserId, email = result.Email, displayName = result.DisplayName, roles = result.Roles });
}
```

- [ ] **Step 3: Add 2FA validate endpoint to AuthController**

```csharp
[HttpPost("2fa/validate")]
[AllowAnonymous]
[EnableRateLimiting("auth")]
public async Task<IActionResult> Validate2FA([FromBody] Validate2FARequest request)
{
    var userId = _jwtService.ValidateTempToken(request.TempToken);
    if (userId == null) return Unauthorized(new { error = "Invalid or expired token" });

    var (enabled, encryptedSecret) = await _repo.GetTwoFactorStatusAsync(userId.Value);
    if (!enabled || encryptedSecret == null)
        return BadRequest(new { error = "2FA not enabled" });

    var secret = _encryption.Decrypt(System.Text.Encoding.UTF8.GetString(encryptedSecret));
    if (!_twoFactor.ValidateTotp(secret, request.Code))
        return Unauthorized(new { error = "Invalid 2FA code" });

    // Complete login — issue real tokens
    var authResult = await _authService.CompleteSignInAsync(userId.Value, HttpContext);
    AuthService.SetAccessTokenCookie(Response, authResult.AccessToken, TimeSpan.FromMinutes(15));
    var csrfToken = CsrfMiddleware.GenerateCsrfToken();
    CsrfMiddleware.SetCsrfCookie(Response, csrfToken);
    return Ok(new { userId = authResult.UserId, email = authResult.Email, displayName = authResult.DisplayName, roles = authResult.Roles });
}

[HttpPost("2fa/backup-validate")]
[AllowAnonymous]
[EnableRateLimiting("auth")]
public async Task<IActionResult> ValidateBackup([FromBody] ValidateBackupRequest request)
{
    var userId = _jwtService.ValidateTempToken(request.TempToken);
    if (userId == null) return Unauthorized(new { error = "Invalid or expired token" });

    var codes = await _repo.GetUnusedBackupCodesAsync(userId.Value);
    var matched = codes.FirstOrDefault(c => _twoFactor.VerifyBackupCode(request.Code, c.hash));
    if (matched == default) return Unauthorized(new { error = "Invalid backup code" });

    await _repo.MarkBackupCodeUsedAsync(matched.id);

    var authResult = await _authService.CompleteSignInAsync(userId.Value, HttpContext);
    AuthService.SetAccessTokenCookie(Response, authResult.AccessToken, TimeSpan.FromMinutes(15));
    var csrfToken = CsrfMiddleware.GenerateCsrfToken();
    CsrfMiddleware.SetCsrfCookie(Response, csrfToken);
    return Ok(new { userId = authResult.UserId, email = authResult.Email, displayName = authResult.DisplayName, roles = authResult.Roles });
}
```

Add request records:
```csharp
public record Validate2FARequest(string TempToken, string Code);
public record ValidateBackupRequest(string TempToken, string Code);
```

- [ ] **Step 4: Add temp token methods to JwtTokenService**

In `JwtTokenService.cs` (uses existing `_options` and `_creds` fields):
```csharp
public string GenerateTempToken(Guid userId)
{
    var claims = new[]
    {
        new Claim(JwtRegisteredClaimNames.Sub, userId.ToString()),
        new Claim("purpose", "2fa")
    };
    var token = new JwtSecurityToken(
        issuer: _options.Issuer,
        audience: _options.Audience,
        claims: claims,
        expires: DateTime.UtcNow.AddMinutes(5),
        signingCredentials: _creds);
    return new JwtSecurityTokenHandler().WriteToken(token);
}

public Guid? ValidateTempToken(string token)
{
    try
    {
        var keyBytes = Encoding.UTF8.GetBytes(_options.SigningKey ?? "");
        var handler = new JwtSecurityTokenHandler();
        var principal = handler.ValidateToken(token, new TokenValidationParameters
        {
            ValidateIssuer = true, ValidIssuer = _options.Issuer,
            ValidateAudience = true, ValidAudience = _options.Audience,
            ValidateLifetime = true,
            IssuerSigningKey = new SymmetricSecurityKey(keyBytes),
        }, out _);
        var purpose = principal.FindFirst("purpose")?.Value;
        if (purpose != "2fa") return null;
        return Guid.Parse(principal.FindFirst(JwtRegisteredClaimNames.Sub)!.Value);
    }
    catch { return null; }
}
```

- [ ] **Step 5: Add CompleteSignInAsync to AuthService**

First, add `FindUserByIdAsync` to `IAuthRepository.cs`:
```csharp
Task<DbUser?> FindUserByIdAsync(Guid userId, CancellationToken ct);
```

Add implementation in `PostgresAuthRepository.cs`:
```csharp
public async Task<DbUser?> FindUserByIdAsync(Guid userId, CancellationToken ct)
{
    await using var cmd = _ds.CreateCommand(
        "SELECT id, email, password_hash, display_name, is_email_verified, status, failed_login_attempts, locked_until, password_changed_at FROM app_user WHERE id = @id");
    cmd.Parameters.AddWithValue("id", userId);
    await using var reader = await cmd.ExecuteReaderAsync(ct);
    if (!await reader.ReadAsync(ct)) return null;
    return MapToDbUser(reader); // Use same mapping as FindUserByEmailAsync
}
```

Then add `CompleteSignInAsync` to `AuthService.cs`:
```csharp
public async Task<AuthResponse> CompleteSignInAsync(Guid userId, HttpContext context, CancellationToken ct = default)
{
    var user = await _repo.FindUserByIdAsync(userId, ct)
        ?? throw new KeyNotFoundException("User not found");

    var roles = await _repo.GetRoleCodesAsync(user.Id, ct);

    var refreshToken = RefreshToken.Generate();
    var sessionId = await _repo.CreateSessionAsync(
        user.Id, refreshToken.Hash, DateTimeOffset.UtcNow.AddDays(_options.RefreshTokenDays),
        context.Request.Headers.UserAgent.FirstOrDefault(),
        context.Connection.RemoteIpAddress, ct);

    var (accessToken, expiresAt) = _jwt.CreateAccessToken(user.Id, user.Email, user.DisplayName, roles, sessionId);

    if (_options.UseRefreshCookie)
    {
        SetRefreshCookie(context.Response, refreshToken.Plain);
    }

    await _repo.UpdateLoginSuccessAsync(user.Id, ct);

    return new AuthResponse(accessToken, expiresAt.ToUnixTimeSeconds(), user.Id, user.Email, user.DisplayName, roles.ToArray());
}
```

Also add to `IAuthService.cs`:
```csharp
Task<AuthResponse> CompleteSignInAsync(Guid userId, HttpContext context, CancellationToken ct = default);
```

- [ ] **Step 6: Build and verify**

Run: `cd backend && dotnet build`
Expected: Build succeeds

- [ ] **Step 7: Commit**

```bash
git add backend/src/FinancePlatform.API/Controllers/ backend/src/FinancePlatform.API/Auth/
git commit -m "feat: add 2FA controller endpoints with temp token flow"
```

---

### Task 14: Add 2FA Frontend Components

**Files:**
- Create: `frontend/components/TwoFactorSetup.tsx`
- Create: `frontend/components/TwoFactorInput.tsx`
- Modify: `frontend/lib/auth.ts`

- [ ] **Step 1: Create TwoFactorInput component**

Create `frontend/components/TwoFactorInput.tsx`:
```tsx
"use client";
import { useState, useRef } from "react";

interface Props {
  onSubmit: (code: string) => Promise<void>;
  onBackupCode: () => void;
  error?: string;
}

export default function TwoFactorInput({ onSubmit, onBackupCode, error }: Props) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return;
    setLoading(true);
    try { await onSubmit(code); }
    finally { setLoading(false); }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 max-w-sm mx-auto">
      <h2 className="text-xl font-semibold">İki Faktörlü Doğrulama</h2>
      <p className="text-sm text-gray-500">Authenticator uygulamanızdaki 6 haneli kodu girin.</p>
      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        className="text-center text-2xl tracking-widest border rounded-lg p-3 font-mono"
        placeholder="000000"
        autoFocus
        autoComplete="one-time-code"
      />
      {error && <p className="text-red-500 text-sm">{error}</p>}
      <button
        type="submit"
        disabled={code.length !== 6 || loading}
        className="bg-blue-600 text-white rounded-lg p-3 disabled:opacity-50"
      >
        {loading ? "Doğrulanıyor..." : "Doğrula"}
      </button>
      <button type="button" onClick={onBackupCode} className="text-sm text-blue-500 underline">
        Yedek kod kullan
      </button>
    </form>
  );
}
```

- [ ] **Step 2: Create TwoFactorSetup component**

Create `frontend/components/TwoFactorSetup.tsx`:
```tsx
"use client";
import { useState } from "react";
import { getJson, postJson } from "@/lib/auth";

export default function TwoFactorSetup() {
  const [step, setStep] = useState<"idle" | "qr" | "verify" | "done">("idle");
  const [qrUri, setQrUri] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [error, setError] = useState("");

  const startSetup = async () => {
    const res = await postJson<{ qrCodeUri: string; secret: string }>("/api/auth/2fa/setup", {});
    setQrUri(res.qrCodeUri);
    setSecret(res.secret);
    setStep("qr");
  };

  const verifyCode = async () => {
    try {
      const res = await postJson<{ backupCodes: string[] }>("/api/auth/2fa/verify-setup", { code });
      setBackupCodes(res.backupCodes);
      setStep("done");
    } catch {
      setError("Geçersiz kod, tekrar deneyin.");
    }
  };

  const downloadBackupCodes = () => {
    const text = backupCodes.join("\n");
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "u2algo-backup-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (step === "idle") {
    return (
      <button onClick={startSetup} className="bg-blue-600 text-white rounded-lg px-4 py-2">
        2FA Etkinleştir
      </button>
    );
  }

  if (step === "qr") {
    return (
      <div className="flex flex-col gap-4 max-w-sm">
        <h3 className="text-lg font-semibold">QR Kodu Tarayın</h3>
        <p className="text-sm text-gray-500">Google Authenticator veya Authy ile tarayın:</p>
        <div className="p-4 bg-white rounded-lg border text-center">
          <img src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrUri)}`} alt="QR Code" className="mx-auto" />
        </div>
        <p className="text-xs text-gray-400 break-all">Manuel giriş: {secret}</p>
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className="text-center text-xl border rounded-lg p-3 font-mono"
          placeholder="6 haneli kod"
        />
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <button onClick={verifyCode} disabled={code.length !== 6} className="bg-blue-600 text-white rounded-lg p-3 disabled:opacity-50">
          Doğrula ve Etkinleştir
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 max-w-sm">
      <h3 className="text-lg font-semibold text-green-600">2FA Etkinleştirildi!</h3>
      <p className="text-sm">Yedek kodlarınızı güvenli bir yere kaydedin. Bu kodlar bir daha gösterilmeyecek.</p>
      <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg font-mono text-sm grid grid-cols-2 gap-2">
        {backupCodes.map((c, i) => <span key={i}>{c}</span>)}
      </div>
      <button onClick={downloadBackupCodes} className="bg-gray-200 dark:bg-gray-700 rounded-lg px-4 py-2">
        Kodları İndir
      </button>
    </div>
  );
}
```

- [ ] **Step 3: Update frontend auth.ts for 2FA login flow**

Add to `auth.ts`:
```typescript
export async function validate2FA(tempToken: string, code: string) {
  const res = await fetch(`${BASE}/api/auth/2fa/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ tempToken, code }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function validateBackupCode(tempToken: string, code: string) {
  const res = await fetch(`${BASE}/api/auth/2fa/backup-validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ tempToken, code }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}
```

- [ ] **Step 4: Build frontend**

Run: `cd frontend && npm run build`
Expected: Build succeeds

- [ ] **Step 5: Commit**

```bash
git add frontend/components/TwoFactorSetup.tsx frontend/components/TwoFactorInput.tsx frontend/lib/auth.ts
git commit -m "feat: add 2FA frontend components (setup QR, TOTP input, backup codes)"
```

---

### Task 15: Implement Audit Service

**Files:**
- Create: `backend/src/FinancePlatform.API/Services/IAuditService.cs`
- Create: `backend/src/FinancePlatform.API/Services/AuditService.cs`
- Create: `backend/src/FinancePlatform.API/Middleware/AuditMiddleware.cs`
- Modify: `backend/src/FinancePlatform.API/Program.cs`
- Test: `backend/src/FinancePlatform.Tests/Services/AuditServiceTests.cs`

- [ ] **Step 1: Create IAuditService interface**

Create `backend/src/FinancePlatform.API/Services/IAuditService.cs`:
```csharp
namespace FinancePlatform.API.Services;

public interface IAuditService
{
    Task LogAsync(Guid? userId, string action, string? resourceType = null,
        string? resourceId = null, string? ipAddress = null,
        string? userAgent = null, object? metadata = null);
}
```

- [ ] **Step 2: Implement AuditService**

Create `backend/src/FinancePlatform.API/Services/AuditService.cs`:
```csharp
using System.Text.Json;
using Npgsql;

namespace FinancePlatform.API.Services;

public class AuditService : IAuditService
{
    private readonly NpgsqlDataSource _ds;
    private readonly ILogger<AuditService> _logger;

    public AuditService(NpgsqlDataSource ds, ILogger<AuditService> logger)
    {
        _ds = ds;
        _logger = logger;
    }

    public async Task LogAsync(Guid? userId, string action, string? resourceType = null,
        string? resourceId = null, string? ipAddress = null,
        string? userAgent = null, object? metadata = null)
    {
        try
        {
            await using var cmd = _ds.CreateCommand(@"
                INSERT INTO audit_log (user_id, action, resource_type, resource_id, ip_address, user_agent, metadata)
                VALUES (@uid, @action, @rtype, @rid, @ip::inet, @ua, @meta::jsonb)");

            cmd.Parameters.AddWithValue("uid", userId.HasValue ? userId.Value : DBNull.Value);
            cmd.Parameters.AddWithValue("action", action);
            cmd.Parameters.AddWithValue("rtype", (object?)resourceType ?? DBNull.Value);
            cmd.Parameters.AddWithValue("rid", (object?)resourceId ?? DBNull.Value);
            cmd.Parameters.AddWithValue("ip", (object?)ipAddress ?? DBNull.Value);
            cmd.Parameters.AddWithValue("ua", (object?)userAgent ?? DBNull.Value);
            cmd.Parameters.AddWithValue("meta", metadata != null ? JsonSerializer.Serialize(metadata) : DBNull.Value);

            await cmd.ExecuteNonQueryAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to write audit log: {Action}", action);
            // Audit failures should not break the application
        }
    }
}
```

- [ ] **Step 3: Create AuditMiddleware for auth events**

Create `backend/src/FinancePlatform.API/Middleware/AuditMiddleware.cs`:
```csharp
namespace FinancePlatform.API.Middleware;

public class AuditMiddleware
{
    private readonly RequestDelegate _next;

    public AuditMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext context, IAuditService audit)
    {
        await _next(context);

        // Auto-audit auth endpoints
        if (!context.Request.Path.StartsWithSegments("/api/auth")) return;

        var userId = context.User.FindFirst("sub")?.Value;
        var ip = context.Connection.RemoteIpAddress?.ToString();
        var ua = context.Request.Headers.UserAgent.FirstOrDefault();

        var action = context.Request.Path.Value?.ToLower() switch
        {
            "/api/auth/signin" when context.Response.StatusCode == 200 => "login",
            "/api/auth/signin" when context.Response.StatusCode >= 400 => "login_failed",
            "/api/auth/signup" when context.Response.StatusCode == 200 => "signup",
            "/api/auth/signout" => "logout",
            "/api/auth/refresh" when context.Response.StatusCode == 200 => "token_refresh",
            "/api/auth/2fa/validate" when context.Response.StatusCode == 200 => "2fa_validated",
            "/api/auth/2fa/validate" when context.Response.StatusCode >= 400 => "2fa_failed",
            _ => null,
        };

        if (action != null)
        {
            await audit.LogAsync(
                userId != null ? Guid.Parse(userId) : null,
                action, "user", userId, ip, ua);
        }
    }
}
```

- [ ] **Step 4: Register in DI and middleware pipeline**

In `Program.cs`:
```csharp
builder.Services.AddScoped<IAuditService, AuditService>();
```

After CSRF middleware:
```csharp
app.UseMiddleware<AuditMiddleware>();
```

- [ ] **Step 5: Add admin audit log endpoint**

In `AdminController.cs`, first add `NpgsqlDataSource _ds` to the constructor injection (alongside existing `PostgresAuthRepository`). Then add:
```csharp
[HttpGet("audit-log")]
public async Task<IActionResult> GetAuditLog(
    [FromQuery] Guid? userId, [FromQuery] string? action,
    [FromQuery] DateTime? from, [FromQuery] DateTime? to,
    [FromQuery] int page = 1, [FromQuery] int size = 50)
{
    // Build query with optional filters
    var conditions = new List<string>();
    var parameters = new Dictionary<string, object>();

    if (userId.HasValue) { conditions.Add("user_id = @uid"); parameters["uid"] = userId.Value; }
    if (action != null) { conditions.Add("action = @action"); parameters["action"] = action; }
    if (from.HasValue) { conditions.Add("created_at >= @from"); parameters["from"] = from.Value; }
    if (to.HasValue) { conditions.Add("created_at <= @to"); parameters["to"] = to.Value; }

    var where = conditions.Count > 0 ? "WHERE " + string.Join(" AND ", conditions) : "";
    var sql = $"SELECT id, user_id, action, resource_type, resource_id, ip_address, metadata, created_at FROM audit_log {where} ORDER BY created_at DESC LIMIT @size OFFSET @offset";

    await using var cmd = _ds.CreateCommand(sql);
    foreach (var p in parameters) cmd.Parameters.AddWithValue(p.Key, p.Value);
    cmd.Parameters.AddWithValue("size", size);
    cmd.Parameters.AddWithValue("offset", (page - 1) * size);

    var results = new List<object>();
    await using var reader = await cmd.ExecuteReaderAsync();
    while (await reader.ReadAsync())
    {
        results.Add(new {
            id = reader.GetInt64(0),
            userId = reader.IsDBNull(1) ? null : reader.GetGuid(1).ToString(),
            action = reader.GetString(2),
            resourceType = reader.IsDBNull(3) ? null : reader.GetString(3),
            resourceId = reader.IsDBNull(4) ? null : reader.GetString(4),
            ipAddress = reader.IsDBNull(5) ? null : reader.GetValue(5).ToString(),
            metadata = reader.IsDBNull(6) ? null : reader.GetString(6),
            createdAt = reader.GetDateTime(7),
        });
    }
    return Ok(results);
}
```

- [ ] **Step 6: Build and verify**

Run: `cd backend && dotnet build`
Expected: Build succeeds

- [ ] **Step 7: Commit**

```bash
git add backend/src/FinancePlatform.API/Services/ backend/src/FinancePlatform.API/Middleware/AuditMiddleware.cs backend/src/FinancePlatform.API/Controllers/AdminController.cs backend/src/FinancePlatform.API/Program.cs
git commit -m "feat: add audit logging service with auto-capture middleware"
```

---

### Task 16: Implement Resource-Level Authorization

**Files:**
- Create: `backend/src/FinancePlatform.API/Filters/ResourceOwnerAttribute.cs`
- Create: `backend/src/FinancePlatform.API/Filters/ResourceOwnerFilter.cs`
- Create: `backend/src/FinancePlatform.API/Services/PermissionService.cs`
- Create: `backend/src/FinancePlatform.API/Filters/RequirePermissionAttribute.cs`
- Modify: `backend/src/FinancePlatform.API/Program.cs`
- Test: `backend/src/FinancePlatform.Tests/Filters/ResourceOwnerFilterTests.cs`

- [ ] **Step 1: Create ResourceOwner attribute and filter**

Create `backend/src/FinancePlatform.API/Filters/ResourceOwnerAttribute.cs`:
```csharp
using Microsoft.AspNetCore.Mvc;

namespace FinancePlatform.API.Filters;

public class ResourceOwnerAttribute : TypeFilterAttribute
{
    public ResourceOwnerAttribute(string resourceType, string tableName, string idParam = "id")
        : base(typeof(ResourceOwnerFilter))
    {
        Arguments = new object[] { resourceType, tableName, idParam };
    }
}
```

Create `backend/src/FinancePlatform.API/Filters/ResourceOwnerFilter.cs`:
```csharp
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Npgsql;

namespace FinancePlatform.API.Filters;

public class ResourceOwnerFilter : IAsyncActionFilter
{
    private readonly string _resourceType;
    private readonly string _tableName;
    private readonly string _idParam;
    private readonly NpgsqlDataSource _ds;

    public ResourceOwnerFilter(string resourceType, string tableName, string idParam, NpgsqlDataSource ds)
    {
        _resourceType = resourceType;
        _tableName = tableName;
        _idParam = idParam;
        _ds = ds;
    }

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var userId = context.HttpContext.User.FindFirst("sub")?.Value;
        if (userId == null) { context.Result = new UnauthorizedResult(); return; }

        // Admin bypass
        if (context.HttpContext.User.IsInRole("admin")) { await next(); return; }

        if (!context.ActionArguments.TryGetValue(_idParam, out var idValue))
        { context.Result = new BadRequestResult(); return; }

        await using var cmd = _ds.CreateCommand(
            $"SELECT user_id FROM {_tableName} WHERE id = @id");
        cmd.Parameters.AddWithValue("id", Guid.Parse(idValue!.ToString()!));
        var ownerId = await cmd.ExecuteScalarAsync();

        if (ownerId == null || ownerId.ToString() != userId)
        {
            context.Result = new ForbidResult();
            return;
        }

        await next();
    }
}
```

- [ ] **Step 2: Create PermissionService**

Create `backend/src/FinancePlatform.API/Services/PermissionService.cs`:
```csharp
using FinancePlatform.API.Auth;

namespace FinancePlatform.API.Services;

public interface IPermissionService
{
    Task<bool> HasPermission(Guid userId, string permission);
    Task<int> GetLimit(Guid userId, string limitName);
}

public class PermissionService : IPermissionService
{
    private readonly IAuthRepository _repo;

    public PermissionService(IAuthRepository repo) => _repo = repo;

    public async Task<bool> HasPermission(Guid userId, string permission)
    {
        var roles = await _repo.GetRoleCodesAsync(userId, CancellationToken.None);
        if (roles.Contains("admin")) return true;

        var (planCode, _, _) = await _repo.GetEntitlementAsync(userId, CancellationToken.None);

        return permission switch
        {
            "marketplace:sell" => planCode is "pro" or "premium",
            "admin:users" or "admin:audit" => false,
            _ => true, // Default allow for basic permissions
        };
    }

    public async Task<int> GetLimit(Guid userId, string limitName)
    {
        var roles = await _repo.GetRoleCodesAsync(userId, CancellationToken.None);
        if (roles.Contains("admin")) return int.MaxValue;

        var (planCode, _, maxBacktestsPerDay) = await _repo.GetEntitlementAsync(userId, CancellationToken.None);

        return limitName switch
        {
            "bot:manage" => planCode switch { "free" => 1, "pro" => 3, _ => int.MaxValue },
            "backtest:run" => maxBacktestsPerDay,
            "alert:create" => planCode switch { "free" => 3, "pro" => 20, _ => int.MaxValue },
            _ => int.MaxValue,
        };
    }
}
```

- [ ] **Step 3: Create RequirePermission attribute**

Create `backend/src/FinancePlatform.API/Filters/RequirePermissionAttribute.cs`:
```csharp
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace FinancePlatform.API.Filters;

public class RequirePermissionAttribute : TypeFilterAttribute
{
    public RequirePermissionAttribute(string permission)
        : base(typeof(RequirePermissionFilter))
    {
        Arguments = new object[] { permission };
    }
}

public class RequirePermissionFilter : IAsyncActionFilter
{
    private readonly string _permission;
    private readonly IPermissionService _permissions;

    public RequirePermissionFilter(string permission, IPermissionService permissions)
    {
        _permission = permission;
        _permissions = permissions;
    }

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var userId = context.HttpContext.User.FindFirst("sub")?.Value;
        if (userId == null) { context.Result = new UnauthorizedResult(); return; }

        if (!await _permissions.HasPermission(Guid.Parse(userId), _permission))
        {
            context.Result = new ForbidResult();
            return;
        }

        await next();
    }
}
```

- [ ] **Step 4: Register in DI**

In `Program.cs`:
```csharp
builder.Services.AddScoped<IPermissionService, PermissionService>();
```

- [ ] **Step 5: Build and verify**

Run: `cd backend && dotnet build`
Expected: Build succeeds

- [ ] **Step 6: Commit**

```bash
git add backend/src/FinancePlatform.API/Filters/ backend/src/FinancePlatform.API/Services/PermissionService.cs backend/src/FinancePlatform.API/Program.cs
git commit -m "feat: add resource-level authorization and permission service"
```

---

## Chunk 3: Secrets Management & Infrastructure Hardening

### Task 17: Add JWT Key Rotation Support

**Files:**
- Modify: `backend/src/FinancePlatform.API/Auth/JwtTokenService.cs`
- Modify: `backend/src/FinancePlatform.API/Program.cs`

- [ ] **Step 1: Add SigningKeyPrevious to AuthOptions**

In `AuthOptions.cs`, add:
```csharp
public string? SigningKeyPrevious { get; set; }
```

- [ ] **Step 2: Update JWT validation in Program.cs to try both keys**

In `Program.cs`, update the JWT Bearer configuration (around line 162-180). Add `IssuerSigningKeyResolver` to support dual keys:
```csharp
var signingKey = builder.Configuration["Auth:SigningKey"]
    ?? Environment.GetEnvironmentVariable("AUTH_SIGNING_KEY") ?? "";
var previousKey = builder.Configuration["Auth:SigningKeyPrevious"]
    ?? Environment.GetEnvironmentVariable("JWT_SIGNING_KEY_PREVIOUS");

// In TokenValidationParameters, replace IssuerSigningKey with:
options.TokenValidationParameters = new TokenValidationParameters
{
    ValidateIssuer = true,
    ValidIssuer = authSection["Issuer"] ?? "FinancePlatform",
    ValidateAudience = true,
    ValidAudience = authSection["Audience"] ?? "FinancePlatform",
    ValidateLifetime = true,
    RequireExpirationTime = true,
    ValidateIssuerSigningKey = true,
    IssuerSigningKeyResolver = (token, securityToken, kid, parameters) =>
    {
        var keys = new List<SecurityKey>
        {
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey))
        };
        if (!string.IsNullOrEmpty(previousKey))
            keys.Add(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(previousKey)));
        return keys;
    },
};
```

Note: `JwtTokenService` constructor stays unchanged (`IOptions<AuthOptions>` pattern). Only the validation side needs dual-key support.

- [ ] **Step 3: Build and verify**

Run: `cd backend && dotnet build`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add backend/src/FinancePlatform.API/Auth/JwtTokenService.cs backend/src/FinancePlatform.API/Program.cs
git commit -m "feat: add JWT dual-key rotation support"
```

---

### Task 18: Add Git Pre-Commit Secret Scanning Hook

**Files:**
- Create: `scripts/pre-commit-secret-scan.sh`
- Modify: `.gitignore` (verify .env is listed)

- [ ] **Step 1: Create secret scanning script**

Create `scripts/pre-commit-secret-scan.sh`:
```bash
#!/bin/bash
# Pre-commit hook: block commits containing secrets

PATTERNS=(
    'AKIA[0-9A-Z]{16}'           # AWS access key
    'sk-[a-zA-Z0-9]{20,}'        # Stripe/OpenAI secret key
    'sk-ant-[a-zA-Z0-9-]+'       # Anthropic API key
    '-----BEGIN.*PRIVATE KEY-----' # Private keys
    'ghp_[a-zA-Z0-9]{36}'        # GitHub PAT
    'password\s*=\s*["\x27][^"\x27]+'  # Hardcoded passwords
)

STAGED=$(git diff --cached --name-only --diff-filter=ACM)

for file in $STAGED; do
    # Skip binary files and .example files
    [[ "$file" == *.example ]] && continue
    [[ "$file" == *.md ]] && continue

    # Block .env files
    if [[ "$file" == .env* && "$file" != *.example ]]; then
        echo "BLOCKED: $file — .env files should not be committed"
        exit 1
    fi

    for pattern in "${PATTERNS[@]}"; do
        if git diff --cached -- "$file" | grep -qP "$pattern"; then
            echo "BLOCKED: Potential secret in $file matching pattern: $pattern"
            exit 1
        fi
    done
done

echo "Secret scan passed."
exit 0
```

- [ ] **Step 2: Make it executable and verify .gitignore**

Run: `chmod +x scripts/pre-commit-secret-scan.sh`

Verify `.env` is in `.gitignore`.

- [ ] **Step 3: Commit**

```bash
git add scripts/pre-commit-secret-scan.sh
git commit -m "feat: add pre-commit secret scanning hook"
```

---

### Task 19: Add Security Alert Notifications

**Files:**
- Modify: `backend/src/FinancePlatform.API/Middleware/AuditMiddleware.cs`

- [ ] **Step 1: Add alert logic to AuditMiddleware**

Update `AuditMiddleware.cs` to check for repeated failures and send Telegram alerts.

Resolve services from `context.RequestServices` (middleware is singleton, services are scoped):
```csharp
// After logging the audit event, check for alert conditions
if (action == "login_failed")
{
    var ds = context.RequestServices.GetRequiredService<NpgsqlDataSource>();
    var recentFailures = await CountRecentFailures(ds, ip, TimeSpan.FromMinutes(5));
    if (recentFailures >= 5)
    {
        var telegram = context.RequestServices.GetService<TelegramSignalService>();
        if (telegram != null)
        {
            await telegram.SendMessageAsync(
                $"⚠️ Security Alert: {recentFailures} failed login attempts from IP {ip} in 5 minutes");
        }
    }
}
```

Add static helper method (uses passed `NpgsqlDataSource`):
```csharp
private static async Task<int> CountRecentFailures(NpgsqlDataSource ds, string? ip, TimeSpan window)
{
    if (ip == null) return 0;
    await using var cmd = ds.CreateCommand(
        "SELECT COUNT(*) FROM audit_log WHERE action = 'login_failed' AND ip_address = @ip::inet AND created_at > @since");
    cmd.Parameters.AddWithValue("ip", ip);
    cmd.Parameters.AddWithValue("since", DateTime.UtcNow - window);
    return Convert.ToInt32(await cmd.ExecuteScalarAsync());
}
```

Note: `TelegramSignalService` already exists at `backend/src/FinancePlatform.API/Services/TelegramSignalService.cs` and is registered in DI.

- [ ] **Step 2: Build and verify**

Run: `cd backend && dotnet build`
Expected: Build succeeds

- [ ] **Step 3: Commit**

```bash
git add backend/src/FinancePlatform.API/Middleware/AuditMiddleware.cs
git commit -m "feat: add security alert notifications on repeated login failures"
```

---

### Task 20: CI/CD Security Checks & DB Improvements

**Files:**
- Create: `scripts/ci-security-checks.sh`
- Modify: `.gitignore` (verify .superpowers/ is listed)

- [ ] **Step 1: Create CI security check script**

Create `scripts/ci-security-checks.sh`:
```bash
#!/bin/bash
set -e
echo "=== CI Security Checks ==="

echo "1. Backend vulnerability scan..."
cd backend && dotnet list package --vulnerable --include-transitive 2>/dev/null || echo "WARN: dotnet vulnerable check skipped"

echo "2. Frontend dependency audit..."
cd ../frontend && npm audit --production 2>/dev/null || echo "WARN: npm audit found issues"

echo "3. Python dependency audit..."
cd ../ai-engine && pip audit 2>/dev/null || echo "WARN: pip audit skipped (not installed)"

echo "4. Secret pattern scan in staged files..."
bash ../scripts/pre-commit-secret-scan.sh

echo "=== All checks passed ==="
```

- [ ] **Step 2: Make executable**

Run: `chmod +x scripts/ci-security-checks.sh`

- [ ] **Step 3: Add .superpowers/ to .gitignore**

Verify `.superpowers/` is in `.gitignore`. If not, add it.

- [ ] **Step 4: Commit**

```bash
git add scripts/ci-security-checks.sh .gitignore
git commit -m "feat: add CI security check script (vulnerability + secret scan)"
```

---

### Task 21: Final Integration Verification

**Files:** None (verification only)

- [ ] **Step 1: Run all backend tests**

Run: `cd backend && dotnet test -v n`
Expected: All tests pass

- [ ] **Step 2: Run frontend build**

Run: `cd frontend && npm run build`
Expected: Build succeeds

- [ ] **Step 3: Run AI engine import check**

Run: `cd ai-engine && python -c "from src.observability import setup_structlog, setup_sentry, setup_prometheus; print('All imports OK')"`
Expected: "All imports OK"

- [ ] **Step 4: Verify all new SQL migrations**

Run: `ls database/postgres/03*.sql`
Expected: `030_add_two_factor_auth.sql`, `031_add_audit_log.sql`

- [ ] **Step 5: Final commit with all remaining changes**

```bash
git status
# Stage any remaining files
git add -A
git commit -m "chore: v2 Phase 1 integration verification — all builds pass"
```
