# Faz 1 — Backend Security Hardening

**Date**: 2026-03-15
**Status**: Approved (rev.2 — post spec-review fixes)
**Scope**: Critical security fixes for the .NET 9 backend

## Overview

Five security improvements addressing critical vulnerabilities in the backend: global error handling, webhook idempotency (all 4 payment providers), transaction race conditions, security headers, and request size limits.

## 1. JWT Signing Key Enforcement — ALREADY IMPLEMENTED

**Status**: Verified complete. `Program.cs` already throws `InvalidOperationException` in non-development environments when `Auth:SigningKey` is missing.

**No changes needed.**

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

**Registration in Program.cs** — must be the **very first middleware**, before `UseForwardedHeaders`, `UseCors`, `UseAuthentication`, etc.:

```csharp
var app = builder.Build();

// First middleware — catches all exceptions from entire pipeline
app.UseMiddleware<ExceptionHandlerMiddleware>();

app.UseForwardedHeaders(...);
// ... rest of pipeline
```

**Response format**:
```json
{
  "error": "An internal error occurred.",
  "traceId": "00-abc123-def456-01"
}
```

## 3. Payment Webhook Idempotency (All 4 Providers)

**Problem**: All 4 payment providers can retry webhook deliveries. Without idempotency tracking, the same event can be processed multiple times, causing double credits to wallets or duplicate subscription activations.

**Affected endpoints**:
- `StripeController.Webhook` — Stripe retries failed deliveries
- `CryptoPaymentController.Webhook` — NOWPayments callbacks
- `PayTrController.Callback` — PayTR explicitly retries until "OK" response
- `IyzicoController.Callback` — Iyzico callbacks

### 3a. New migration
**New file**: `database/postgres/028_payment_webhook_idempotency.sql`

```sql
CREATE TABLE IF NOT EXISTS payment_webhook_events (
    event_id     TEXT PRIMARY KEY,
    provider     TEXT NOT NULL,  -- 'stripe', 'nowpayments', 'paytr', 'iyzico'
    event_type   TEXT NOT NULL,
    status       TEXT NOT NULL DEFAULT 'processing',  -- 'processing', 'completed', 'failed'
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX idx_payment_webhook_provider ON payment_webhook_events(provider);
CREATE INDEX idx_payment_webhook_status ON payment_webhook_events(status)
    WHERE status = 'processing';
```

### 3b. INSERT-first idempotency pattern (prevents TOCTOU race condition)

The spec uses INSERT-first, NOT SELECT-then-INSERT. This atomically claims ownership:

```csharp
await using var conn = new NpgsqlConnection(connectionString);
await conn.OpenAsync();

// Atomically claim this event — if another request already inserted, rowsAffected = 0
await using var claimCmd = conn.CreateCommand();
claimCmd.CommandText = @"
    INSERT INTO payment_webhook_events (event_id, provider, event_type, status)
    VALUES (@id, @provider, @type, 'processing')
    ON CONFLICT (event_id) DO NOTHING";
claimCmd.Parameters.AddWithValue("id", eventId);
claimCmd.Parameters.AddWithValue("provider", "stripe");
claimCmd.Parameters.AddWithValue("type", eventType);
var rowsAffected = await claimCmd.ExecuteNonQueryAsync();

if (rowsAffected == 0)
{
    _logger.LogInformation("Webhook {EventId} already claimed, skipping", eventId);
    return Ok();
}

try
{
    // ... process event ...

    // Mark completed
    await MarkWebhookCompleted(conn, eventId);
}
catch (Exception ex)
{
    // Mark failed so cleanup job can retry
    await MarkWebhookFailed(conn, eventId);
    throw;
}
```

### 3c. Cleanup consideration

Events with `status = 'processing'` older than 15 minutes can be retried by a future background job. Events older than 90 days can be pruned. This is out of scope for Faz 1 but documented for future work.

### 3d. Shared helper

Create a `WebhookIdempotencyHelper` static class or extension method to avoid duplicating the pattern across 4 controllers.

**Files affected**: `StripeController.cs`, `CryptoPaymentController.cs`, `PayTrController.cs`, `IyzicoController.cs`, new migration file, new helper class

## 4. Transaction Race Condition Fix

**Problem**: In `BotBetController` and `PredictionController`, after calling `WalletService.DebitAsync`, the code updates the "last" `u2coin_transaction` row's `reference_id`. Under concurrent requests from the same user, this `ORDER BY created_at DESC LIMIT 1` query can match the wrong transaction.

**Solution**:

### 4a. WalletService.LogTransactionAsync changes

The internal `LogTransactionAsync` method inserts into `u2coin_transaction`. Add `RETURNING id` to return the inserted transaction ID:

```csharp
// Inside LogTransactionAsync:
cmd.CommandText = @"
    INSERT INTO u2coin_transaction (user_id, type, amount, description, reference_id)
    VALUES (@userId, @type, @amount, @desc, @refId)
    RETURNING id";

var transactionId = (long)await cmd.ExecuteScalarAsync();
return transactionId;
```

`LogTransactionAsync` return type changes from `Task` to `Task<long>`.

`DebitAsync` currently returns `Task<long?>` (new balance or null). Change to return a tuple `Task<(long? newBalance, long transactionId)>` so callers can access both.

### 4b. Controller changes

```csharp
// BotBetController — before:
var newBalance = await _walletService.DebitAsync(userId, amount, "bet_place", description);
// then: UPDATE u2coin_transaction SET reference_id = ... WHERE user_id = ... ORDER BY created_at DESC LIMIT 1

// BotBetController — after:
var (newBalance, txId) = await _walletService.DebitAsync(userId, amount, "bet_place", description);
if (newBalance == null) return BadRequest("Insufficient balance");
await UpdateTransactionReference(conn, txId, $"bot_bet:{betId}");
```

Same pattern for `PredictionController`.

### 4c. Helper method

```csharp
private static async Task UpdateTransactionReference(NpgsqlConnection conn, long transactionId, string referenceId)
{
    await using var cmd = conn.CreateCommand();
    cmd.CommandText = "UPDATE u2coin_transaction SET reference_id = @ref WHERE id = @id";
    cmd.Parameters.AddWithValue("ref", referenceId);
    cmd.Parameters.AddWithValue("id", transactionId);
    await cmd.ExecuteNonQueryAsync();
}
```

**Files affected**: `WalletService.cs`, `BotBetController.cs`, `PredictionController.cs`

## 5. Security Headers Middleware

**Problem**: API responses lack standard security headers.

**Solution**: Create `SecurityHeadersMiddleware` that adds headers to every response:

| Header | Value | Purpose |
|--------|-------|---------|
| `X-Content-Type-Options` | `nosniff` | Prevent MIME-type sniffing |
| `X-Frame-Options` | `DENY` | Prevent clickjacking |
| `X-XSS-Protection` | `0` | Disable legacy XSS filter (CSP preferred) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Control referrer leakage |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | Restrict browser features |
| `Content-Security-Policy` | `default-src 'none'; frame-ancestors 'none'` | API-appropriate CSP |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | Force HTTPS (production only) |
| `Cache-Control` | `no-store` | Prevent caching of financial data |

**New file**: `backend/src/FinancePlatform.API/Middleware/SecurityHeadersMiddleware.cs`

**Note**: HSTS header only added when `!env.IsDevelopment()` to avoid issues with local HTTP dev servers. `Cache-Control: no-store` applied as default; individual endpoints can override if needed.

**Registration in Program.cs** — after exception handler, before routing:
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

For all 4 webhook endpoints, apply a 1 MB limit (webhooks are typically <100KB):

```csharp
[RequestSizeLimit(1 * 1024 * 1024)] // 1 MB — webhook payloads are small
```

**Files affected**: `Program.cs`, `StripeController.cs`, `CryptoPaymentController.cs`, `PayTrController.cs`, `IyzicoController.cs`

## Summary of All Changes

| # | Change | New Files | Modified Files |
|---|--------|-----------|----------------|
| 1 | JWT key enforcement | — | *(already implemented)* |
| 2 | Exception handler middleware | `Middleware/ExceptionHandlerMiddleware.cs` | `Program.cs` |
| 3 | Payment webhook idempotency | `028_payment_webhook_idempotency.sql`, `Helpers/WebhookIdempotencyHelper.cs` | `StripeController.cs`, `CryptoPaymentController.cs`, `PayTrController.cs`, `IyzicoController.cs` |
| 4 | Transaction race condition fix | — | `WalletService.cs`, `BotBetController.cs`, `PredictionController.cs` |
| 5 | Security headers middleware | `Middleware/SecurityHeadersMiddleware.cs` | `Program.cs` |
| 6 | Request body size limit | — | `Program.cs`, `StripeController.cs`, `CryptoPaymentController.cs`, `PayTrController.cs`, `IyzicoController.cs` |

**Total**: 4 new files, 1 new migration, 9 modified files

## Testing Strategy

- Exception handler: throw from a test endpoint, verify JSON response with traceId
- Webhook idempotency: send same event_id twice, verify second returns 200 with no side effects
- Webhook race: send same event_id concurrently, verify only one processes
- Race condition: concurrent debit calls for same user, verify correct transaction references
- Security headers: curl any endpoint, verify all 8 headers present
- HSTS: verify only present in non-development
- Request size: send >10MB body, verify 413 response
- Request size: send >1MB to webhook, verify 413 response

## Dependencies

- No new NuGet packages required
- PostgreSQL migration `028` must run before deploying webhook idempotency changes
- All changes are backward-compatible
