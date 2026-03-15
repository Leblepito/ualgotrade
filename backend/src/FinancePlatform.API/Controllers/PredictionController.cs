using System;
using System.Globalization;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Services;
using Npgsql;
using NpgsqlTypes;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/predictions")]
[Authorize]
public class PredictionController : ControllerBase
{
    private readonly WalletService _wallet;
    private readonly string _connectionString;
    private readonly IHttpClientFactory _httpClientFactory;

    private static readonly string[] AllowedSymbols = { "BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT" };
    private static readonly int[] AllowedDurations = { 5, 15, 60, 240 };
    private static readonly string[] PriceMirrors =
    {
        "https://data-api.binance.vision",
        "https://api.binance.com",
        "https://api1.binance.com",
    };

    public PredictionController(WalletService wallet, IConfiguration config, IHttpClientFactory httpClientFactory)
    {
        _wallet = wallet;
        _connectionString = config.GetConnectionString("Postgres")
            ?? config["POSTGRES_CONNECTION_STRING"]
            ?? throw new InvalidOperationException("Postgres connection string not configured.");
        _httpClientFactory = httpClientFactory;
    }

    /// <summary>Place a new price prediction.</summary>
    [HttpPost("place")]
    [ProducesResponseType(200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(409)]
    [ProducesResponseType(503)]
    public async Task<IActionResult> PlacePrediction([FromBody] PlacePredictionRequest request, CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);

        // Validate
        var symbol = request.Symbol?.ToUpperInvariant() ?? "";
        if (!AllowedSymbols.Contains(symbol))
            return BadRequest(new { error = $"Symbol must be one of: {string.Join(", ", AllowedSymbols)}" });

        var direction = request.Direction?.ToUpperInvariant() ?? "";
        if (direction is not "UP" and not "DOWN")
            return BadRequest(new { error = "Direction must be UP or DOWN." });

        if (!AllowedDurations.Contains(request.DurationMinutes))
            return BadRequest(new { error = $"Duration must be one of: {string.Join(", ", AllowedDurations)} minutes." });

        if (request.Amount < 100 || request.Amount > 50000)
            return BadRequest(new { error = "Amount must be between 100 and 50,000 u2Coin." });

        // Fetch current price
        var entryPrice = await FetchPriceAsync(symbol, ct);
        if (!entryPrice.HasValue)
            return StatusCode(503, new { error = "Could not fetch current price. Try again." });

        // Debit wallet
        var (newBalance, txId) = await _wallet.DebitAsync(userId, request.Amount, "bet_place", null,
            $"Prediction: {symbol} {direction} {request.DurationMinutes}min ({request.Amount} u2Coin)", ct);

        if (newBalance == null)
            return Conflict(new { error = "Insufficient u2Coin balance." });

        // Insert prediction
        var expiresAt = DateTimeOffset.UtcNow.AddMinutes(request.DurationMinutes);

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO u2coin_prediction (user_id, symbol, direction, amount, duration_minutes, entry_price, expires_at)
            VALUES (@userId, @symbol, @direction, @amount, @duration, @entryPrice, @expiresAt)
            RETURNING id, placed_at
            """;
        cmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);
        cmd.Parameters.AddWithValue("symbol", NpgsqlDbType.Text, symbol);
        cmd.Parameters.AddWithValue("direction", NpgsqlDbType.Text, direction);
        cmd.Parameters.AddWithValue("amount", NpgsqlDbType.Bigint, request.Amount);
        cmd.Parameters.AddWithValue("duration", NpgsqlDbType.Integer, request.DurationMinutes);
        cmd.Parameters.AddWithValue("entryPrice", NpgsqlDbType.Numeric, entryPrice.Value);
        cmd.Parameters.AddWithValue("expiresAt", NpgsqlDbType.TimestampTz, expiresAt);

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        await reader.ReadAsync(ct);
        var predictionId = reader.GetInt64(0);
        var placedAt = reader.GetDateTime(1);

        // Update reference_id using exact transaction ID (no race condition)
        await reader.CloseAsync();
        await using var updateTxCmd = conn.CreateCommand();
        updateTxCmd.CommandText = "UPDATE u2coin_transaction SET reference_id = @refId WHERE id = @txId";
        updateTxCmd.Parameters.AddWithValue("refId", NpgsqlDbType.Text, predictionId.ToString());
        updateTxCmd.Parameters.AddWithValue("txId", NpgsqlDbType.Bigint, txId);
        await updateTxCmd.ExecuteNonQueryAsync(ct);

        return Ok(new
        {
            predictionId,
            symbol,
            direction,
            amount = request.Amount,
            entryPrice = entryPrice.Value,
            durationMinutes = request.DurationMinutes,
            payoutMultiplier = 1.85m,
            expiresAt,
            placedAt,
            balance = newBalance.Value
        });
    }

    /// <summary>Get active predictions for current user.</summary>
    [HttpGet("active")]
    public async Task<IActionResult> GetActive(CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT id, symbol, direction, amount, duration_minutes, entry_price,
                   payout_multiplier, placed_at, expires_at
            FROM u2coin_prediction
            WHERE user_id = @userId AND status = 'active'
            ORDER BY expires_at ASC
            """;
        cmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);

        var results = new System.Collections.Generic.List<object>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            results.Add(new
            {
                id = reader.GetInt64(0),
                symbol = reader.GetString(1),
                direction = reader.GetString(2),
                amount = reader.GetInt64(3),
                durationMinutes = reader.GetInt32(4),
                entryPrice = reader.GetDecimal(5),
                payoutMultiplier = reader.GetDecimal(6),
                placedAt = reader.GetDateTime(7),
                expiresAt = reader.GetDateTime(8)
            });
        }

        return Ok(new { predictions = results });
    }

    /// <summary>Get prediction history (paginated).</summary>
    [HttpGet("history")]
    public async Task<IActionResult> GetHistory(
        [FromQuery] int page = 1,
        [FromQuery] int size = 20,
        CancellationToken ct = default)
    {
        var userId = AuthService.GetUserId(User);

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT id, symbol, direction, amount, duration_minutes, entry_price, exit_price,
                   status, payout_multiplier, payout_amount, placed_at, settled_at
            FROM u2coin_prediction
            WHERE user_id = @userId AND status != 'active'
            ORDER BY settled_at DESC
            LIMIT @limit OFFSET @offset
            """;
        cmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);
        cmd.Parameters.AddWithValue("limit", NpgsqlDbType.Integer, Math.Clamp(size, 1, 100));
        cmd.Parameters.AddWithValue("offset", NpgsqlDbType.Integer, (Math.Max(1, page) - 1) * Math.Clamp(size, 1, 100));

        var results = new System.Collections.Generic.List<object>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            results.Add(new
            {
                id = reader.GetInt64(0),
                symbol = reader.GetString(1),
                direction = reader.GetString(2),
                amount = reader.GetInt64(3),
                durationMinutes = reader.GetInt32(4),
                entryPrice = reader.GetDecimal(5),
                exitPrice = reader.IsDBNull(6) ? (decimal?)null : reader.GetDecimal(6),
                status = reader.GetString(7),
                payoutMultiplier = reader.GetDecimal(8),
                payoutAmount = reader.GetInt64(9),
                placedAt = reader.GetDateTime(10),
                settledAt = reader.IsDBNull(11) ? (DateTime?)null : reader.GetDateTime(11)
            });
        }

        return Ok(new { predictions = results, page, size, hasMore = results.Count == size });
    }

    private async Task<decimal?> FetchPriceAsync(string symbol, CancellationToken ct)
    {
        var httpClient = _httpClientFactory.CreateClient();
        foreach (var mirror in PriceMirrors)
        {
            try
            {
                var url = $"{mirror}/api/v3/ticker/price?symbol={symbol}";
                var response = await httpClient.GetAsync(url, ct);
                if (!response.IsSuccessStatusCode) continue;

                var json = await response.Content.ReadAsStringAsync(ct);
                using var doc = JsonDocument.Parse(json);
                var priceString = doc.RootElement.GetProperty("price").GetString();
                if (priceString != null)
                    return decimal.Parse(priceString, CultureInfo.InvariantCulture);
            }
            catch { }
        }
        return null;
    }
}

public class PlacePredictionRequest
{
    public string? Symbol { get; set; }
    public string? Direction { get; set; }
    public long Amount { get; set; }
    public int DurationMinutes { get; set; }
}
