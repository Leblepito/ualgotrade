using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Helpers;
using FinancePlatform.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Npgsql;
using Stripe;
using Stripe.Checkout;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/stripe")]
public sealed class StripeController : ControllerBase
{
    private readonly StripeService _stripe;
    private readonly StripeOptions _opts;
    private readonly PostgresAuthRepository _repo;
    private readonly WalletService _wallet;
    private readonly ILogger<StripeController> _logger;
    private readonly NpgsqlDataSource _db;

    public StripeController(
        StripeService stripe,
        IOptions<StripeOptions> opts,
        PostgresAuthRepository repo,
        WalletService wallet,
        ILogger<StripeController> logger,
        NpgsqlDataSource db)
    {
        _stripe = stripe;
        _opts = opts.Value;
        _repo = repo;
        _wallet = wallet;
        _logger = logger;
        _db = db;
    }

    /// <summary>
    /// Creates a Stripe Checkout session for Pro or Premium plan.
    /// </summary>
    [Authorize]
    [HttpPost("checkout")]
    [ProducesResponseType(200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(500)]
    public async Task<IActionResult> CreateCheckout(
        [FromBody] CheckoutRequest request,
        CancellationToken ct)
    {
        var (planCode, validationError) = PlanValidationHelper.ValidatePlanCode(request?.PlanCode);
        if (validationError is not null)
            return validationError;

        try
        {
            var userId = AuthService.GetUserId(User);
            var email = User.Claims.FirstOrDefault(c => c.Type == System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Email)?.Value ?? "";

            var session = await _stripe.CreateCheckoutSessionAsync(userId, email, planCode!, ct);

            return Ok(new { sessionId = session.Id, url = session.Url });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to create Stripe checkout");
            return StatusCode(500, new { error = "Failed to create payment. Please try again." });
        }
    }

    /// <summary>
    /// Creates a one-time Stripe Checkout for Asian payment methods (Alipay, WeChat Pay, etc.)
    /// </summary>
    [Authorize]
    [HttpPost("checkout-onetime")]
    public async Task<IActionResult> CreateOnetimeCheckout(
        [FromBody] CheckoutRequest request,
        CancellationToken ct)
    {
        var (planCode, validationError) = PlanValidationHelper.ValidatePlanCode(request?.PlanCode);
        if (validationError is not null)
            return validationError;

        try
        {
            var userId = AuthService.GetUserId(User);
            var email = User.Claims.FirstOrDefault(c => c.Type == System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Email)?.Value ?? "";

            var session = await _stripe.CreateOnetimeCheckoutSessionAsync(userId, email, planCode!, ct);

            return Ok(new { sessionId = session.Id, url = session.Url });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to create one-time Stripe checkout");
            return StatusCode(500, new { error = "Failed to create payment. Please try again." });
        }
    }

    /// <summary>
    /// Creates a Stripe Customer Portal session for managing subscription.
    /// </summary>
    [Authorize]
    [HttpPost("portal")]
    public async Task<IActionResult> CreatePortal(CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);
        var customerId = await _repo.GetStripeCustomerIdAsync(userId, ct);

        if (string.IsNullOrEmpty(customerId))
            return BadRequest(new { error = "No Stripe customer found. Subscribe first." });

        var returnUrl = string.IsNullOrEmpty(_opts.SuccessUrl) ? "/" : _opts.SuccessUrl;
        var portalSession = await _stripe.CreatePortalSessionAsync(customerId, returnUrl, ct);

        return Ok(new { url = portalSession.Url });
    }

    /// <summary>
    /// Stripe webhook receiver — processes checkout.session.completed,
    /// customer.subscription.updated/deleted events.
    /// </summary>
    [HttpPost("webhook")]
    [AllowAnonymous]
    [RequestSizeLimit(1_048_576)] // 1 MB
    public async Task<IActionResult> Webhook(CancellationToken ct)
    {
        var json = await new StreamReader(HttpContext.Request.Body).ReadToEndAsync(ct);
        var signatureHeader = Request.Headers["Stripe-Signature"].FirstOrDefault();

        Event stripeEvent;
        try
        {
            stripeEvent = EventUtility.ConstructEvent(json, signatureHeader, _opts.WebhookSecret);
        }
        catch (StripeException ex)
        {
            _logger.LogWarning("Stripe webhook signature verification failed: {Message}", ex.Message);
            return BadRequest(new { error = "Invalid signature." });
        }

        // Idempotency check — INSERT-first pattern prevents TOCTOU race
        await using var idempConn = await _db.OpenConnectionAsync(ct);

        if (!await WebhookIdempotencyHelper.TryClaimAsync(idempConn, stripeEvent.Id, "stripe", stripeEvent.Type, ct))
        {
            _logger.LogInformation("Stripe webhook {EventId} already processed, skipping", stripeEvent.Id);
            return Ok(new { received = true });
        }

        try
        {
            switch (stripeEvent.Type)
            {
                case EventTypes.CheckoutSessionCompleted:
                    var session = stripeEvent.Data.Object as Session;
                    if (session is not null)
                    {
                        var paymentType = session.Metadata?.GetValueOrDefault("payment_type");
                        if (paymentType == "coin_purchase")
                        {
                            var purchaseIdStr = session.Metadata?.GetValueOrDefault("purchase_id");
                            if (Guid.TryParse(purchaseIdStr, out var purchaseId))
                            {
                                _logger.LogInformation("Stripe coin purchase completed: {PurchaseId}", purchaseId);
                                await _wallet.CompletePurchaseAsync(purchaseId, ct);
                            }
                        }
                        else if (paymentType == "onetime")
                            await _stripe.HandleOnetimeCheckoutCompleted(session, ct);
                        else
                            await _stripe.HandleCheckoutCompleted(session, ct);
                    }
                    break;

                case EventTypes.CustomerSubscriptionUpdated:
                    var subUpdated = stripeEvent.Data.Object as Subscription;
                    if (subUpdated is not null)
                        await _stripe.HandleSubscriptionUpdated(subUpdated, ct);
                    break;

                case EventTypes.CustomerSubscriptionDeleted:
                    var subDeleted = stripeEvent.Data.Object as Subscription;
                    if (subDeleted is not null)
                        await _stripe.HandleSubscriptionDeleted(subDeleted, ct);
                    break;

                case EventTypes.InvoicePaymentFailed:
                    var invoice = stripeEvent.Data.Object as Invoice;
                    if (invoice is not null)
                    {
                        _logger.LogWarning("Stripe invoice payment failed for customer {CustomerId}, subscription {SubId}",
                            invoice.CustomerId, invoice.SubscriptionId);
                        // Subscription status will be updated via customer.subscription.updated event
                    }
                    break;

                default:
                    _logger.LogInformation("Unhandled Stripe event: {Type}", stripeEvent.Type);
                    break;
            }

            await WebhookIdempotencyHelper.MarkCompletedAsync(idempConn, stripeEvent.Id, ct);
        }
        catch (Exception ex)
        {
            await WebhookIdempotencyHelper.MarkFailedAsync(idempConn, stripeEvent.Id, ct);
            _logger.LogError(ex, "Stripe webhook processing failed for event {EventId} ({Type})", stripeEvent.Id, stripeEvent.Type);
            // Return 200 to prevent Stripe retry loops — event is marked failed for manual review
            return Ok(new { received = true, error = "Processing failed — logged for review" });
        }

        return Ok(new { received = true });
    }
}

public sealed record CheckoutRequest(string? PlanCode);
