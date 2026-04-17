using System;
using System.Net.Http;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using FinancePlatform.API.Auth;

namespace FinancePlatform.API.Services;

public sealed class NowPaymentsService
{
    private readonly NowPaymentsOptions _opts;
    private readonly PostgresAuthRepository _repo;
    private readonly HttpClient _http;
    private readonly ILogger<NowPaymentsService> _logger;

    private readonly FirstPurchaseDiscountService _discount;

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public NowPaymentsService(
        IOptions<NowPaymentsOptions> opts,
        PostgresAuthRepository repo,
        HttpClient http,
        ILogger<NowPaymentsService> logger,
        FirstPurchaseDiscountService discount)
    {
        _opts = opts.Value;
        _repo = repo;
        _http = http;
        _logger = logger;
        _discount = discount;
        _http.BaseAddress = new Uri("https://api.nowpayments.io/v1/");
        _http.DefaultRequestHeaders.Add("x-api-key", _opts.ApiKey);
    }

    /// <summary>
    /// Creates a NOWPayments invoice for USDT payment. Returns the invoice URL.
    /// </summary>
    public async Task<(string invoiceUrl, string invoiceId)> CreateInvoiceAsync(
        Guid userId,
        string planCode,
        CancellationToken ct)
    {
        // Calculate price with first-purchase discount
        var (finalPrice, discountAmount, isFirstPurchase) = await _discount.CalculatePriceAsync(userId, planCode, ct);
        var price = finalPrice;
        var orderId = $"{userId}|{planCode}|{(isFirstPurchase ? "1" : "0")}|{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}";

        var payload = new
        {
            price_amount = price,
            price_currency = "usd",
            pay_currency = "usdttrc20",
            order_id = orderId,
            order_description = isFirstPurchase
                ? $"uAlgoTrade {planCode.ToUpperInvariant()} Plan - 30 day access ({FirstPurchaseDiscountService.DiscountPct}% off!)"
                : $"uAlgoTrade {planCode.ToUpperInvariant()} Plan - 30 day access",
            ipn_callback_url = _opts.CallbackUrl,
            success_url = _opts.SuccessUrl,
            cancel_url = _opts.CancelUrl,
            is_fixed_rate = true,
        };

        var response = await _http.PostAsJsonAsync("invoice", payload, JsonOpts, ct);
        var content = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError("NOWPayments invoice creation failed: {Status} {Body}", response.StatusCode, content);
            throw new InvalidOperationException($"NOWPayments API error: {response.StatusCode}");
        }

        using var doc = JsonDocument.Parse(content);
        var root = doc.RootElement;

        var invoiceUrl = root.GetProperty("invoice_url").GetString()
            ?? throw new InvalidOperationException("Missing invoice_url in response");
        var invoiceId = root.GetProperty("id").GetRawText().Trim('"');

        _logger.LogInformation("NOWPayments invoice created: {InvoiceId} for user {UserId}, plan {Plan}",
            invoiceId, userId, planCode);

        return (invoiceUrl, invoiceId);
    }

    /// <summary>
    /// Creates a NOWPayments invoice for u2Coin token purchase.
    /// </summary>
    public async Task<(string invoiceUrl, string invoiceId)> CreateCoinInvoiceAsync(
        Guid userId,
        long coinAmount,
        decimal fiatAmountUsd,
        Guid purchaseId,
        CancellationToken ct)
    {
        var orderId = $"coin|{purchaseId}|{userId}|{coinAmount}";

        var payload = new
        {
            price_amount = fiatAmountUsd,
            price_currency = "usd",
            pay_currency = "usdttrc20",
            order_id = orderId,
            order_description = $"u2Coin Purchase: {coinAmount:N0} coins",
            ipn_callback_url = _opts.CallbackUrl,
            success_url = _opts.SuccessUrl,
            cancel_url = _opts.CancelUrl,
            is_fixed_rate = true,
        };

        var response = await _http.PostAsJsonAsync("invoice", payload, JsonOpts, ct);
        var content = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError("NOWPayments coin invoice creation failed: {Status} {Body}", response.StatusCode, content);
            throw new InvalidOperationException($"NOWPayments API error: {response.StatusCode}");
        }

        using var doc = JsonDocument.Parse(content);
        var root = doc.RootElement;

        var invoiceUrl = root.GetProperty("invoice_url").GetString()
            ?? throw new InvalidOperationException("Missing invoice_url in response");
        var invoiceId = root.GetProperty("id").GetRawText().Trim('"');

        _logger.LogInformation("NOWPayments coin invoice created: {InvoiceId} for user {UserId}, {CoinAmount} coins",
            invoiceId, userId, coinAmount);

        return (invoiceUrl, invoiceId);
    }

    /// <summary>
    /// Validates the IPN webhook signature using HMAC-SHA512.
    /// </summary>
    public bool ValidateIpnSignature(string requestBody, string? signatureHeader)
    {
        if (string.IsNullOrEmpty(_opts.IpnSecret) || string.IsNullOrEmpty(signatureHeader))
            return false;

        // NOWPayments IPN: sort JSON keys, then HMAC-SHA512
        using var sorted = JsonDocument.Parse(requestBody);
        var sortedJson = SortJsonKeys(sorted.RootElement);

        using var hmac = new HMACSHA512(Encoding.UTF8.GetBytes(_opts.IpnSecret));
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(sortedJson));
        var computed = Convert.ToHexString(hash).ToLowerInvariant();

        return string.Equals(computed, signatureHeader, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Handles a successful IPN callback — activates the user's subscription.
    /// </summary>
    public async Task HandlePaymentFinishedAsync(string orderId, string paymentId, CancellationToken ct)
    {
        // orderId format: "userId|planCode|isFirstPurchase|timestamp"
        var parts = orderId.Split('|');
        if (parts.Length < 2 || !Guid.TryParse(parts[0], out var userId))
        {
            _logger.LogWarning("Invalid order_id format in NOWPayments IPN: {OrderId}", orderId);
            return;
        }

        var planCode = parts[1];
        var wasFirstPurchase = parts.Length >= 3 && parts[2] == "1";

        await _repo.UpsertSubscriptionAsync(
            userId,
            planCode,
            "active",
            provider: "nowpayments",
            providerCustomerId: null,
            providerSubscriptionId: paymentId,
            ct,
            periodStart: DateTime.UtcNow,
            periodEnd: DateTime.UtcNow.AddDays(30));

        // Record payment transaction with discount metadata
        var basePrice = FirstPurchaseDiscountService.GetBasePrice(planCode);
        var discountAmount = wasFirstPurchase ? Math.Round(basePrice * FirstPurchaseDiscountService.DiscountPct / 100m, 2) : 0m;
        var finalPrice = basePrice - discountAmount;
        await _discount.RecordPaymentTransactionAsync(
            userId, null, finalPrice, "usd", "nowpayments",
            paymentId, wasFirstPurchase, discountAmount,
            wasFirstPurchase ? basePrice : null, ct);

        _logger.LogInformation("NOWPayments subscription activated: user {UserId}, plan {Plan}, payment {PaymentId}",
            userId, planCode, paymentId);
    }

    private static string SortJsonKeys(JsonElement element)
    {
        if (element.ValueKind != JsonValueKind.Object)
            return element.GetRawText();

        var sorted = new SortedDictionary<string, JsonElement>();
        foreach (var prop in element.EnumerateObject())
        {
            sorted[prop.Name] = prop.Value;
        }

        var sb = new StringBuilder("{");
        var first = true;
        foreach (var kvp in sorted)
        {
            if (!first) sb.Append(',');
            first = false;
            sb.Append('"').Append(kvp.Key).Append("\":");
            sb.Append(kvp.Value.GetRawText());
        }
        sb.Append('}');
        return sb.ToString();
    }
}
