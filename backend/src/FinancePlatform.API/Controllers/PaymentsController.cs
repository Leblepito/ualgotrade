using System;
using System.IdentityModel.Tokens.Jwt;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace FinancePlatform.API.Controllers;

/// <summary>
/// Unified payment API — wraps Stripe Checkout Sessions (best practice).
/// Uses Stripe-hosted Checkout for PCI compliance — no card data on our servers.
/// Plans: free ($0), pro ($29/mo), premium ($99/mo).
/// </summary>
[ApiController]
[Route("api/payments")]
[Authorize]
public sealed class PaymentsController : ControllerBase
{
    private readonly StripeService _stripe;
    private readonly PostgresAuthRepository _repo;
    private readonly ILogger<PaymentsController> _logger;

    public PaymentsController(
        StripeService stripe,
        PostgresAuthRepository repo,
        ILogger<PaymentsController> logger)
    {
        _stripe = stripe;
        _repo = repo;
        _logger = logger;
    }

    /// <summary>
    /// Create a Stripe Checkout session for a subscription plan.
    /// Returns the Stripe-hosted checkout URL — redirect the user there.
    /// PCI-DSS compliant: no card data touches our server.
    /// </summary>
    [HttpPost("create-checkout")]
    public async Task<IActionResult> CreateCheckout([FromBody] CreateCheckoutRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.PlanCode) || request.PlanCode is not ("pro" or "premium"))
            return BadRequest(new { error = "planCode must be 'pro' or 'premium'." });

        try
        {
            var userId = AuthService.GetUserId(User);
            var email = User.Claims
                .FirstOrDefault(c => c.Type == JwtRegisteredClaimNames.Email)?.Value ?? "";

            // Check if already on this plan
            var current = await _repo.GetSubscriptionInfoAsync(userId, ct);
            if (current?.PlanCode == request.PlanCode && current.Status == "active")
                return BadRequest(new { error = $"You are already on the {request.PlanCode} plan." });

            var session = await _stripe.CreateCheckoutSessionAsync(userId, email, request.PlanCode, ct);

            return Ok(new { url = session.Url, sessionId = session.Id });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to create checkout for plan={Plan}", request.PlanCode);
            return StatusCode(500, new { error = "Payment creation failed. Please try again." });
        }
    }

    /// <summary>
    /// Get current user's subscription status.
    /// </summary>
    [HttpGet("subscription")]
    public async Task<IActionResult> GetSubscription(CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);

        var info = await _repo.GetSubscriptionInfoAsync(userId, ct);
        if (info is null)
        {
            return Ok(new
            {
                planCode = "free",
                status = "none",
                limits = PlanLimits.Free
            });
        }

        return Ok(new
        {
            planCode = info.PlanCode,
            status = info.Status,
            expiresAt = info.CurrentPeriodEnd,
            cancelAtPeriodEnd = info.CancelAtPeriodEnd,
            provider = info.Provider,
            limits = GetLimits(info.PlanCode)
        });
    }

    /// <summary>
    /// Cancel the current subscription at the end of the billing period.
    /// Uses Stripe's cancel_at_period_end — user keeps access until period ends.
    /// </summary>
    [HttpPost("cancel")]
    public async Task<IActionResult> Cancel(CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);

        var info = await _repo.GetSubscriptionInfoAsync(userId, ct);
        if (info is null || info.Status != "active")
            return BadRequest(new { error = "No active subscription to cancel." });

        if (info.Provider is "admin_grant")
            return BadRequest(new { error = "Admin-granted subscriptions cannot be cancelled via API." });

        try
        {
            var cancelled = await _stripe.CancelSubscriptionAsync(userId, ct);
            if (!cancelled)
                return BadRequest(new { error = "No Stripe subscription found." });

            return Ok(new
            {
                ok = true,
                message = "Subscription will be cancelled at the end of the current billing period.",
                expiresAt = info.CurrentPeriodEnd
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to cancel subscription for user={UserId}", userId);
            return StatusCode(500, new { error = "Cancellation failed. Please try again or contact support." });
        }
    }

    /// <summary>
    /// Redirect to Stripe Customer Portal for self-service subscription management.
    /// </summary>
    [HttpPost("portal")]
    public async Task<IActionResult> Portal(CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);
        var customerId = await _repo.GetStripeCustomerIdAsync(userId, ct);

        if (string.IsNullOrEmpty(customerId))
            return BadRequest(new { error = "No payment history found." });

        var portalSession = await _stripe.CreatePortalSessionAsync(
            customerId, "/settings", ct);

        return Ok(new { url = portalSession.Url });
    }

    private static object GetLimits(string planCode) => planCode switch
    {
        "pro" => PlanLimits.Pro,
        "premium" => PlanLimits.Premium,
        _ => PlanLimits.Free
    };
}

/// <summary>Plan rate limits and feature access.</summary>
public static class PlanLimits
{
    public static readonly object Free = new
    {
        backtestsPerDay = 3,
        strategiesPerDay = 3,
        predictionsPerDay = 3,
        liveTrading = false,
        copyTrade = false,
        apiAccess = false,
        prioritySupport = false,
        price = "$0/mo"
    };

    public static readonly object Pro = new
    {
        backtestsPerDay = -1, // unlimited
        strategiesPerDay = -1,
        predictionsPerDay = 20,
        liveTrading = false,
        copyTrade = true,
        apiAccess = false,
        prioritySupport = false,
        price = "$29/mo"
    };

    public static readonly object Premium = new
    {
        backtestsPerDay = -1,
        strategiesPerDay = -1,
        predictionsPerDay = -1,
        liveTrading = true,
        copyTrade = true,
        apiAccess = true,
        prioritySupport = true,
        price = "$99/mo"
    };
}

public sealed record CreateCheckoutRequest(string PlanCode);
