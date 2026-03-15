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

    public PayTrService(
        IOptions<PayTrOptions> opts,
        PostgresAuthRepository repo,
        HttpClient http,
        ILogger<PayTrService> logger)
    {
        _opts = opts.Value;
        _repo = repo;
        _http = http;
        _logger = logger;
    }

    public int GetPlanAmountCents(string planCode) => planCode switch
    {
        "pro" => 3999,      // $39.99 in cents
        "premium" => 5999,  // $59.99 in cents
        _ => throw new ArgumentException($"Unknown plan: {planCode}")
    };

    public string GetPlanPriceStr(string planCode) => planCode switch
    {
        "pro" => "39.99",
        "premium" => "59.99",
        _ => throw new ArgumentException($"Unknown plan: {planCode}")
    };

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
        var paymentAmount = GetPlanAmountCents(planCode).ToString();
        var priceStr = GetPlanPriceStr(planCode);

        // user_basket: Base64 encoded JSON array [[name, price, quantity]]
        var basketJson = JsonSerializer.Serialize(new object[]
        {
            new object[] { $"uAlgoTrade {planCode.ToUpperInvariant()} Plan - 30 day access", priceStr, 1 }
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
