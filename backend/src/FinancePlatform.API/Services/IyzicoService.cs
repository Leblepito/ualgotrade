using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Iyzipay;
using Iyzipay.Model;
using Iyzipay.Request;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using FinancePlatform.API.Auth;

namespace FinancePlatform.API.Services;

public sealed class IyzicoService
{
    private readonly IyzicoOptions _opts;
    private readonly PostgresAuthRepository _repo;
    private readonly ILogger<IyzicoService> _logger;
    private readonly Iyzipay.Options _iyziOptions;
    private readonly FirstPurchaseDiscountService _discount;

    public IyzicoService(
        IOptions<IyzicoOptions> opts,
        PostgresAuthRepository repo,
        ILogger<IyzicoService> logger,
        FirstPurchaseDiscountService discount)
    {
        _opts = opts.Value;
        _repo = repo;
        _logger = logger;
        _discount = discount;

        _iyziOptions = new Iyzipay.Options
        {
            ApiKey = _opts.ApiKey,
            SecretKey = _opts.SecretKey,
            BaseUrl = _opts.BaseUrl,
        };
    }

    /// <summary>
    /// Creates an iyzico Checkout Form and returns the payment page URL.
    /// </summary>
    public async Task<string> CreateCheckoutAsync(
        Guid userId,
        string email,
        string planCode,
        string userIp,
        CancellationToken ct)
    {
        // Calculate price with first-purchase discount
        var (finalPrice, discountAmount, isFirstPurchase) = await _discount.CalculatePriceAsync(userId, planCode, ct);
        var price = finalPrice.ToString("F2");
        var basketId = $"{userId}|{planCode}|{(isFirstPurchase ? "1" : "0")}|{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}";
        var userName = email.Split('@')[0];

        var request = new CreateCheckoutFormInitializeRequest
        {
            Locale = Locale.EN.ToString(),
            ConversationId = userId.ToString(),
            Price = price,
            PaidPrice = price,
            Currency = Currency.USD.ToString(),
            BasketId = basketId,
            PaymentGroup = PaymentGroup.PRODUCT.ToString(),
            CallbackUrl = _opts.CallbackUrl,
        };

        // Buyer (required by iyzico)
        var buyer = new Buyer
        {
            Id = userId.ToString(),
            Name = userName,
            Surname = "User",
            Email = email,
            Ip = userIp,
            RegistrationAddress = "N/A",
            City = "Istanbul",
            Country = "Turkey",
            // NOTE: Using placeholder identity for testing. Production should require real KYC data.
            IdentityNumber = "00000000000",
        };
        request.Buyer = buyer;

        // Billing address (required)
        var billingAddress = new Address
        {
            ContactName = $"{userName} User",
            City = "Istanbul",
            Country = "Turkey",
            Description = "N/A",
        };
        request.BillingAddress = billingAddress;

        // Shipping address (required, same as billing)
        request.ShippingAddress = billingAddress;

        // Basket items
        var itemName = isFirstPurchase
            ? $"uAlgoTrade {planCode.ToUpperInvariant()} Plan - 30 day access ({FirstPurchaseDiscountService.DiscountPct}% off!)"
            : $"uAlgoTrade {planCode.ToUpperInvariant()} Plan - 30 day access";
        var items = new List<BasketItem>
        {
            new BasketItem
            {
                Id = planCode,
                Name = itemName,
                Category1 = "Subscription",
                ItemType = BasketItemType.VIRTUAL.ToString(),
                Price = price,
            }
        };
        request.BasketItems = items;

        // Iyzipay v2 SDK returns Task<T> — must await
        var result = await CheckoutFormInitialize.Create(request, _iyziOptions);

        if (result.Status != "success")
        {
            _logger.LogError("iyzico checkout form creation failed: {ErrorCode} {ErrorMessage}",
                result.ErrorCode, result.ErrorMessage);
            throw new InvalidOperationException($"iyzico error: {result.ErrorMessage ?? result.ErrorCode}");
        }

        _logger.LogInformation("iyzico checkout form created for user {UserId}, plan {Plan}, basketId {BasketId}",
            userId, planCode, basketId);

        return result.PaymentPageUrl;
    }

    /// <summary>
    /// Handles the iyzico callback — retrieves payment result and activates subscription.
    /// Returns (success, redirectUrl).
    /// </summary>
    public async Task<(bool success, string redirectUrl)> HandleCallbackAsync(string token, CancellationToken ct)
    {
        var retrieveRequest = new RetrieveCheckoutFormRequest
        {
            Token = token,
        };

        // Iyzipay v2 SDK returns Task<T> — must await
        var result = await CheckoutForm.Retrieve(retrieveRequest, _iyziOptions);

        _logger.LogInformation("iyzico callback result: Status={Status}, PaymentStatus={PaymentStatus}, BasketId={BasketId}",
            result.Status, result.PaymentStatus, result.BasketId);

        if (result.Status == "success" && result.PaymentStatus == "SUCCESS")
        {
            // Parse basketId: "userId|planCode|isFirstPurchase|timestamp"
            var parts = result.BasketId?.Split('|');
            if (parts is not { Length: >= 2 } || !Guid.TryParse(parts[0], out var userId))
            {
                _logger.LogWarning("Invalid basketId format in iyzico callback: {BasketId}", result.BasketId);
                return (false, _opts.CancelUrl + "?iyzico_error=invalid_basket");
            }

            var planCode = parts[1];
            var wasFirstPurchase = parts.Length >= 3 && parts[2] == "1";

            // Verify conversationId matches userId (prevents token replay across users)
            if (result.ConversationId != userId.ToString())
            {
                _logger.LogWarning("iyzico conversationId mismatch: expected {Expected}, got {Actual}",
                    userId, result.ConversationId);
                return (false, _opts.CancelUrl + "?iyzico_error=verification_failed");
            }

            // Verify payment amount — calculate expected price (with potential first-purchase discount)
            var (expectedFinalPrice, discountAmount, _) = await _discount.CalculatePriceAsync(userId, planCode, ct);
            var expectedPriceStr = expectedFinalPrice.ToString("F2");
            // Also accept base price (discount may have been consumed between checkout creation and callback)
            var basePriceStr = FirstPurchaseDiscountService.GetBasePrice(planCode).ToString("F2");
            if (result.PaidPrice != expectedPriceStr && result.PaidPrice != basePriceStr)
            {
                _logger.LogWarning("iyzico amount mismatch: expected {Expected} or {Base}, got {Actual} for plan {Plan}",
                    expectedPriceStr, basePriceStr, result.PaidPrice, planCode);
                return (false, _opts.CancelUrl + "?iyzico_error=amount_mismatch");
            }

            await _repo.UpsertSubscriptionAsync(
                userId,
                planCode,
                "active",
                provider: "iyzico",
                providerCustomerId: null,
                providerSubscriptionId: result.PaymentId,
                ct,
                periodStart: DateTime.UtcNow,
                periodEnd: DateTime.UtcNow.AddDays(30));

            // Record payment transaction with discount metadata
            var paidAmount = decimal.TryParse(result.PaidPrice, out var pa) ? pa : expectedFinalPrice;
            var basePrice = FirstPurchaseDiscountService.GetBasePrice(planCode);
            var actualDiscount = basePrice - paidAmount;
            await _discount.RecordPaymentTransactionAsync(
                userId, null, paidAmount, "usd", "iyzico",
                result.PaymentId, wasFirstPurchase && actualDiscount > 0, Math.Max(0, actualDiscount),
                wasFirstPurchase ? basePrice : null, ct);

            _logger.LogInformation("iyzico subscription activated: user {UserId}, plan {Plan}, paymentId {PaymentId}",
                userId, planCode, result.PaymentId);

            return (true, _opts.SuccessUrl + "?iyzico_success=1");
        }

        _logger.LogWarning("iyzico payment failed: Status={Status}, PaymentStatus={PaymentStatus}, ErrorCode={ErrorCode}, ErrorMessage={ErrorMessage}",
            result.Status, result.PaymentStatus, result.ErrorCode, result.ErrorMessage);

        return (false, _opts.CancelUrl + "?iyzico_error=1");
    }
}
