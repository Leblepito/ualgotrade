using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Npgsql;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "admin")]
public sealed class AdminAnalyticsController : ControllerBase
{
    private readonly NpgsqlDataSource _ds;
    private readonly IMemoryCache _cache;
    private static readonly TimeSpan CacheTtl = TimeSpan.FromMinutes(5);

    public AdminAnalyticsController(NpgsqlDataSource ds, IMemoryCache cache)
    {
        _ds = ds;
        _cache = cache;
    }

    /// <summary>Platform-wide KPIs: DAU, trades, revenue, active subscriptions.</summary>
    [HttpGet("analytics")]
    public async Task<IActionResult> GetAnalytics(CancellationToken ct)
    {
        const string cacheKey = "admin:analytics";
        if (_cache.TryGetValue(cacheKey, out object? cached))
            return Ok(cached!);

        try
        {
            await using var cmd = _ds.CreateCommand(@"
                SELECT
                    (SELECT COUNT(*) FROM app_user WHERE last_login_at >= now() - INTERVAL '24 hours' AND status != 'deleted') AS dau,
                    (SELECT COUNT(*) FROM app_user WHERE status != 'deleted') AS total_users,
                    (SELECT COUNT(*) FROM user_subscription WHERE status = 'active') AS active_subs,
                    (SELECT COUNT(*) FROM user_subscription WHERE status = 'active' AND plan_code = 'pro' AND provider != 'admin_grant') AS pro_paid,
                    (SELECT COUNT(*) FROM user_subscription WHERE status = 'active' AND plan_code = 'premium' AND provider != 'admin_grant') AS premium_paid");

            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct))
                return Ok(new { });

            var proPaid = reader.GetInt64(3);
            var premiumPaid = reader.GetInt64(4);

            var result = new
            {
                dailyActiveUsers = reader.GetInt64(0),
                totalUsers = reader.GetInt64(1),
                activeSubscriptions = reader.GetInt64(2),
                monthlyRevenue = (proPaid * 39.99m) + (premiumPaid * 59.99m),
                proPaid,
                premiumPaid,
                generatedAt = DateTime.UtcNow
            };

            _cache.Set(cacheKey, result, CacheTtl);
            return Ok(result);
        }
        catch (Exception)
        {
            return Ok(new { dailyActiveUsers = 0, totalUsers = 0, error = "DB unavailable" });
        }
    }

    /// <summary>Copy-trade system statistics.</summary>
    [HttpGet("copy-trade/stats")]
    public async Task<IActionResult> GetCopyTradeStats(CancellationToken ct)
    {
        const string cacheKey = "admin:copytrade-stats";
        if (_cache.TryGetValue(cacheKey, out object? cached))
            return Ok(cached!);

        try
        {
            await using var cmd = _ds.CreateCommand(@"
                SELECT
                    (SELECT COUNT(*) FROM copy_trade_subscriptions WHERE is_active = true) AS active_subs,
                    (SELECT COUNT(DISTINCT leader_id) FROM copy_trade_subscriptions WHERE is_active = true) AS active_leaders,
                    (SELECT COUNT(DISTINCT follower_id) FROM copy_trade_subscriptions WHERE is_active = true) AS active_followers,
                    (SELECT COUNT(*) FROM copy_trade_executions) AS total_executions,
                    (SELECT COUNT(*) FROM copy_trade_executions WHERE status = 'Executed') AS successful,
                    (SELECT COUNT(*) FROM copy_trade_executions WHERE status = 'Failed') AS failed,
                    (SELECT COUNT(*) FROM copy_trade_executions WHERE status = 'RiskRejected') AS risk_rejected");

            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct))
                return Ok(new { });

            var result = new
            {
                activeSubscriptions = reader.GetInt64(0),
                activeLeaders = reader.GetInt64(1),
                activeFollowers = reader.GetInt64(2),
                totalExecutions = reader.GetInt64(3),
                successfulExecutions = reader.GetInt64(4),
                failedExecutions = reader.GetInt64(5),
                riskRejected = reader.GetInt64(6),
                generatedAt = DateTime.UtcNow
            };

            _cache.Set(cacheKey, result, CacheTtl);
            return Ok(result);
        }
        catch (Exception)
        {
            return Ok(new { activeSubscriptions = 0, error = "DB unavailable" });
        }
    }

    /// <summary>Games engagement metrics.</summary>
    [HttpGet("games/stats")]
    public async Task<IActionResult> GetGamesStats(CancellationToken ct)
    {
        const string cacheKey = "admin:games-stats";
        if (_cache.TryGetValue(cacheKey, out object? cached))
            return Ok(cached!);

        try
        {
            await using var cmd = _ds.CreateCommand(@"
                SELECT
                    (SELECT COUNT(*) FROM game_scores) AS total_plays,
                    (SELECT COUNT(DISTINCT user_id) FROM game_scores) AS unique_players,
                    (SELECT COUNT(*) FROM game_scores WHERE created_at >= now() - INTERVAL '24 hours') AS plays_today,
                    (SELECT COALESCE(SUM(xp_earned), 0) FROM game_scores) AS total_xp_earned");

            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct))
                return Ok(new { });

            var result = new
            {
                totalPlays = reader.GetInt64(0),
                uniquePlayers = reader.GetInt64(1),
                playsToday = reader.GetInt64(2),
                totalXpEarned = reader.GetInt64(3),
                generatedAt = DateTime.UtcNow
            };

            _cache.Set(cacheKey, result, CacheTtl);
            return Ok(result);
        }
        catch (Exception)
        {
            return Ok(new { totalPlays = 0, error = "DB unavailable" });
        }
    }

    /// <summary>Education completion rates and engagement.</summary>
    [HttpGet("education/stats")]
    public async Task<IActionResult> GetEducationStats(CancellationToken ct)
    {
        const string cacheKey = "admin:education-stats";
        if (_cache.TryGetValue(cacheKey, out object? cached))
            return Ok(cached!);

        try
        {
            await using var cmd = _ds.CreateCommand(@"
                SELECT
                    (SELECT COUNT(DISTINCT user_id) FROM education_progress) AS enrolled_users,
                    (SELECT COUNT(*) FROM education_progress WHERE completed = true) AS completions,
                    (SELECT COUNT(*) FROM education_progress) AS total_enrollments,
                    (SELECT COALESCE(AVG(CASE WHEN completed THEN 100.0 ELSE progress_pct END), 0) FROM education_progress) AS avg_progress");

            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct))
                return Ok(new { });

            var totalEnrollments = reader.GetInt64(2);
            var completions = reader.GetInt64(1);

            var result = new
            {
                enrolledUsers = reader.GetInt64(0),
                completions,
                totalEnrollments,
                completionRate = totalEnrollments > 0 ? Math.Round((decimal)completions / totalEnrollments * 100, 1) : 0m,
                avgProgress = Math.Round(reader.GetDouble(3), 1),
                generatedAt = DateTime.UtcNow
            };

            _cache.Set(cacheKey, result, CacheTtl);
            return Ok(result);
        }
        catch (Exception)
        {
            return Ok(new { enrolledUsers = 0, error = "DB unavailable" });
        }
    }
}
