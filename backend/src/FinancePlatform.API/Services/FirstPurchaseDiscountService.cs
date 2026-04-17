using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace FinancePlatform.API.Services;

/// <summary>
/// Handles first-purchase discount logic.
/// If a user has never completed a successful payment, they qualify for a one-time discount
/// on their first Pro or Premium subscription purchase.
/// </summary>
public sealed class FirstPurchaseDiscountService
{
    private readonly NpgsqlDataSource _db;
    private readonly ILogger<FirstPurchaseDiscountService> _logger;

    /// <summary>First-purchase discount percentage (e.g. 20 = 20% off).</summary>
    public const decimal DiscountPct = 20m;

    public FirstPurchaseDiscountService(NpgsqlDataSource db, ILogger<FirstPurchaseDiscountService> logger)
    {
        _db = db;
        _logger = logger;
    }

    /// <summary>
    /// Checks whether the user qualifies for a first-purchase discount
    /// (no prior succeeded payment_transaction exists).
    /// </summary>
    public async Task<bool> IsFirstPurchaseAsync(Guid userId, CancellationToken ct)
    {
        const string sql = """
            SELECT NOT EXISTS (
                SELECT 1 FROM payment_transaction
                WHERE user_id = @userId AND status = 'succeeded'
            )
            """;

        await using var conn = await _db.OpenConnectionAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        var result = await cmd.ExecuteScalarAsync(ct);
        return result is true;
    }

    /// <summary>
    /// Returns the standard monthly price for a plan in USD.
    /// Pro = $100, Premium = $200.
    /// </summary>
    public static decimal GetBasePrice(string planCode) => planCode switch
    {
        "pro" => 100.00m,
        "premium" => 200.00m,
        _ => throw new ArgumentException($"Unknown plan: {planCode}")
    };

    /// <summary>
    /// Returns base price in cents (Stripe, PayTR format).
    /// Pro = 10000 cents, Premium = 20000 cents.
    /// </summary>
    public static long GetBasePriceCents(string planCode) => planCode switch
    {
        "pro" => 10000L,
        "premium" => 20000L,
        _ => throw new ArgumentException($"Unknown plan: {planCode}")
    };

    /// <summary>
    /// Calculates the final price after applying first-purchase discount if eligible.
    /// Returns (finalPrice, discountAmount, isFirstPurchase).
    /// </summary>
    public async Task<(decimal finalPrice, decimal discountAmount, bool isFirstPurchase)> CalculatePriceAsync(
        Guid userId,
        string planCode,
        CancellationToken ct)
    {
        var basePrice = GetBasePrice(planCode);
        var isFirst = await IsFirstPurchaseAsync(userId, ct);

        if (!isFirst)
            return (basePrice, 0m, false);

        var discount = Math.Round(basePrice * DiscountPct / 100m, 2);
        var finalPrice = basePrice - discount;

        _logger.LogInformation(
            "First-purchase discount applied for user {UserId}: plan={Plan}, base={Base}, discount={Discount} ({Pct}%), final={Final}",
            userId, planCode, basePrice, discount, DiscountPct, finalPrice);

        return (finalPrice, discount, true);
    }

    /// <summary>
    /// Records a payment transaction with first-purchase discount metadata.
    /// </summary>
    public async Task RecordPaymentTransactionAsync(
        Guid userId,
        Guid? subscriptionId,
        decimal amount,
        string currency,
        string provider,
        string? providerPaymentId,
        bool isFirstPurchase,
        decimal discountApplied,
        decimal? originalAmount,
        CancellationToken ct)
    {
        const string sql = """
            INSERT INTO payment_transaction
              (user_id, subscription_id, status, amount, currency, provider,
               provider_payment_id, is_first_purchase, discount_applied,
               discount_pct, original_amount, paid_at, confirmed_at)
            VALUES
              (@userId, @subId, 'succeeded', @amount, @currency, @provider,
               @providerPaymentId, @isFirst, @discountApplied,
               @discountPct, @originalAmount, now(), now())
            """;

        await using var conn = await _db.OpenConnectionAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        cmd.Parameters.AddWithValue("subId", (object?)subscriptionId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("amount", amount);
        cmd.Parameters.AddWithValue("currency", currency);
        cmd.Parameters.AddWithValue("provider", provider);
        cmd.Parameters.AddWithValue("providerPaymentId", (object?)providerPaymentId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("isFirst", isFirstPurchase);
        cmd.Parameters.AddWithValue("discountApplied", discountApplied);
        cmd.Parameters.AddWithValue("discountPct", (object?)(isFirstPurchase ? DiscountPct : null) ?? DBNull.Value);
        cmd.Parameters.AddWithValue("originalAmount", (object?)originalAmount ?? DBNull.Value);
        await cmd.ExecuteNonQueryAsync(ct);
    }
}
