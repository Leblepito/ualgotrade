using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using FinancePlatform.API.Auth;

namespace FinancePlatform.API.Services;

public sealed class PayTrService
{
    private readonly PayTrOptions _opts;
    private readonly PostgresAuthRepository _repo;
    private readonly HttpClient _http;
    private readonly ILogger<PayTrService> _logger;
    private readonly FirstPurchaseDiscountService _discount;

    public PayTrService(
        IOptions<PayTrOptions> opts,
        PostgresAuthRepository repo,
        HttpClient http,
        ILogger<PayTrService> logger,
        FirstPurchaseDiscountService discount)
    {
        _opts = opts.Value;
        _repo = repo;
        _http = http;
        _logger = logger;
        _discount = discount;
    }

    /// <summary>
    /// Creates a PayTR payment token and returns the checkout URL.
    /// PayTR iFrame API: POST form data to get-token endpoint, receive token, build iframe URL.
    /// </summary>
    public async Task<string> CreatePaymentTokenAsync(
        Guid userId,
        string email,
        string planCode,
        string userIp,
        CancellationToken ct)
    {
        var merchantOid = $"{userId}|{planCode}|{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}";

        // Calculate price with first-purchase discount
        var (finalPrice, discountAmount, isFirstPurchase) = await _discount.CalculatePriceAsync(userId, planCode, ct);
        var paymentAmount = ((int)(finalPrice * 100)).ToString(); // cents
        var priceStr = finalPrice.ToString("F2");

        // user_basket: Base64 encoded JSON array [[name, price, quantity]]
        var itemName = isFirstPurchase
            ? $"uAlgoTrade {planCode.ToUpperInvariant()} Plan - 30 day access ({FirstPurchaseDiscountService.DiscountPct}% off!)"
            : $"uAlgoTrade {planCode.ToUpperInvariant()} Plan - 30 day access";
        var basketJson = JsonSerializer.Serialize(new object[]
        {
            new object[] { itemName, priceStr, 1 }
        });
        var userBasket = Convert.ToBase64String(Encoding.UTF8.GetBytes(basketJson));

        const string noInstallment = "1";
        const string maxInstallment = "0";
        const string currency = "USD";
        const string testMode = "0";

        // Hash string: merchant_id + user_ip + merchant_oid + email + payment_amount +
        //              user_basket + no_installment + max_installment + currency + test_mode + merchant_salt
        var hashStr = string.Concat(
            _opts.MerchantId,
            userIp,
            merchantOid,
            email,
            paymentAmount,
            userBasket,
            noInstallment,
            maxInstallment,
            currency,
            testMode,
            _opts.MerchantSalt);

        var paytrToken = ComputeHmacSha256Base64(hashStr, _opts.MerchantKey);

        var formData = new Dictionary<string, string>
        {
            ["merchant_id"] = _opts.MerchantId,
            ["user_ip"] = userIp,
            ["merchant_oid"] = merchantOid,
            ["email"] = email,
            ["payment_amount"] = paymentAmount,
            ["paytr_token"] = paytrToken,
            ["user_basket"] = userBasket,
            ["debug_on"] = "0",
            ["no_installment"] = noInstallment,
            ["max_installment"] = maxInstallment,
            ["currency"] = currency,
            ["test_mode"] = testMode,
            ["merchant_ok_url"] = _opts.MerchantOkUrl,
            ["merchant_fail_url"] = _opts.MerchantFailUrl,
            // PayTR also requires user_name, user_address, user_phone for iFrame
            ["user_name"] = email.Split('@')[0],
            ["user_address"] = "N/A",
            ["user_phone"] = "0000000000",
        };

        var content = new FormUrlEncodedContent(formData);
        var response = await _http.PostAsync("https://www.paytr.com/odeme/api/get-token", content, ct);
        var responseBody = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError("PayTR get-token failed: {Status} {Body}", response.StatusCode, responseBody);
            throw new InvalidOperationException($"PayTR API error: {response.StatusCode}");
        }

        using var doc = JsonDocument.Parse(responseBody);
        var root = doc.RootElement;

        var status = root.TryGetProperty("status", out var statusProp) ? statusProp.GetString() : null;
        if (status != "success")
        {
            var reason = root.TryGetProperty("reason", out var reasonProp) ? reasonProp.GetString() : "unknown";
            _logger.LogError("PayTR get-token error: {Reason}", reason);
            throw new InvalidOperationException($"PayTR error: {reason}");
        }

        var token = root.GetProperty("token").GetString()
            ?? throw new InvalidOperationException("Missing token in PayTR response");

        _logger.LogInformation("PayTR token created for user {UserId}, plan {Plan}, oid {Oid}",
            userId, planCode, merchantOid);

        return $"https://www.paytr.com/odeme/guvenli/{token}";
    }

    /// <summary>
    /// Validates the PayTR callback hash.
    /// Hash = Base64(HMAC-SHA256(merchant_oid + merchant_salt + status + total_amount, merchant_key))
    /// </summary>
    public bool ValidateCallback(string merchantOid, string status, string totalAmount, string hash)
    {
        var hashStr = string.Concat(merchantOid, _opts.MerchantSalt, status, totalAmount);
        var expected = ComputeHmacSha256Base64(hashStr, _opts.MerchantKey);
        return string.Equals(expected, hash, StringComparison.Ordinal);
    }

    /// <summary>
    /// Handles a successful PayTR payment — activates the user's subscription.
    /// </summary>
    public async Task HandlePaymentSuccessAsync(string merchantOid, CancellationToken ct)
    {
        // merchantOid format: "userId|planCode|timestamp"
        var parts = merchantOid.Split('|');
        if (parts.Length < 2 || !Guid.TryParse(parts[0], out var userId))
        {
            _logger.LogWarning("Invalid merchant_oid format in PayTR callback: {Oid}", merchantOid);
            return;
        }

        var planCode = parts[1];

        await _repo.UpsertSubscriptionAsync(
            userId,
            planCode,
            "active",
            provider: "paytr",
            providerCustomerId: null,
            providerSubscriptionId: merchantOid,
            ct,
            periodStart: DateTime.UtcNow,
            periodEnd: DateTime.UtcNow.AddDays(30));

        // Record payment transaction with first-purchase discount
        var (finalPrice, discountAmount, isFirstPurchase) = await _discount.CalculatePriceAsync(userId, planCode, ct);
        var basePrice = FirstPurchaseDiscountService.GetBasePrice(planCode);
        await _discount.RecordPaymentTransactionAsync(
            userId, null, finalPrice, "usd", "paytr",
            merchantOid, isFirstPurchase, discountAmount,
            isFirstPurchase ? basePrice : null, ct);

        _logger.LogInformation("PayTR subscription activated: user {UserId}, plan {Plan}, oid {Oid}",
            userId, planCode, merchantOid);
    }

    private static string ComputeHmacSha256Base64(string data, string key)
    {
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(key));
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
        return Convert.ToBase64String(hash);
    }
}
