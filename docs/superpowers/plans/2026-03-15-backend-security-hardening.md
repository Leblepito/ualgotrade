# Backend Security Hardening Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden the .NET 9 backend with 5 critical security fixes: global exception handler, payment webhook idempotency, transaction race condition fix, security headers, and request body size limits.

**Architecture:** Middleware-based approach for cross-cutting concerns (exception handling, security headers). Database-backed idempotency for all 4 payment webhooks. Tuple-return pattern for transaction ID tracking to eliminate race conditions.

**Tech Stack:** ASP.NET Core 9, Npgsql, PostgreSQL

**Spec:** `docs/superpowers/specs/2026-03-15-backend-security-hardening-design.md`

---

## File Structure

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `backend/src/FinancePlatform.API/Middleware/ExceptionHandlerMiddleware.cs` | Global exception catching, structured JSON error responses |
| Create | `backend/src/FinancePlatform.API/Middleware/SecurityHeadersMiddleware.cs` | Security response headers (HSTS, CSP, X-Frame-Options, etc.) |
| Create | `backend/src/FinancePlatform.API/Helpers/WebhookIdempotencyHelper.cs` | Shared INSERT-first idempotency pattern for all payment webhooks |
| Create | `database/postgres/028_payment_webhook_idempotency.sql` | payment_webhook_events table and indexes |
| Modify | `backend/src/FinancePlatform.API/Program.cs` | Register middlewares, configure Kestrel body size limit |
| Modify | `backend/src/FinancePlatform.API/Services/WalletService.cs` | LogTransactionAsync returns transaction ID; DebitAsync/CreditAsync return tuple |
| Modify | `backend/src/FinancePlatform.API/Controllers/BotBetController.cs` | Use transaction ID from DebitAsync instead of ORDER BY DESC LIMIT 1 |
| Modify | `backend/src/FinancePlatform.API/Controllers/PredictionController.cs` | Use transaction ID from DebitAsync instead of ORDER BY DESC LIMIT 1 |
| Modify | `backend/src/FinancePlatform.API/Controllers/StripeController.cs` | Add idempotency check + RequestSizeLimit |
| Modify | `backend/src/FinancePlatform.API/Controllers/CryptoPaymentController.cs` | Add idempotency check + RequestSizeLimit |
| Modify | `backend/src/FinancePlatform.API/Controllers/PayTrController.cs` | Add idempotency check + RequestSizeLimit |
| Modify | `backend/src/FinancePlatform.API/Controllers/IyzicoController.cs` | Add idempotency check + RequestSizeLimit |

---

## Task 1: Global Exception Handler Middleware

**Files:**
- Create: `backend/src/FinancePlatform.API/Middleware/ExceptionHandlerMiddleware.cs`
- Modify: `backend/src/FinancePlatform.API/Program.cs:240-254`

- [ ] **Step 1: Create ExceptionHandlerMiddleware**

Create `backend/src/FinancePlatform.API/Middleware/ExceptionHandlerMiddleware.cs`:

```csharp
using System.Diagnostics;
using System.Text.Json;

namespace FinancePlatform.API.Middleware;

public sealed class ExceptionHandlerMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionHandlerMiddleware> _logger;
    private readonly IHostEnvironment _env;

    public ExceptionHandlerMiddleware(RequestDelegate next, ILogger<ExceptionHandlerMiddleware> logger, IHostEnvironment env)
    {
        _next = next;
        _logger = logger;
        _env = env;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled exception on {Method} {Path}", context.Request.Method, context.Request.Path);

            context.Response.StatusCode = 500;
            context.Response.ContentType = "application/json";

            var traceId = Activity.Current?.Id ?? context.TraceIdentifier;

            object response;
            if (_env.IsDevelopment())
            {
                response = new
                {
                    error = ex.Message,
                    traceId,
                    stackTrace = ex.StackTrace,
                    innerError = ex.InnerException?.Message
                };
            }
            else
            {
                response = new { error = "An internal error occurred.", traceId };
            }

            await context.Response.WriteAsync(
                JsonSerializer.Serialize(response, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase }));
        }
    }
}
```

- [ ] **Step 2: Register middleware in Program.cs**

In `Program.cs`, immediately after `var app = builder.Build();` (line 240) and before the wallet table creation block (line 242), add:

```csharp
var app = builder.Build();

// Global exception handler — must be first middleware
app.UseMiddleware<FinancePlatform.API.Middleware.ExceptionHandlerMiddleware>();

// Ensure wallet + purchase tables exist on startup
```

- [ ] **Step 3: Verify build compiles**

Run: `cd backend && dotnet build --verbosity quiet`
Expected: Build succeeded.

- [ ] **Step 4: Commit**

```bash
git add backend/src/FinancePlatform.API/Middleware/ExceptionHandlerMiddleware.cs backend/src/FinancePlatform.API/Program.cs
git commit -m "feat: add global exception handler middleware"
```

---

## Task 2: Security Headers Middleware

**Files:**
- Create: `backend/src/FinancePlatform.API/Middleware/SecurityHeadersMiddleware.cs`
- Modify: `backend/src/FinancePlatform.API/Program.cs`

- [ ] **Step 1: Create SecurityHeadersMiddleware**

Create `backend/src/FinancePlatform.API/Middleware/SecurityHeadersMiddleware.cs`:

```csharp
namespace FinancePlatform.API.Middleware;

public sealed class SecurityHeadersMiddleware
{
    private readonly RequestDelegate _next;
    private readonly IHostEnvironment _env;

    public SecurityHeadersMiddleware(RequestDelegate next, IHostEnvironment env)
    {
        _next = next;
        _env = env;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var headers = context.Response.Headers;

        headers["X-Content-Type-Options"] = "nosniff";
        headers["X-Frame-Options"] = "DENY";
        headers["X-XSS-Protection"] = "0";
        headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
        headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
        headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'";
        headers["Cache-Control"] = "no-store";

        if (!_env.IsDevelopment())
        {
            headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
        }

        await _next(context);
    }
}
```

- [ ] **Step 2: Register in Program.cs**

After the ExceptionHandlerMiddleware registration, add:

```csharp
app.UseMiddleware<FinancePlatform.API.Middleware.ExceptionHandlerMiddleware>();
app.UseMiddleware<FinancePlatform.API.Middleware.SecurityHeadersMiddleware>();
```

- [ ] **Step 3: Verify build compiles**

Run: `cd backend && dotnet build --verbosity quiet`
Expected: Build succeeded.

- [ ] **Step 4: Commit**

```bash
git add backend/src/FinancePlatform.API/Middleware/SecurityHeadersMiddleware.cs backend/src/FinancePlatform.API/Program.cs
git commit -m "feat: add security headers middleware (HSTS, CSP, X-Frame-Options)"
```

---

## Task 3: Request Body Size Limits

**Files:**
- Modify: `backend/src/FinancePlatform.API/Program.cs:15-21`
- Modify: `backend/src/FinancePlatform.API/Controllers/StripeController.cs:123`
- Modify: `backend/src/FinancePlatform.API/Controllers/CryptoPaymentController.cs:65`
- Modify: `backend/src/FinancePlatform.API/Controllers/PayTrController.cs:61`
- Modify: `backend/src/FinancePlatform.API/Controllers/IyzicoController.cs:62`

- [ ] **Step 1: Configure Kestrel body size limit in Program.cs**

After the existing `builder.WebHost.UseUrls(...)` block (line 20-21), add:

```csharp
builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize = 10 * 1024 * 1024; // 10 MB
});
```

- [ ] **Step 2: Add RequestSizeLimit to all 4 webhook endpoints**

In `StripeController.cs`, add attribute to Webhook method (line 123):
```csharp
[HttpPost("webhook")]
[AllowAnonymous]
[RequestSizeLimit(1_048_576)] // 1 MB
public async Task<IActionResult> Webhook(CancellationToken ct)
```

In `CryptoPaymentController.cs`, add to Webhook method (line 65):
```csharp
[HttpPost("webhook")]
[AllowAnonymous]
[RequestSizeLimit(1_048_576)] // 1 MB
public async Task<IActionResult> Webhook(CancellationToken ct)
```

In `PayTrController.cs`, add to Callback method (line 61):
```csharp
[HttpPost("callback")]
[AllowAnonymous]
[RequestSizeLimit(1_048_576)] // 1 MB
public async Task<IActionResult> Callback(CancellationToken ct)
```

In `IyzicoController.cs`, add to Callback method (line 62):
```csharp
[HttpPost("callback")]
[AllowAnonymous]
[RequestSizeLimit(1_048_576)] // 1 MB
public async Task<IActionResult> Callback(CancellationToken ct)
```

- [ ] **Step 3: Verify build compiles**

Run: `cd backend && dotnet build --verbosity quiet`
Expected: Build succeeded.

- [ ] **Step 4: Commit**

```bash
git add backend/src/FinancePlatform.API/Program.cs backend/src/FinancePlatform.API/Controllers/StripeController.cs backend/src/FinancePlatform.API/Controllers/CryptoPaymentController.cs backend/src/FinancePlatform.API/Controllers/PayTrController.cs backend/src/FinancePlatform.API/Controllers/IyzicoController.cs
git commit -m "feat: add request body size limits (10MB global, 1MB webhooks)"
```

---

## Task 4: Payment Webhook Idempotency

**Files:**
- Create: `database/postgres/028_payment_webhook_idempotency.sql`
- Create: `backend/src/FinancePlatform.API/Helpers/WebhookIdempotencyHelper.cs`
- Modify: `backend/src/FinancePlatform.API/Controllers/StripeController.cs`
- Modify: `backend/src/FinancePlatform.API/Controllers/CryptoPaymentController.cs`
- Modify: `backend/src/FinancePlatform.API/Controllers/PayTrController.cs`
- Modify: `backend/src/FinancePlatform.API/Controllers/IyzicoController.cs`

- [ ] **Step 1: Create migration file**

Create `database/postgres/028_payment_webhook_idempotency.sql`:

```sql
-- Payment webhook idempotency tracking
-- Prevents double-processing of webhook retries from Stripe, NOWPayments, PayTR, iyzico

CREATE TABLE IF NOT EXISTS payment_webhook_events (
    event_id     TEXT PRIMARY KEY,
    provider     TEXT NOT NULL,
    event_type   TEXT NOT NULL,
    status       TEXT NOT NULL DEFAULT 'processing',
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_payment_webhook_provider ON payment_webhook_events(provider);
CREATE INDEX IF NOT EXISTS idx_payment_webhook_stale ON payment_webhook_events(status, processed_at)
    WHERE status = 'processing';
```

- [ ] **Step 2: Create WebhookIdempotencyHelper**

Create `backend/src/FinancePlatform.API/Helpers/WebhookIdempotencyHelper.cs`:

```csharp
using Npgsql;
using NpgsqlTypes;

namespace FinancePlatform.API.Helpers;

public static class WebhookIdempotencyHelper
{
    /// <summary>
    /// Atomically claims a webhook event using INSERT-first pattern.
    /// Returns true if this request owns the event (first to claim).
    /// Returns false if already claimed by another request.
    /// </summary>
    public static async Task<bool> TryClaimAsync(
        NpgsqlConnection conn, string eventId, string provider, string eventType, CancellationToken ct = default)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO payment_webhook_events (event_id, provider, event_type, status)
            VALUES (@id, @provider, @type, 'processing')
            ON CONFLICT (event_id) DO NOTHING
            """;
        cmd.Parameters.AddWithValue("id", NpgsqlDbType.Text, eventId);
        cmd.Parameters.AddWithValue("provider", NpgsqlDbType.Text, provider);
        cmd.Parameters.AddWithValue("type", NpgsqlDbType.Text, eventType);

        var rowsAffected = await cmd.ExecuteNonQueryAsync(ct);
        return rowsAffected > 0;
    }

    /// <summary>Mark event as completed after successful processing.</summary>
    public static async Task MarkCompletedAsync(NpgsqlConnection conn, string eventId, CancellationToken ct = default)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE payment_webhook_events SET status = 'completed', completed_at = NOW() WHERE event_id = @id";
        cmd.Parameters.AddWithValue("id", NpgsqlDbType.Text, eventId);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    /// <summary>Mark event as failed so it can be retried by cleanup job.</summary>
    public static async Task MarkFailedAsync(NpgsqlConnection conn, string eventId, CancellationToken ct = default)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE payment_webhook_events SET status = 'failed' WHERE event_id = @id";
        cmd.Parameters.AddWithValue("id", NpgsqlDbType.Text, eventId);
        await cmd.ExecuteNonQueryAsync(ct);
    }
}
```

- [ ] **Step 3: Add idempotency to StripeController.Webhook**

In `StripeController.cs`, add field and inject connection string in constructor:

```csharp
private readonly string _connectionString;

public StripeController(
    StripeService stripe,
    IOptions<StripeOptions> opts,
    PostgresAuthRepository repo,
    WalletService wallet,
    ILogger<StripeController> logger,
    IConfiguration config)
{
    _stripe = stripe;
    _opts = opts.Value;
    _repo = repo;
    _wallet = wallet;
    _logger = logger;
    _connectionString = config.GetConnectionString("Postgres")
        ?? config["POSTGRES_CONNECTION_STRING"]
        ?? throw new InvalidOperationException("Postgres connection string not configured.");
}
```

Then in the Webhook method, after signature verification (after line 139), before the switch statement (line 141), add idempotency check:

```csharp
// Idempotency check
await using var idempConn = new NpgsqlConnection(_connectionString);
await idempConn.OpenAsync(ct);

if (!await WebhookIdempotencyHelper.TryClaimAsync(idempConn, stripeEvent.Id, "stripe", stripeEvent.Type, ct))
{
    _logger.LogInformation("Stripe webhook {EventId} already processed, skipping", stripeEvent.Id);
    return Ok(new { received = true });
}

try
{
    // ... existing switch statement ...

    await WebhookIdempotencyHelper.MarkCompletedAsync(idempConn, stripeEvent.Id, ct);
}
catch (Exception ex)
{
    await WebhookIdempotencyHelper.MarkFailedAsync(idempConn, stripeEvent.Id, ct);
    throw;
}
```

Add using at top:
```csharp
using FinancePlatform.API.Helpers;
using Npgsql;
```

- [ ] **Step 4: Add idempotency to CryptoPaymentController.Webhook**

In `CryptoPaymentController.cs`, add `_connectionString` field and inject via `IConfiguration` in constructor.

Then wrap webhook processing in idempotency check. Use `paymentId` as event_id (or generate from body hash if paymentId is null):

```csharp
// After signature validation, before processing
var eventId = paymentId ?? $"now_{orderId}_{paymentStatus}";

await using var idempConn = new NpgsqlConnection(_connectionString);
await idempConn.OpenAsync(ct);

if (!await WebhookIdempotencyHelper.TryClaimAsync(idempConn, eventId, "nowpayments", paymentStatus ?? "unknown", ct))
{
    _logger.LogInformation("NOWPayments webhook {EventId} already processed", eventId);
    return Ok(new { received = true });
}

try
{
    // ... existing processing ...
    await WebhookIdempotencyHelper.MarkCompletedAsync(idempConn, eventId, ct);
}
catch (Exception ex)
{
    await WebhookIdempotencyHelper.MarkFailedAsync(idempConn, eventId, ct);
    throw;
}
```

- [ ] **Step 5: Add idempotency to PayTrController.Callback**

In `PayTrController.cs`, add `_connectionString` field, inject via constructor.

Use `merchantOid` as event_id (it's unique per order):

```csharp
// After hash validation, before processing
await using var idempConn = new NpgsqlConnection(_connectionString);
await idempConn.OpenAsync(ct);

if (!await WebhookIdempotencyHelper.TryClaimAsync(idempConn, merchantOid, "paytr", status, ct))
{
    _logger.LogInformation("PayTR callback {Oid} already processed", merchantOid);
    return Content("OK"); // PayTR expects "OK"
}

try
{
    if (status == "success")
        await _paytr.HandlePaymentSuccessAsync(merchantOid, ct);

    await WebhookIdempotencyHelper.MarkCompletedAsync(idempConn, merchantOid, ct);
}
catch (Exception ex)
{
    await WebhookIdempotencyHelper.MarkFailedAsync(idempConn, merchantOid, ct);
    throw;
}

return Content("OK");
```

- [ ] **Step 6: Add idempotency to IyzicoController.Callback**

In `IyzicoController.cs`, add `_connectionString` field, inject via constructor.

Use `token` as event_id:

```csharp
// After token validation, before processing
await using var idempConn = new NpgsqlConnection(_connectionString);
await idempConn.OpenAsync(ct);

if (!await WebhookIdempotencyHelper.TryClaimAsync(idempConn, token, "iyzico", "callback", ct))
{
    _logger.LogInformation("iyzico callback already processed for token");
    return Redirect("/pricing?status=duplicate");
}

try
{
    var (success, redirectUrl) = await _iyzico.HandleCallbackAsync(token, ct);
    await WebhookIdempotencyHelper.MarkCompletedAsync(idempConn, token, ct);

    return Redirect(redirectUrl);
}
catch (Exception ex)
{
    await WebhookIdempotencyHelper.MarkFailedAsync(idempConn, token, ct);
    _logger.LogError(ex, "Error processing iyzico callback");
    return Redirect("/pricing?iyzico_error=1");
}
```

- [ ] **Step 7: Verify build compiles**

Run: `cd backend && dotnet build --verbosity quiet`
Expected: Build succeeded.

- [ ] **Step 8: Commit**

```bash
git add database/postgres/028_payment_webhook_idempotency.sql backend/src/FinancePlatform.API/Helpers/WebhookIdempotencyHelper.cs backend/src/FinancePlatform.API/Controllers/StripeController.cs backend/src/FinancePlatform.API/Controllers/CryptoPaymentController.cs backend/src/FinancePlatform.API/Controllers/PayTrController.cs backend/src/FinancePlatform.API/Controllers/IyzicoController.cs
git commit -m "feat: add payment webhook idempotency for all 4 providers"
```

---

## Task 5: Transaction Race Condition Fix

**Files:**
- Modify: `backend/src/FinancePlatform.API/Services/WalletService.cs:289-307`
- Modify: `backend/src/FinancePlatform.API/Controllers/BotBetController.cs:56-92`
- Modify: `backend/src/FinancePlatform.API/Controllers/PredictionController.cs:68-109`

- [ ] **Step 1: Modify LogTransactionAsync to return transaction ID**

In `WalletService.cs`, change `LogTransactionAsync` (line 289):

From:
```csharp
private static async Task LogTransactionAsync(
    NpgsqlConnection conn, Guid userId, string type, long amount, long balanceAfter,
    string? referenceId, string? description, CancellationToken ct,
    NpgsqlTransaction? tx = null)
{
    await using var cmd = conn.CreateCommand();
    if (tx != null) cmd.Transaction = tx;
    cmd.CommandText = """
        INSERT INTO u2coin_transaction (user_id, type, amount, balance_after, reference_id, description)
        VALUES (@userId, @type, @amount, @balanceAfter, @refId, @desc)
        """;
    // ... params ...
    await cmd.ExecuteNonQueryAsync(ct);
}
```

To:
```csharp
private static async Task<long> LogTransactionAsync(
    NpgsqlConnection conn, Guid userId, string type, long amount, long balanceAfter,
    string? referenceId, string? description, CancellationToken ct,
    NpgsqlTransaction? tx = null)
{
    await using var cmd = conn.CreateCommand();
    if (tx != null) cmd.Transaction = tx;
    cmd.CommandText = """
        INSERT INTO u2coin_transaction (user_id, type, amount, balance_after, reference_id, description)
        VALUES (@userId, @type, @amount, @balanceAfter, @refId, @desc)
        RETURNING id
        """;
    cmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);
    cmd.Parameters.AddWithValue("type", NpgsqlDbType.Text, type);
    cmd.Parameters.AddWithValue("amount", NpgsqlDbType.Bigint, amount);
    cmd.Parameters.AddWithValue("balanceAfter", NpgsqlDbType.Bigint, balanceAfter);
    cmd.Parameters.AddWithValue("refId", NpgsqlDbType.Text, (object?)referenceId ?? DBNull.Value);
    cmd.Parameters.AddWithValue("desc", NpgsqlDbType.Text, (object?)description ?? DBNull.Value);
    return (long)(await cmd.ExecuteScalarAsync(ct))!;
}
```

- [ ] **Step 2: Change DebitAsync return type to include transaction ID**

In `WalletService.cs`, change `DebitAsync` (line 173):

Change return type from `Task<long?>` to `Task<(long? NewBalance, long TransactionId)>`.

Change the return statements:
- Line 190 (wallet not found): `return (null, 0);`
- Line 197 (insufficient balance): `return (null, 0);`
- Line 214-217: change to:
```csharp
var txId = await LogTransactionAsync(conn, userId, type, -amount, newBalance, referenceId, description, ct, tx);
await tx.CommitAsync(ct);
return (newBalance, txId);
```

- [ ] **Step 3: Update CreditAsync similarly**

Change `CreditAsync` return type from `Task<long>` to `Task<(long NewBalance, long TransactionId)>`.

Change line 250-253:
```csharp
var txId = await LogTransactionAsync(conn, userId, type, amount, newBalance, referenceId, description, ct, tx);
await tx.CommitAsync(ct);
return (newBalance, txId);
```

- [ ] **Step 4: Fix BotBetController — use transaction ID directly**

In `BotBetController.cs`, change lines 56-92:

```csharp
// Debit wallet
var (newBalance, txId) = await _wallet.DebitAsync(userId, request.Amount, "bet_place", null,
    $"Bot bet: {request.TradeId} → {prediction} ({request.Amount} u2Coin)", ct);

if (newBalance == null)
    return Conflict(new { error = "Insufficient u2Coin balance." });

// Insert bot bet
await using var conn = new NpgsqlConnection(_connectionString);
await conn.OpenAsync(ct);

await using var cmd = conn.CreateCommand();
cmd.CommandText = """
    INSERT INTO u2coin_bot_bet (user_id, trade_id, prediction, amount)
    VALUES (@userId, @tradeId, @prediction, @amount)
    RETURNING id, placed_at
    """;
cmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);
cmd.Parameters.AddWithValue("tradeId", NpgsqlDbType.Text, request.TradeId);
cmd.Parameters.AddWithValue("prediction", NpgsqlDbType.Text, prediction);
cmd.Parameters.AddWithValue("amount", NpgsqlDbType.Bigint, request.Amount);

await using var reader = await cmd.ExecuteReaderAsync(ct);
await reader.ReadAsync(ct);
var betId = reader.GetInt64(0);
var placedAt = reader.GetDateTime(1);
await reader.CloseAsync();

// Update reference_id using exact transaction ID (no race condition)
await using var updateTx = conn.CreateCommand();
updateTx.CommandText = "UPDATE u2coin_transaction SET reference_id = @refId WHERE id = @txId";
updateTx.Parameters.AddWithValue("refId", NpgsqlDbType.Text, $"bot_{betId}");
updateTx.Parameters.AddWithValue("txId", NpgsqlDbType.Bigint, txId);
await updateTx.ExecuteNonQueryAsync(ct);
```

- [ ] **Step 5: Fix PredictionController — use transaction ID directly**

In `PredictionController.cs`, change lines 68-109:

```csharp
// Debit wallet
var (newBalance, txId) = await _wallet.DebitAsync(userId, request.Amount, "bet_place", null,
    $"Prediction: {symbol} {direction} {request.DurationMinutes}min ({request.Amount} u2Coin)", ct);

if (newBalance == null)
    return Conflict(new { error = "Insufficient u2Coin balance." });

// Insert prediction
var expiresAt = DateTimeOffset.UtcNow.AddMinutes(request.DurationMinutes);

await using var conn = new NpgsqlConnection(_connectionString);
await conn.OpenAsync(ct);

// ... existing INSERT INTO u2coin_prediction ... (lines 80-97 unchanged)

// Update reference_id using exact transaction ID (no race condition)
await reader.CloseAsync();
await using var updateTxCmd = conn.CreateCommand();
updateTxCmd.CommandText = "UPDATE u2coin_transaction SET reference_id = @refId WHERE id = @txId";
updateTxCmd.Parameters.AddWithValue("refId", NpgsqlDbType.Text, predictionId.ToString());
updateTxCmd.Parameters.AddWithValue("txId", NpgsqlDbType.Bigint, txId);
await updateTxCmd.ExecuteNonQueryAsync(ct);
```

- [ ] **Step 6: Fix all callers of DebitAsync and CreditAsync**

Search for all other callers that use the old return type. They need to destructure the tuple:

```csharp
// Old: var newBalance = await _wallet.DebitAsync(...);
// New: var (newBalance, _) = await _wallet.DebitAsync(...);

// Old: var newBalance = await _wallet.CreditAsync(...);
// New: var (newBalance, _) = await _wallet.CreditAsync(...);
```

Check these files for callers:
- `PredictionSettlementService.cs` — calls CreditAsync
- `BotBetSettlementService.cs` — calls CreditAsync
- `WalletService.cs` — calls CreditAsync in CompletePurchaseAsync (line 412)
- `WalletController.cs` — if it calls DebitAsync/CreditAsync

- [ ] **Step 7: Verify build compiles**

Run: `cd backend && dotnet build --verbosity quiet`
Expected: Build succeeded.

- [ ] **Step 8: Commit**

```bash
git add backend/src/FinancePlatform.API/Services/WalletService.cs backend/src/FinancePlatform.API/Controllers/BotBetController.cs backend/src/FinancePlatform.API/Controllers/PredictionController.cs
git commit -m "fix: eliminate transaction race condition with RETURNING id pattern"
```

---

## Task 6: Final Verification

- [ ] **Step 1: Full build**

Run: `cd backend && dotnet build --verbosity quiet`
Expected: Build succeeded with 0 errors.

- [ ] **Step 2: Run existing tests**

Run: `cd backend && dotnet test --verbosity quiet`
Expected: All tests pass.

- [ ] **Step 3: Push all changes**

Run: `git push`
