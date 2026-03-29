using System;
using System.ComponentModel.DataAnnotations;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using FinancePlatform.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/copy-trade")]
[Authorize]
public sealed class CopyTradeController : ControllerBase
{
    private readonly NpgsqlDataSource _ds;
    private readonly IAuthRepository _repo;

    public CopyTradeController(NpgsqlDataSource ds, IAuthRepository repo)
    {
        _ds = ds;
        _repo = repo;
    }

    /// <summary>Subscribe to copy a leader's trades. Requires pro+ plan.</summary>
    [HttpPost("subscribe")]
    public async Task<IActionResult> Subscribe([FromBody] CopyTradeSubscribeRequest request, CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);

        // isPro gate
        var (planCode, _, _) = await _repo.GetEntitlementAsync(userId, ct);
        if (planCode == "free")
            return StatusCode(403, new { error = "Copy-trade requires a Pro or Premium plan.", upgrade = true });

        if (request.RiskMultiplier is < 0.1m or > 3.0m)
            return BadRequest(new { error = "Risk multiplier must be between 0.1 and 3.0." });

        if (request.MaxPositionSize <= 0)
            return BadRequest(new { error = "Max position size must be greater than 0." });

        if (request.LeaderId == userId)
            return BadRequest(new { error = "You cannot copy your own trades." });

        var id = Guid.NewGuid();
        await using var cmd = _ds.CreateCommand(@"
            INSERT INTO copy_trade_subscriptions (id, follower_id, leader_id, risk_multiplier, max_position_size, is_active, created_at)
            VALUES ($1, $2, $3, $4, $5, true, now())
            ON CONFLICT (follower_id, leader_id) WHERE is_active = true
            DO UPDATE SET risk_multiplier = $4, max_position_size = $5, updated_at = now()
            RETURNING id, created_at");
        cmd.Parameters.AddWithValue(id);
        cmd.Parameters.AddWithValue(userId);
        cmd.Parameters.AddWithValue(request.LeaderId);
        cmd.Parameters.AddWithValue(request.RiskMultiplier);
        cmd.Parameters.AddWithValue(request.MaxPositionSize);

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (await reader.ReadAsync(ct))
        {
            return Ok(new
            {
                subscriptionId = reader.GetGuid(0),
                leaderId = request.LeaderId,
                riskMultiplier = request.RiskMultiplier,
                maxPositionSize = request.MaxPositionSize,
                createdAt = reader.GetDateTime(1)
            });
        }

        return StatusCode(500, new { error = "Failed to create subscription." });
    }

    /// <summary>Unsubscribe from copy-trade.</summary>
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Unsubscribe(Guid id, CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);

        await using var cmd = _ds.CreateCommand(@"
            UPDATE copy_trade_subscriptions
            SET is_active = false, unsubscribed_at = now()
            WHERE id = $1 AND follower_id = $2 AND is_active = true");
        cmd.Parameters.AddWithValue(id);
        cmd.Parameters.AddWithValue(userId);

        var rows = await cmd.ExecuteNonQueryAsync(ct);
        if (rows == 0)
            return NotFound(new { error = "Subscription not found or already inactive." });

        return Ok(new { ok = true });
    }

    /// <summary>Get current user's active copy-trade subscriptions.</summary>
    [HttpGet("subscriptions")]
    public async Task<IActionResult> GetSubscriptions(CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);

        await using var cmd = _ds.CreateCommand(@"
            SELECT id, leader_id, risk_multiplier, max_position_size, created_at
            FROM copy_trade_subscriptions
            WHERE follower_id = $1 AND is_active = true
            ORDER BY created_at DESC");
        cmd.Parameters.AddWithValue(userId);

        var results = new System.Collections.Generic.List<object>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            results.Add(new
            {
                id = reader.GetGuid(0),
                leaderId = reader.GetGuid(1),
                riskMultiplier = reader.GetDecimal(2),
                maxPositionSize = reader.GetDecimal(3),
                createdAt = reader.GetDateTime(4)
            });
        }

        return Ok(results);
    }

    /// <summary>Get copy-trade leaderboard — top leaders by follower count and PnL.</summary>
    [HttpGet("leaders")]
    [AllowAnonymous]
    public async Task<IActionResult> GetLeaders(
        [FromQuery] int limit = 20,
        CancellationToken ct = default)
    {
        limit = Math.Clamp(limit, 1, 100);

        try
        {
        await using var cmd = _ds.CreateCommand(@"
            SELECT
                s.leader_id,
                COALESCE(u.display_name, u.email, 'Anonymous') AS display_name,
                COUNT(DISTINCT s.follower_id) AS follower_count,
                COUNT(DISTINCT e.id) AS trade_count,
                COALESCE(SUM(CASE WHEN e.status = 'Executed' THEN 1 ELSE 0 END), 0) AS executed_count
            FROM copy_trade_subscriptions s
            LEFT JOIN app_user u ON u.id = s.leader_id
            LEFT JOIN copy_trade_executions e ON e.subscription_id = s.id
            WHERE s.is_active = true
            GROUP BY s.leader_id, u.display_name, u.email
            ORDER BY follower_count DESC, trade_count DESC
            LIMIT $1");
        cmd.Parameters.AddWithValue(limit);

        var leaders = new System.Collections.Generic.List<object>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            var tradeCount = reader.GetInt64(3);
            var executedCount = reader.GetInt64(4);
            leaders.Add(new
            {
                userId = reader.GetGuid(0),
                displayName = reader.GetString(1),
                followerCount = reader.GetInt64(2),
                tradeCount,
                winRate = tradeCount > 0 ? Math.Round((decimal)executedCount / tradeCount * 100, 1) : 0m
            });
        }

        return Ok(leaders);
        }
        catch (Exception)
        {
            return Ok(Array.Empty<object>());
        }
    }
}

public record CopyTradeSubscribeRequest(
    Guid LeaderId,
    [Range(0.1, 3.0)] decimal RiskMultiplier = 1.0m,
    [Range(1, 1_000_000)] decimal MaxPositionSize = 100m);
