using System;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Services;
using Npgsql;
using NpgsqlTypes;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/bot-bets")]
[Authorize]
public class BotBetController : ControllerBase
{
    private readonly WalletService _wallet;
    private readonly AiSidecarClient _aiClient;
    private readonly string _connectionString;

    public BotBetController(WalletService wallet, AiSidecarClient aiClient, IConfiguration config)
    {
        _wallet = wallet;
        _aiClient = aiClient;
        _connectionString = config.GetConnectionString("Postgres")
            ?? config["POSTGRES_CONNECTION_STRING"]
            ?? throw new InvalidOperationException("Postgres connection string not configured.");
    }

    /// <summary>Get active bot trades available for betting.</summary>
    [HttpGet("active-trades")]
    public async Task<IActionResult> GetActiveTrades()
    {
        var result = await _aiClient.GetPerformanceAsync(7, "default");
        if (result == null) return StatusCode(503, new { error = "AI Engine unavailable." });
        return Ok(result);
    }

    /// <summary>Place a bet on a bot trade outcome.</summary>
    [HttpPost("place")]
    [ProducesResponseType(200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(409)]
    public async Task<IActionResult> PlaceBet([FromBody] PlaceBotBetRequest request, CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);

        if (string.IsNullOrWhiteSpace(request.TradeId))
            return BadRequest(new { error = "TradeId is required." });

        var prediction = request.Prediction?.ToUpperInvariant() ?? "";
        if (prediction is not "WIN" and not "LOSS")
            return BadRequest(new { error = "Prediction must be WIN or LOSS." });

        if (request.Amount < 100 || request.Amount > 50000)
            return BadRequest(new { error = "Amount must be between 100 and 50,000 u2Coin." });

        // Debit wallet
        var (newBalance, txId) = await _wallet.DebitAsync(userId, request.Amount, "bet_place", null,
            $"Bot bet: {request.TradeId} → {prediction} ({request.Amount} u2Coin)", ct);

        if (newBalance == null)
            return Conflict(new { error = "Insufficient u2Coin balance." });

        // Insert bot bet
        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO u2coin_bot_bet (user_id, trade_id, prediction, amount)
            VALUES (@userId, @tradeId, @prediction, @amount)
            RETURNING id, placed_at
            """;
        cmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);
        cmd.Parameters.AddWithValue("tradeId", NpgsqlDbType.Text, request.TradeId);
        cmd.Parameters.AddWithValue("prediction", NpgsqlDbType.Text, prediction);
        cmd.Parameters.AddWithValue("amount", NpgsqlDbType.Bigint, request.Amount);

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        await reader.ReadAsync(ct);
        var betId = reader.GetInt64(0);
        var placedAt = reader.GetDateTime(1);
        await reader.CloseAsync();

        // Update reference_id using exact transaction ID (no race condition)
        await using var updateTx = conn.CreateCommand();
        updateTx.CommandText = "UPDATE u2coin_transaction SET reference_id = @refId WHERE id = @txId";
        updateTx.Parameters.AddWithValue("refId", NpgsqlDbType.Text, $"bot_{betId}");
        updateTx.Parameters.AddWithValue("txId", NpgsqlDbType.Bigint, txId);
        await updateTx.ExecuteNonQueryAsync(ct);

        return Ok(new
        {
            betId,
            tradeId = request.TradeId,
            prediction,
            amount = request.Amount,
            payoutMultiplier = 2.00m,
            placedAt,
            balance = newBalance.Value
        });
    }

    /// <summary>Get active bot bets for current user.</summary>
    [HttpGet("active")]
    public async Task<IActionResult> GetActive(CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT id, trade_id, prediction, amount, payout_multiplier, placed_at
            FROM u2coin_bot_bet
            WHERE user_id = @userId AND status = 'active'
            ORDER BY placed_at DESC
            """;
        cmd.Parameters.AddWithValue("userId", NpgsqlDbType.Uuid, userId);

        var results = new System.Collections.Generic.List<object>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            results.Add(new
            {
                id = reader.GetInt64(0),
                tradeId = reader.GetString(1),
                prediction = reader.GetString(2),
                amount = reader.GetInt64(3),
                payoutMultiplier = reader.GetDecimal(4),
                placedAt = reader.GetDateTime(5)
            });
        }

        return Ok(new { bets = results });
    }

    /// <summary>Get bot bet history (paginated).</summary>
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
            SELECT id, trade_id, prediction, amount, payout_multiplier, payout_amount, status, placed_at, settled_at
            FROM u2coin_bot_bet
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
                tradeId = reader.GetString(1),
                prediction = reader.GetString(2),
                amount = reader.GetInt64(3),
                payoutMultiplier = reader.GetDecimal(4),
                payoutAmount = reader.GetInt64(5),
                status = reader.GetString(6),
                placedAt = reader.GetDateTime(7),
                settledAt = reader.IsDBNull(8) ? (DateTime?)null : reader.GetDateTime(8)
            });
        }

        return Ok(new { bets = results, page, size, hasMore = results.Count == size });
    }
}

public class PlaceBotBetRequest
{
    public string? TradeId { get; set; }
    public string? Prediction { get; set; }
    public long Amount { get; set; }
}
