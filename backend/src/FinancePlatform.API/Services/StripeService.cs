using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Options;
using Stripe;
using Stripe.Checkout;

namespace FinancePlatform.API.Services;

/// <summary>Subscription info returned to the client.</summary>
public sealed class SubscriptionInfo
{
    public string? PlanCode { get; set; }
    public string Status { get; set; } = "none";
    public string? StripeSubscriptionId { get; set; }
    public DateTime? CurrentPeriodEnd { get; set; }
    public bool CancelAtPeriodEnd { get; set; }
    public string Provider { get; set; } = "none";
}

public class StripeService
{
    private readonly StripeOptions _opts;
    private readonly Auth.PostgresAuthRepository _repo;

    public StripeService(IOptions<StripeOptions> opts, Auth.PostgresAuthRepository repo, FirstPurchaseDiscountService discount)
    {
        _opts = opts.Value;
        _repo = repo;
        _discount = discount;
        StripeConfiguration.ApiKey = _opts.SecretKey;
    }

    /// <summary>For Moq proxy generation only.</summary>
    protected StripeService() { _opts = null!; _repo = null!; _discount = null!; }

    private readonly FirstPurchaseDiscountService _discount;

    public string GetPriceId(string planCode) => planCode switch
    {
        "pro" => _opts.ProPriceId,
        "premium" => _opts.PremiumPriceId,
        _ => throw new ArgumentException($"Unknown plan: {planCode}")
    };

    public virtual async Task<Session> CreateCheckoutSessionAsync(
        Guid userId,
        string email,
        string planCode,
        CancellationToken ct)
    {
        var priceId = GetPriceId(planCode);

        // Find or create Stripe customer
        var customerId = await FindOrCreateCustomerAsync(userId, email, ct);

        // Check first-purchase discount eligibility
        var (_, discountAmount, isFirstPurchase) = await _discount.CalculatePriceAsync(userId, planCode, ct);

        var options = new SessionCreateOptions
        {
            Customer = customerId,
            Mode = "subscription",
            PaymentMethodCollection = "always",
            // Stripe auto-shows region-appropriate methods (Card, SEPA, iDEAL, Bancontact, ACH, Link, Apple Pay, Google Pay)
            LineItems = new()
            {
                new SessionLineItemOptions
                {
                    Price = priceId,
                    Quantity = 1,
                }
            },
            SuccessUrl = _opts.SuccessUrl + "?session_id={CHECKOUT_SESSION_ID}",
            CancelUrl = _opts.CancelUrl,
            Metadata = new()
            {
                { "user_id", userId.ToString() },
                { "plan_code", planCode },
                { "is_first_purchase", isFirstPurchase.ToString() },
                { "discount_applied", discountAmount.ToString("F2") },
            },
            SubscriptionData = new SessionSubscriptionDataOptions
            {
                Metadata = new()
                {
                    { "user_id", userId.ToString() },
                    { "plan_code", planCode },
                }
            }
        };

        // Apply first-purchase discount as a one-time Stripe coupon on the first invoice
        if (isFirstPurchase && discountAmount > 0)
        {
            var couponService = new CouponService();
            var coupon = await couponService.CreateAsync(new CouponCreateOptions
            {
                PercentOff = (decimal)FirstPurchaseDiscountService.DiscountPct,
                Duration = "once",
                Name = $"First Purchase {FirstPurchaseDiscountService.DiscountPct}% Off",
                MaxRedemptions = 1,
            }, cancellationToken: ct);

            options.Discounts = new List<SessionDiscountOptions>
            {
                new() { Coupon = coupon.Id }
            };
        }

        var service = new SessionService();
        return await service.CreateAsync(options, cancellationToken: ct);
    }

    /// <summary>
    /// Creates a one-time payment checkout for Asian payment methods (Alipay, WeChat Pay, GrabPay, FPX, PromptPay)
    /// that don't support recurring subscriptions.
    /// </summary>
    public async Task<Session> CreateOnetimeCheckoutSessionAsync(
        Guid userId,
        string email,
        string planCode,
        CancellationToken ct)
    {
        // Calculate price with first-purchase discount
        var (finalPrice, discountAmount, isFirstPurchase) = await _discount.CalculatePriceAsync(userId, planCode, ct);
        var amountCents = (long)(finalPrice * 100);

        var customerId = await FindOrCreateCustomerAsync(userId, email, ct);

        var productName = isFirstPurchase
            ? $"uAlgoTrade {planCode.ToUpperInvariant()} — 30 day access (first purchase {FirstPurchaseDiscountService.DiscountPct}% off!)"
            : $"uAlgoTrade {planCode.ToUpperInvariant()} — 30 day access";

        var options = new SessionCreateOptions
        {
            Customer = customerId,
            Mode = "payment",
            PaymentMethodTypes = new List<string>
            {
                "alipay", "wechat_pay", "grabpay", "fpx", "promptpay"
            },
            LineItems = new()
            {
                new SessionLineItemOptions
                {
                    PriceData = new SessionLineItemPriceDataOptions
                    {
                        Currency = "usd",
                        UnitAmount = amountCents,
                        ProductData = new SessionLineItemPriceDataProductDataOptions
                        {
                            Name = productName,
                        },
                    },
                    Quantity = 1,
                }
            },
            PaymentIntentData = new SessionPaymentIntentDataOptions
            {
                Metadata = new()
                {
                    { "user_id", userId.ToString() },
                    { "plan_code", planCode },
                    { "payment_type", "onetime" },
                    { "is_first_purchase", isFirstPurchase.ToString() },
                    { "discount_applied", discountAmount.ToString("F2") },
                    { "original_amount", FirstPurchaseDiscountService.GetBasePrice(planCode).ToString("F2") },
                }
            },
            SuccessUrl = _opts.SuccessUrl + "?session_id={CHECKOUT_SESSION_ID}",
            CancelUrl = _opts.CancelUrl,
            Metadata = new()
            {
                { "user_id", userId.ToString() },
                { "plan_code", planCode },
                { "payment_type", "onetime" },
                { "is_first_purchase", isFirstPurchase.ToString() },
                { "discount_applied", discountAmount.ToString("F2") },
            },
        };

        var service = new SessionService();
        return await service.CreateAsync(options, cancellationToken: ct);
    }

    /// <summary>
    /// Handles a completed one-time payment checkout — creates a 30-day subscription record.
    /// </summary>
    public async Task HandleOnetimeCheckoutCompleted(Session session, CancellationToken ct)
    {
        if (!Guid.TryParse(session.Metadata.GetValueOrDefault("user_id"), out var userId))
            return;

        var planCode = session.Metadata.GetValueOrDefault("plan_code") ?? "pro";
        var isFirstPurchase = session.Metadata.GetValueOrDefault("is_first_purchase") == "True";
        _ = decimal.TryParse(session.Metadata.GetValueOrDefault("discount_applied"), out var discountApplied);
        _ = decimal.TryParse(session.Metadata.GetValueOrDefault("original_amount"), out var originalAmount);

        await _repo.UpsertSubscriptionAsync(
            userId,
            planCode,
            "active",
            provider: "stripe_onetime",
            providerCustomerId: session.CustomerId,
            providerSubscriptionId: session.PaymentIntentId,
            ct,
            periodStart: DateTime.UtcNow,
            periodEnd: DateTime.UtcNow.AddDays(30));

        // Record payment transaction with discount metadata
        var finalAmount = originalAmount > 0 ? originalAmount - discountApplied : FirstPurchaseDiscountService.GetBasePrice(planCode);
        await _discount.RecordPaymentTransactionAsync(
            userId, null, finalAmount, "usd", "stripe_onetime",
            session.PaymentIntentId, isFirstPurchase, discountApplied,
            originalAmount > 0 ? originalAmount : null, ct);
    }

    /// <summary>
    /// Creates a one-time Stripe Checkout for purchasing u2Coin tokens.
    /// </summary>
    public async Task<Session> CreateCoinCheckoutSessionAsync(
        Guid userId,
        string email,
        long coinAmount,
        long fiatCents,
        Guid purchaseId,
        CancellationToken ct)
    {
        var customerId = await FindOrCreateCustomerAsync(userId, email, ct);

        var options = new SessionCreateOptions
        {
            Customer = customerId,
            Mode = "payment",
            PaymentMethodCollection = "always",
            LineItems = new()
            {
                new SessionLineItemOptions
                {
                    PriceData = new SessionLineItemPriceDataOptions
                    {
                        Currency = "usd",
                        UnitAmount = fiatCents,
                        ProductData = new SessionLineItemPriceDataProductDataOptions
                        {
                            Name = $"u2Coin Token Purchase — {coinAmount:N0} coins",
                        },
                    },
                    Quantity = 1,
                }
            },
            SuccessUrl = _opts.SuccessUrl + "?coin_purchase=success",
            CancelUrl = _opts.CancelUrl,
            Metadata = new()
            {
                { "user_id", userId.ToString() },
                { "payment_type", "coin_purchase" },
                { "purchase_id", purchaseId.ToString() },
                { "coin_amount", coinAmount.ToString() },
            },
        };

        var service = new SessionService();
        return await service.CreateAsync(options, cancellationToken: ct);
    }

    public async Task<Stripe.BillingPortal.Session> CreatePortalSessionAsync(
        string stripeCustomerId,
        string returnUrl,
        CancellationToken ct)
    {
        var options = new Stripe.BillingPortal.SessionCreateOptions
        {
            Customer = stripeCustomerId,
            ReturnUrl = returnUrl,
        };
        var service = new Stripe.BillingPortal.SessionService();
        return await service.CreateAsync(options, cancellationToken: ct);
    }

    public async Task HandleCheckoutCompleted(Session session, CancellationToken ct)
    {
        if (!Guid.TryParse(session.Metadata.GetValueOrDefault("user_id"), out var userId))
        {
            // Orphan session — log warning for manual investigation
            System.Console.WriteLine($"⚠️ Stripe checkout completed but user_id missing/invalid. Session={session.Id}, Customer={session.CustomerId}");
            return;
        }

        var planCode = session.Metadata.GetValueOrDefault("plan_code") ?? "pro";
        var isFirstPurchase = session.Metadata.GetValueOrDefault("is_first_purchase") == "True";
        _ = decimal.TryParse(session.Metadata.GetValueOrDefault("discount_applied"), out var discountApplied);

        await _repo.UpsertSubscriptionAsync(
            userId,
            planCode,
            "active",
            provider: "stripe",
            providerCustomerId: session.CustomerId,
            providerSubscriptionId: session.SubscriptionId,
            ct);

        // Record payment transaction with discount metadata
        var basePrice = FirstPurchaseDiscountService.GetBasePrice(planCode);
        await _discount.RecordPaymentTransactionAsync(
            userId, null, basePrice - discountApplied, "usd", "stripe",
            session.SubscriptionId, isFirstPurchase, discountApplied,
            isFirstPurchase ? basePrice : null, ct);
    }

    public async Task HandleSubscriptionUpdated(Subscription subscription, CancellationToken ct)
    {
        if (!Guid.TryParse(subscription.Metadata.GetValueOrDefault("user_id"), out var userId))
        {
            // Try to find user by customer id
            userId = await _repo.FindUserIdByStripeCustomerIdAsync(subscription.CustomerId, ct);
            if (userId == Guid.Empty) return;
        }

        var planCode = subscription.Metadata.GetValueOrDefault("plan_code") ?? "pro";
        var status = MapStripeStatus(subscription.Status);

        await _repo.UpsertSubscriptionAsync(
            userId,
            planCode,
            status,
            provider: "stripe",
            providerCustomerId: subscription.CustomerId,
            providerSubscriptionId: subscription.Id,
            ct,
            periodStart: subscription.CurrentPeriodStart,
            periodEnd: subscription.CurrentPeriodEnd,
            cancelAt: subscription.CancelAt);
    }

    public async Task HandleSubscriptionDeleted(Subscription subscription, CancellationToken ct)
    {
        if (!Guid.TryParse(subscription.Metadata.GetValueOrDefault("user_id"), out var userId))
        {
            userId = await _repo.FindUserIdByStripeCustomerIdAsync(subscription.CustomerId, ct);
            if (userId == Guid.Empty) return;
        }

        await _repo.CancelSubscriptionAsync(userId, ct);
    }

    private async Task<string> FindOrCreateCustomerAsync(Guid userId, string email, CancellationToken ct)
    {
        var existingCustomerId = await _repo.GetStripeCustomerIdAsync(userId, ct);
        if (!string.IsNullOrEmpty(existingCustomerId))
            return existingCustomerId;

        var options = new CustomerCreateOptions
        {
            Email = email,
            Metadata = new() { { "user_id", userId.ToString() } }
        };
        var service = new CustomerService();
        var customer = await service.CreateAsync(options, cancellationToken: ct);

        // Persist the Stripe customer ID so we don't create duplicates
        await _repo.SaveStripeCustomerIdAsync(userId, customer.Id, ct);

        return customer.Id;
    }

    /// <summary>
    /// Cancel a user's Stripe subscription at period end (not immediate).
    /// Uses Stripe Billing API — sets cancel_at_period_end = true.
    /// </summary>
    public async Task<bool> CancelSubscriptionAsync(Guid userId, CancellationToken ct)
    {
        var subId = await _repo.GetStripeSubscriptionIdAsync(userId, ct);
        if (string.IsNullOrEmpty(subId))
            return false;

        var service = new SubscriptionService();
        await service.UpdateAsync(subId, new SubscriptionUpdateOptions
        {
            CancelAtPeriodEnd = true,
        }, cancellationToken: ct);

        return true;
    }

    /// <summary>
    /// Get the current subscription status directly from our DB.
    /// </summary>
    public async Task<SubscriptionInfo?> GetSubscriptionInfoAsync(Guid userId, CancellationToken ct)
    {
        return await _repo.GetSubscriptionInfoAsync(userId, ct);
    }

    private static string MapStripeStatus(string stripeStatus) => stripeStatus switch
    {
        "active" => "active",
        "trialing" => "trialing",
        "past_due" => "past_due",
        "canceled" => "canceled",
        "unpaid" => "past_due",
        "incomplete" => "past_due",
        "incomplete_expired" => "expired",
        _ => "canceled"
    };
}
