using System;
using System.Globalization;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Npgsql;
using NpgsqlTypes;

namespace FinancePlatform.API.Services;

/// <summary>Background service that settles expired price predictions every 30 seconds.</summary>
public sealed class PredictionSettlementService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<PredictionSettlementService> _logger;
    private readonly NpgsqlDataSource _db;

    private static readonly string[] PriceMirrors =
    {
        "https://data-api.binance.vision",
        "https://api.binance.com",
        "https://api1.binance.com",
    };

    public PredictionSettlementService(
        IServiceScopeFactory scopeFactory,
        IHttpClientFactory httpClientFactory,
        ILogger<PredictionSettlementService> logger,
        NpgsqlDataSource db)
    {
        _scopeFactory = scopeFactory;
        _httpClientFactory = httpClientFactory;
        _logger = logger;
        _db = db;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("PredictionSettlementService started.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await SettleExpiredPredictionsAsync(stoppingToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error during prediction settlement cycle.");
            }

            await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);
        }
    }

    private async Task SettleExpiredPredictionsAsync(CancellationToken ct)
    {
        using var scope = _scopeFactory.CreateScope();
        var walletService = scope.ServiceProvider.GetRequiredService<WalletService>();

        await using var conn = await _db.OpenConnectionAsync(ct);

        // Fetch expired active predictions
        await using var selectCmd = conn.CreateCommand();
        selectCmd.CommandText = """
            SELECT id, user_id, symbol, direction, amount, entry_price, payout_multiplier
            FROM u2coin_prediction
            WHERE status = 'active' AND expires_at <= NOW()
            LIMIT 50
            """;

        var predictions = new System.Collections.Generic.List<(long Id, Guid UserId, string Symbol, string Direction, long Amount, decimal EntryPrice, decimal PayoutMultiplier)>();

        await using var reader = await selectCmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            predictions.Add((
                reader.GetInt64(0),
                reader.GetGuid(1),
                reader.GetString(2),
                reader.GetString(3),
                reader.GetInt64(4),
                reader.GetDecimal(5),
                reader.GetDecimal(6)));
        }
        await reader.CloseAsync();

        if (predictions.Count == 0) return;

        _logger.LogInformation("Settling {Count} expired predictions.", predictions.Count);

        // Group by symbol to minimize API calls
        var symbolGroups = predictions.GroupBy(p => p.Symbol);
        var prices = new System.Collections.Generic.Dictionary<string, decimal>();

        foreach (var group in symbolGroups)
        {
            var price = await FetchPriceAsync(group.Key, ct);
            if (price.HasValue)
                prices[group.Key] = price.Value;
        }

        foreach (var pred in predictions)
        {
            try
            {
                if (!prices.TryGetValue(pred.Symbol, out var exitPrice))
                {
                    _logger.LogWarning("Could not fetch price for {Symbol}, skipping prediction {Id}.", pred.Symbol, pred.Id);
                    continue;
                }

                var won = pred.Direction == "UP"
                    ? exitPrice > pred.EntryPrice
                    : exitPrice < pred.EntryPrice;

                var payoutAmount = won ? (long)(pred.Amount * pred.PayoutMultiplier) : 0;
                var status = won ? "won" : "lost";

                if (won)
                {
                    // Credit wallet BEFORE updating prediction status to avoid
                    // marking as settled when the payout fails.
                    try
                    {
                        await walletService.CreditAsync(
                            pred.UserId, payoutAmount, "bet_win",
                            pred.Id.ToString(), $"Won {pred.Symbol} {pred.Direction} prediction (+{payoutAmount} u2Coin)", ct);
                    }
                    catch (Exception creditEx)
                    {
                        _logger.LogError(creditEx, "Failed to credit wallet for prediction {Id}, skipping settlement.", pred.Id);
                        continue;
                    }
                }

                // Update prediction status only after wallet credit succeeds (or for losses)
                await using var updateCmd = conn.CreateCommand();
                updateCmd.CommandText = """
                    UPDATE u2coin_prediction
                    SET status = @status, exit_price = @exitPrice, payout_amount = @payout, settled_at = NOW()
                    WHERE id = @id AND status = 'active'
                    """;
                updateCmd.Parameters.AddWithValue("status", NpgsqlDbType.Text, status);
                updateCmd.Parameters.AddWithValue("exitPrice", NpgsqlDbType.Numeric, exitPrice);
                updateCmd.Parameters.AddWithValue("payout", NpgsqlDbType.Bigint, payoutAmount);
                updateCmd.Parameters.AddWithValue("id", NpgsqlDbType.Bigint, pred.Id);
                await updateCmd.ExecuteNonQueryAsync(ct);

                _logger.LogInformation("Prediction {Id} settled: {Status} (entry={Entry}, exit={Exit}).",
                    pred.Id, status, pred.EntryPrice, exitPrice);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to settle prediction {Id}.", pred.Id);
            }
        }
    }

    private async Task<decimal?> FetchPriceAsync(string symbol, CancellationToken ct)
    {
        var httpClient = _httpClientFactory.CreateClient();
        foreach (var mirror in PriceMirrors)
        {
            try
            {
                var url = $"{mirror}/api/v3/ticker/price?symbol={symbol.ToUpperInvariant()}";
                var response = await httpClient.GetAsync(url, ct);
                if (!response.IsSuccessStatusCode) continue;

                var json = await response.Content.ReadAsStringAsync(ct);
                using var doc = JsonDocument.Parse(json);
                var priceString = doc.RootElement.GetProperty("price").GetString();
                if (priceString != null)
                    return decimal.Parse(priceString, CultureInfo.InvariantCulture);
            }
            catch
            {
                // Try next mirror
            }
        }
        return null;
    }
}
