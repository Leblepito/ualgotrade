# Faz 1 — Backend Security Hardening

**Date**: 2026-03-15
**Status**: Approved
**Scope**: Critical security fixes for the .NET 9 backend

## Overview

Six security improvements addressing critical vulnerabilities in the backend: JWT key enforcement, global error handling, webhook idempotency, transaction race conditions, security headers, and request size limits.

## 1. JWT Signing Key Enforcement

**File**: `backend/src/FinancePlatform.API/Program.cs` (lines 149-151)

**Problem**: Production can start without `AUTH__SIGNINGKEY`, generating a random key on each restart. This invalidates all existing JWT tokens and creates unpredictable authentication behavior.

**Solution**:
- In production (`!IsDevelopment()`): throw `InvalidOperationException` if signing key is missing. App must not start.
- In development: keep current behavior (random key + console warning).

**Changes**:
```csharp
if (string.IsNullOrEmpty(signingKey))
{
    if (builder.Environment.IsDevelopment())
    {
        signingKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        Console.WriteLine("WARNING: Using random JWT signing key. Tokens will not survive restarts.");
    }
    else
    {
        throw new InvalidOperationException(
            "AUTH__SIGNINGKEY must be configured in production. Application cannot start without it.");
    }
}
```

**Files affected**: `Program.cs`

## 2. Global Exception Handler Middleware

**Problem**: Unhandled exceptions can leak stack traces and internal details to clients. No centralized error logging.

**Solution**: Create `ExceptionHandlerMiddleware` that:
1. Wraps the entire request pipeline in try-catch
2. Catches all unhandled exceptions
3. Logs the full exception with `ILogger<ExceptionHandlerMiddleware>`
4. Returns structured JSON response:
   - Production: `{ "error": "An internal error occurred.", "traceId": "<Activity.Current.Id>" }`
   - Development: includes exception message, stack trace, and inner exception
5. Sets HTTP 500 status code
6. Sets `Content-Type: application/json`

**New file**: `backend/src/FinancePlatform.API/Middleware/ExceptionHandlerMiddleware.cs`

**Registration in Program.cs**:
```csharp
// Add early in the pipeline, before routing
app.UseMiddleware<ExceptionHandlerMiddleware>();
```

**Response format**:
```json
{
  "error": "An internal error occurred.",
  "traceId": "00-abc123-def456-01"
}
```

## 3. Stripe Webhook Idempotency

**Problem**: Stripe retries failed webhook deliveries. Without idempotency tracking, the same event can be processed multiple times, causing double credits to wallets or duplicate subscription activations.

**Solution**:

### 3a. New migration
**New file**: `database/postgres/028_stripe_webhook_idempotency.sql`

```sql
CREATE TABLE IF NOT EXISTS stripe_webhook_events (
    event_id    TEXT PRIMARY KEY,
    event_type  TEXT NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stripe_webhook_events_type ON stripe_webhook_events(event_type);
```

### 3b. Idempotency check in StripeController

At the top of the webhook handler, before any business logic:

```csharp
// Check if already processed
await using var conn = new NpgsqlConnection(connectionString);
await conn.OpenAsync();

var exists = await conn.ExecuteScalarAsync<bool>(
    "SELECT EXISTS(SELECT 1 FROM stripe_webhook_events WHERE event_id = @id)",
    new { id = stripeEvent.Id });

if (exists)
{
    _logger.LogInformation("Webhook {EventId} already processed, skipping", stripeEvent.Id);
    return Ok();
}

// ... process event ...

// Mark as processed (at the end, after successful processing)
await conn.ExecuteAsync(
    "INSERT INTO stripe_webhook_events (event_id, event_type) VALUES (@id, @type) ON CONFLICT DO NOTHING",
    new { id = stripeEvent.Id, type = stripeEvent.Type });
```

**Files affected**: `StripeController.cs`, new migration file

## 4. Transaction Race Condition Fix

**Problem**: In `BotBetController` and `PredictionController`, after calling `WalletService.DebitAsync`, the code updates the "last" transaction's `reference_id` using a separate query. Under concurrent requests, this can update the wrong transaction.

**Solution**:

### 4a. WalletService changes
Modify `DebitAsync` and `CreditAsync` to return the inserted transaction ID using PostgreSQL `RETURNING` clause:

```csharp
// Current: INSERT INTO wallet_transactions (...) VALUES (...)
// New:     INSERT INTO wallet_transactions (...) VALUES (...) RETURNING id

public async Task<long> DebitAsync(int userId, long amount, string type, string description)
{
    // ... existing logic ...
    var transactionId = await cmd.ExecuteScalarAsync<long>();
    return transactionId;
}
```

Return type changes from `Task` to `Task<long>`.

### 4b. Controller changes
Use the returned transaction ID directly:

```csharp
// BotBetController - before:
await _walletService.DebitAsync(userId, amount, "bet_place", "...");
// then UPDATE wallet_transactions SET reference_id = @ref WHERE user_id = @uid ORDER BY created_at DESC LIMIT 1

// BotBetController - after:
var txId = await _walletService.DebitAsync(userId, amount, "bet_place", "...");
await UpdateTransactionReference(txId, $"bot_bet:{betId}");
```

Same pattern for `PredictionController`.

### 4c. Helper method
Add a private helper in each controller (or a shared base/service):

```csharp
private async Task UpdateTransactionReference(long transactionId, string referenceId)
{
    await using var conn = new NpgsqlConnection(_connectionString);
    await conn.OpenAsync();
    await using var cmd = conn.CreateCommand();
    cmd.CommandText = "UPDATE wallet_transactions SET reference_id = @ref WHERE id = @id";
    cmd.Parameters.AddWithValue("ref", referenceId);
    cmd.Parameters.AddWithValue("id", transactionId);
    await cmd.ExecuteNonQueryAsync();
}
```

**Files affected**: `WalletService.cs`, `BotBetController.cs`, `PredictionController.cs`

## 5. Security Headers Middleware

**Problem**: API responses lack standard security headers, leaving the application vulnerable to clickjacking, MIME-sniffing, and other common attacks.

**Solution**: Create `SecurityHeadersMiddleware` that adds headers to every response:

| Header | Value | Purpose |
|--------|-------|---------|
| `X-Content-Type-Options` | `nosniff` | Prevent MIME-type sniffing |
| `X-Frame-Options` | `DENY` | Prevent clickjacking |
| `X-XSS-Protection` | `0` | Disable legacy XSS filter (CSP preferred) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Control referrer leakage |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | Restrict browser features |
| `Content-Security-Policy` | `default-src 'none'; frame-ancestors 'none'` | API-appropriate CSP |

**New file**: `backend/src/FinancePlatform.API/Middleware/SecurityHeadersMiddleware.cs`

**Registration in Program.cs**:
```csharp
app.UseMiddleware<SecurityHeadersMiddleware>();
```

## 6. Request Body Size Limit

**Problem**: No maximum request body size configured. Large payload attacks possible.

**Solution**: Configure Kestrel limits in `Program.cs`:

```csharp
builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize = 10 * 1024 * 1024; // 10 MB default
});
```

For the Stripe webhook endpoint, which may receive larger payloads, use the `[RequestSizeLimit]` attribute:

```csharp
[HttpPost("webhook")]
[AllowAnonymous]
[RequestSizeLimit(5 * 1024 * 1024)] // 5 MB for webhooks
public async Task<IActionResult> Webhook() { ... }
```

**Files affected**: `Program.cs`, `StripeController.cs`

## Summary of All Changes

| # | Change | New Files | Modified Files |
|---|--------|-----------|----------------|
| 1 | JWT key enforcement | — | `Program.cs` |
| 2 | Exception handler middleware | `Middleware/ExceptionHandlerMiddleware.cs` | `Program.cs` |
| 3 | Webhook idempotency | `028_stripe_webhook_idempotency.sql` | `StripeController.cs` |
| 4 | Transaction race condition fix | — | `WalletService.cs`, `BotBetController.cs`, `PredictionController.cs` |
| 5 | Security headers middleware | `Middleware/SecurityHeadersMiddleware.cs` | `Program.cs` |
| 6 | Request body size limit | — | `Program.cs`, `StripeController.cs` |

**Total**: 2 new files, 1 new migration, 6 modified files

## Testing Strategy

- JWT: verify app crashes without key in non-dev, starts fine in dev
- Exception handler: throw from a test endpoint, verify JSON response
- Webhook idempotency: send same event_id twice, verify second is no-op
- Race condition: concurrent debit calls, verify correct transaction references
- Security headers: curl any endpoint, verify all 6 headers present
- Request size: send >10MB body, verify 413 response

## Dependencies

- No new NuGet packages required
- PostgreSQL migration must run before deploying StripeController changes
- All changes are backward-compatible
