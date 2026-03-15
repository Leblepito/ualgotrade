using System;
using System.IO;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Helpers;
using FinancePlatform.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/crypto")]
public sealed class CryptoPaymentController : ControllerBase
{
    private readonly NowPaymentsService _nowPayments;
    private readonly WalletService _wallet;
    private readonly ILogger<CryptoPaymentController> _logger;
    private readonly string _connectionString;

    public CryptoPaymentController(
        NowPaymentsService nowPayments,
        WalletService wallet,
        ILogger<CryptoPaymentController> logger,
        IConfiguration config)
    {
        _nowPayments = nowPayments;
        _wallet = wallet;
        _logger = logger;
        _connectionString = config.GetConnectionString("Postgres")
            ?? config["POSTGRES_CONNECTION_STRING"]
            ?? throw new InvalidOperationException("Postgres connection string not configured.");
    }

    /// <summary>
    /// Creates a NOWPayments invoice for USDT payment.
    /// Returns the invoice URL to redirect the user.
    /// </summary>
    [Authorize]
    [HttpPost("checkout")]
    public async Task<IActionResult> CreateCryptoCheckout(
        [FromBody] CryptoCheckoutRequest request,
        CancellationToken ct)
    {
        var (planCode, validationError) = PlanValidationHelper.ValidatePlanCode(request?.PlanCode);
        if (validationError is not null)
            return validationError;

        var userId = AuthService.GetUserId(User);

        try
        {
            var (invoiceUrl, invoiceId) = await _nowPayments.CreateInvoiceAsync(userId, planCode!, ct);
            return Ok(new { invoiceUrl, invoiceId });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to create crypto checkout for user {UserId}", userId);
            return StatusCode(500, new { error = "Failed to create crypto payment. Please try again." });
        }
    }

    /// <summary>
    /// NOWPayments IPN (Instant Payment Notification) webhook.
    /// Called by NOWPayments when a payment status changes.
    /// </summary>
    [HttpPost("webhook")]
    [AllowAnonymous]
    [RequestSizeLimit(1_048_576)] // 1 MB
    public async Task<IActionResult> Webhook(CancellationToken ct)
    {
        var body = await new StreamReader(HttpContext.Request.Body).ReadToEndAsync(ct);
        var signature = Request.Headers["x-nowpayments-sig"].ToString();

        if (!_nowPayments.ValidateIpnSignature(body, signature))
        {
            _logger.LogWarning("NOWPayments webhook signature validation failed");
            return BadRequest(new { error = "Invalid signature." });
        }

        try
        {
            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;

            var paymentStatus = root.TryGetProperty("payment_status", out var statusProp)
                ? statusProp.GetString() : null;
            var orderId = root.TryGetProperty("order_id", out var orderProp)
                ? orderProp.GetString() : null;
            var paymentId = root.TryGetProperty("payment_id", out var paymentProp)
                ? paymentProp.GetRawText().Trim('"') : null;

            _logger.LogInformation("NOWPayments webhook: status={Status}, orderId={OrderId}, paymentId={PaymentId}",
                paymentStatus, orderId, paymentId);

            // Idempotency check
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
                if (paymentStatus == "finished" && !string.IsNullOrEmpty(orderId))
                {
                    if (orderId.StartsWith("coin|"))
                    {
                        var parts = orderId.Split('|');
                        if (parts.Length >= 2 && Guid.TryParse(parts[1], out var purchaseId))
                        {
                            _logger.LogInformation("NOWPayments coin purchase completed: {PurchaseId}", purchaseId);
                            await _wallet.CompletePurchaseAsync(purchaseId, ct);
                        }
                    }
                    else
                    {
                        await _nowPayments.HandlePaymentFinishedAsync(orderId, paymentId ?? "unknown", ct);
                    }
                }
                else if (paymentStatus is "partially_paid" or "confirming" or "sending")
                {
                    _logger.LogInformation("NOWPayments payment in progress: {Status} for order {OrderId}",
                        paymentStatus, orderId);
                }
                else if (paymentStatus is "failed" or "expired" or "refunded")
                {
                    _logger.LogWarning("NOWPayments payment failed/expired: {Status} for order {OrderId}",
                        paymentStatus, orderId);
                }

                await WebhookIdempotencyHelper.MarkCompletedAsync(idempConn, eventId, ct);
            }
            catch (Exception ex)
            {
                await WebhookIdempotencyHelper.MarkFailedAsync(idempConn, eventId, ct);
                _logger.LogError(ex, "Error processing NOWPayments webhook");
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error parsing NOWPayments webhook");
        }

        return Ok(new { received = true });
    }
}

public sealed record CryptoCheckoutRequest(string? PlanCode);
