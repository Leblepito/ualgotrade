using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "admin")]
public sealed class AdminController : ControllerBase
{
    private readonly PostgresAuthRepository _repo;
    private readonly NpgsqlDataSource _ds;

    public AdminController(PostgresAuthRepository repo, NpgsqlDataSource ds)
    {
        _repo = repo;
        _ds = ds;
    }

    /// <summary>Grant premium subscription to a user by email.</summary>
    [HttpPost("grant-premium")]
    public async Task<IActionResult> GrantPremium([FromBody] GrantPremiumRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Email))
            return BadRequest(new { error = "Email is required." });

        var user = await _repo.FindUserByEmailAsync(request.Email.Trim().ToLowerInvariant(), ct);
        if (user is null)
            return NotFound(new { error = $"User with email '{request.Email}' not found." });

        await _repo.UpsertSubscriptionAsync(
            user.Id,
            planCode: "premium",
            status: "active",
            provider: "admin_grant",
            providerCustomerId: "admin",
            providerSubscriptionId: $"admin_grant_{user.Id}",
            ct,
            periodStart: DateTime.UtcNow,
            periodEnd: DateTime.UtcNow.AddYears(100));

        return Ok(new { ok = true, email = request.Email, plan = "premium", userId = user.Id });
    }

    /// <summary>Query the audit log with optional filters.</summary>
    [HttpGet("audit-log")]
    public async Task<IActionResult> GetAuditLog(
        [FromQuery] Guid? userId, [FromQuery] string? action,
        [FromQuery] DateTime? from, [FromQuery] DateTime? to,
        [FromQuery] int page = 1, [FromQuery] int size = 50,
        CancellationToken ct = default)
    {
        size = Math.Clamp(size, 1, 200);
        page = Math.Max(1, page);

        var conditions = new List<string>();
        var paramList = new List<object>();
        int idx = 1;

        if (userId.HasValue) { conditions.Add($"user_id = ${idx}"); paramList.Add(userId.Value); idx++; }
        if (action != null) { conditions.Add($"action = ${idx}"); paramList.Add(action); idx++; }
        if (from.HasValue) { conditions.Add($"created_at >= ${idx}"); paramList.Add(from.Value); idx++; }
        if (to.HasValue) { conditions.Add($"created_at <= ${idx}"); paramList.Add(to.Value); idx++; }

        var where = conditions.Count > 0 ? "WHERE " + string.Join(" AND ", conditions) : "";
        var sql = $"SELECT id, user_id, action, resource_type, resource_id, ip_address, metadata, created_at FROM audit_log {where} ORDER BY created_at DESC LIMIT ${idx} OFFSET ${idx + 1}";

        await using var cmd = _ds.CreateCommand(sql);
        foreach (var p in paramList) cmd.Parameters.AddWithValue(p);
        cmd.Parameters.AddWithValue(size);
        cmd.Parameters.AddWithValue((page - 1) * size);

        var results = new List<object>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            results.Add(new {
                id = reader.GetInt64(0),
                userId = reader.IsDBNull(1) ? null : reader.GetGuid(1).ToString(),
                action = reader.GetString(2),
                resourceType = reader.IsDBNull(3) ? null : reader.GetString(3),
                resourceId = reader.IsDBNull(4) ? null : reader.GetString(4),
                ipAddress = reader.IsDBNull(5) ? null : reader.GetValue(5).ToString(),
                metadata = reader.IsDBNull(6) ? null : reader.GetString(6),
                createdAt = reader.GetDateTime(7),
            });
        }
        return Ok(results);
    }

    /// <summary>List users with pagination and optional filters.</summary>
    [HttpGet("users")]
    public async Task<IActionResult> GetUsers(
        [FromQuery] string? search,
        [FromQuery] string? plan,
        [FromQuery] bool? banned,
        [FromQuery] int page = 1,
        [FromQuery] int size = 50,
        CancellationToken ct = default)
    {
        size = Math.Clamp(size, 1, 100);
        page = Math.Max(1, page);

        await using var conn = await _ds.OpenConnectionAsync(ct);

        var conditions = new List<string>();
        var paramList = new List<object>();
        int idx = 1;

        if (!string.IsNullOrWhiteSpace(search))
        {
            conditions.Add($"(u.email ILIKE ${idx} OR u.display_name ILIKE ${idx})");
            paramList.Add($"%{search.Trim()}%");
            idx++;
        }
        if (!string.IsNullOrWhiteSpace(plan))
        {
            conditions.Add($"COALESCE(s.plan_code, 'free') = ${idx}");
            paramList.Add(plan.ToLowerInvariant());
            idx++;
        }
        if (banned.HasValue)
        {
            conditions.Add($"u.is_banned = ${idx}");
            paramList.Add(banned.Value);
            idx++;
        }

        var where = conditions.Count > 0 ? "WHERE " + string.Join(" AND ", conditions) : "";

        // Count total matching rows
        await using var countCmd = conn.CreateCommand();
        countCmd.CommandText = $@"
            SELECT COUNT(*)
            FROM app_user u
            LEFT JOIN subscription s ON s.user_id = u.id AND s.status = 'active'
            {where}";
        for (int i = 0; i < paramList.Count; i++)
            countCmd.Parameters.AddWithValue(paramList[i]);
        var total = (long)(await countCmd.ExecuteScalarAsync(ct) ?? 0L);

        // Fetch paged results
        await using var listCmd = conn.CreateCommand();
        listCmd.CommandText = $@"
            SELECT u.id, u.email, u.display_name,
                   COALESCE(s.plan_code, 'free') AS plan_code,
                   u.is_banned, u.banned_at, u.banned_reason,
                   u.is_email_verified, u.created_at, u.last_login_at
            FROM app_user u
            LEFT JOIN subscription s ON s.user_id = u.id AND s.status = 'active'
            {where}
            ORDER BY u.created_at DESC
            LIMIT ${idx} OFFSET ${idx + 1}";
        for (int i = 0; i < paramList.Count; i++)
            listCmd.Parameters.AddWithValue(paramList[i]);
        listCmd.Parameters.AddWithValue(size);
        listCmd.Parameters.AddWithValue((page - 1) * size);

        var users = new List<object>();
        await using var userReader = await listCmd.ExecuteReaderAsync(ct);
        while (await userReader.ReadAsync(ct))
        {
            users.Add(new
            {
                id = userReader.GetGuid(0).ToString(),
                email = userReader.GetString(1),
                displayName = userReader.IsDBNull(2) ? null : userReader.GetString(2),
                planCode = userReader.GetString(3),
                isBanned = userReader.GetBoolean(4),
                bannedAt = userReader.IsDBNull(5) ? (DateTime?)null : userReader.GetDateTime(5),
                bannedReason = userReader.IsDBNull(6) ? null : userReader.GetString(6),
                isEmailVerified = userReader.GetBoolean(7),
                createdAt = userReader.GetDateTime(8),
                lastLoginAt = userReader.IsDBNull(9) ? (DateTime?)null : userReader.GetDateTime(9),
            });
        }

        return Ok(new { users, total, page, size, totalPages = (int)Math.Ceiling((double)total / size) });
    }

    /// <summary>Ban or unban a user.</summary>
    [HttpPost("users/{id}/ban")]
    public async Task<IActionResult> BanUser(Guid id, [FromBody] BanUserRequest request, CancellationToken ct)
    {
        await using var conn = await _ds.OpenConnectionAsync(ct);
        await using var cmd = conn.CreateCommand();

        if (request.Ban)
        {
            cmd.CommandText = @"
                UPDATE app_user
                SET is_banned = true, banned_at = now(), banned_reason = $2, status = 'disabled'
                WHERE id = $1 AND status != 'deleted'";
            cmd.Parameters.AddWithValue(id);
            cmd.Parameters.AddWithValue((object?)request.Reason ?? DBNull.Value);
        }
        else
        {
            cmd.CommandText = @"
                UPDATE app_user
                SET is_banned = false, banned_at = NULL, banned_reason = NULL, status = 'active'
                WHERE id = $1 AND status != 'deleted'";
            cmd.Parameters.AddWithValue(id);
        }

        var rows = await cmd.ExecuteNonQueryAsync(ct);
        if (rows == 0)
            return NotFound(new { error = "User not found." });

        return Ok(new { ok = true, userId = id, banned = request.Ban });
    }

    /// <summary>Grant or revoke a role for a user.</summary>
    [HttpPost("users/{id}/role")]
    public async Task<IActionResult> SetUserRole(Guid id, [FromBody] SetRoleRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Role))
            return BadRequest(new { error = "Role is required." });

        var role = request.Role.Trim().ToLowerInvariant();
        await using var conn = await _ds.OpenConnectionAsync(ct);

        if (request.Grant)
        {
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                INSERT INTO app_user_role (user_id, role_id)
                SELECT $1, r.id FROM app_role r WHERE r.code = $2
                ON CONFLICT (user_id, role_id) DO NOTHING";
            cmd.Parameters.AddWithValue(id);
            cmd.Parameters.AddWithValue(role);
            await cmd.ExecuteNonQueryAsync(ct);
        }
        else
        {
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                DELETE FROM app_user_role
                WHERE user_id = $1
                  AND role_id = (SELECT id FROM app_role WHERE code = $2)";
            cmd.Parameters.AddWithValue(id);
            cmd.Parameters.AddWithValue(role);
            await cmd.ExecuteNonQueryAsync(ct);
        }

        return Ok(new { ok = true, userId = id, role, granted = request.Grant });
    }

    /// <summary>Platform health statistics.</summary>
    [HttpGet("stats")]
    public async Task<IActionResult> GetStats(CancellationToken ct)
    {
        await using var conn = await _ds.OpenConnectionAsync(ct);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = @"
            SELECT
                (SELECT COUNT(*) FROM app_user WHERE status != 'deleted') AS total_users,
                (SELECT COUNT(*) FROM user_subscription WHERE status = 'active') AS active_subscriptions,
                (SELECT COUNT(*) FROM app_user WHERE created_at >= now() - INTERVAL '24 hours' AND status != 'deleted') AS daily_signups,
                (SELECT COUNT(*) FROM app_user WHERE is_banned = true) AS banned_users,
                (SELECT COUNT(*) FROM app_user u LEFT JOIN user_subscription s ON s.user_id = u.id AND s.status = 'active' WHERE COALESCE(s.plan_code, 'free') = 'free' AND u.status != 'deleted') AS free_count,
                (SELECT COUNT(*) FROM user_subscription WHERE status = 'active' AND plan_code = 'pro') AS pro_count,
                (SELECT COUNT(*) FROM user_subscription WHERE status = 'active' AND plan_code = 'premium') AS premium_count,
                (SELECT COUNT(*) FROM user_subscription WHERE status = 'active' AND plan_code = 'pro' AND provider != 'admin_grant') AS pro_paid,
                (SELECT COUNT(*) FROM user_subscription WHERE status = 'active' AND plan_code = 'premium' AND provider != 'admin_grant') AS premium_paid";

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct))
            return Ok(new { });

        var proPaid = reader.GetInt64(7);
        var premiumPaid = reader.GetInt64(8);

        return Ok(new
        {
            totalUsers = reader.GetInt64(0),
            activeSubscriptions = reader.GetInt64(1),
            dailySignups = reader.GetInt64(2),
            bannedUsers = reader.GetInt64(3),
            planBreakdown = new
            {
                free = reader.GetInt64(4),
                pro = reader.GetInt64(5),
                premium = reader.GetInt64(6),
            },
            revenue = new
            {
                mrr = (proPaid * 39.99m) + (premiumPaid * 59.99m),
                proPaid,
                premiumPaid,
                note = "Approximate — excludes admin_grant. Stripe is source of truth."
            }
        });
    }

    /// <summary>Get current kill switch state.</summary>
    [HttpGet("kill-switch")]
    public async Task<IActionResult> GetKillSwitch(CancellationToken ct)
    {
        await using var cmd = _ds.CreateCommand(
            "SELECT active, level, reason, activated_by, activated_at FROM ualgo_kill_switch_state ORDER BY id DESC LIMIT 1");
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct))
            return Ok(new { active = false, level = "green", reason = (string?)null });

        return Ok(new
        {
            active = reader.GetBoolean(0),
            level = reader.IsDBNull(1) ? "green" : reader.GetString(1),
            reason = reader.IsDBNull(2) ? null : reader.GetString(2),
            activatedBy = reader.IsDBNull(3) ? null : reader.GetString(3),
            activatedAt = reader.IsDBNull(4) ? (DateTime?)null : reader.GetDateTime(4),
        });
    }

    /// <summary>Activate or deactivate the kill switch.</summary>
    [HttpPost("kill-switch")]
    public async Task<IActionResult> SetKillSwitch([FromBody] KillSwitchRequest request, CancellationToken ct)
    {
        var actorEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value
                      ?? User.FindFirst("sub")?.Value
                      ?? "admin";

        await using var cmd = _ds.CreateCommand(@"
            INSERT INTO ualgo_kill_switch_state (active, level, reason, activated_by, activated_at, deactivated_at)
            VALUES ($1, $2, $3, $4, $5, $6)");
        cmd.Parameters.AddWithValue(request.Active);
        cmd.Parameters.AddWithValue(request.Active ? (request.Level ?? "red") : "green");
        cmd.Parameters.AddWithValue((object?)request.Reason ?? DBNull.Value);
        cmd.Parameters.AddWithValue(actorEmail);
        cmd.Parameters.AddWithValue(request.Active ? (object)DateTime.UtcNow : DBNull.Value);
        cmd.Parameters.AddWithValue(request.Active ? (object)DBNull.Value : DateTime.UtcNow);
        await cmd.ExecuteNonQueryAsync(ct);

        return Ok(new { ok = true, active = request.Active });
    }

    /// <summary>List active bot subscriptions.</summary>
    [HttpGet("bots")]
    public async Task<IActionResult> GetActiveBots(
        [FromQuery] int page = 1,
        [FromQuery] int size = 50,
        CancellationToken ct = default)
    {
        size = Math.Clamp(size, 1, 100);
        page = Math.Max(1, page);

        await using var cmd = _ds.CreateCommand($@"
            SELECT ubs.user_id, u.email, bc.name, ubs.status, ubs.started_at, ubs.expires_at
            FROM user_bot_subscription ubs
            JOIN app_user u ON u.id = ubs.user_id
            JOIN bot_catalog bc ON bc.id = ubs.bot_id
            WHERE ubs.status = 'active'
            ORDER BY ubs.started_at DESC
            LIMIT $1 OFFSET $2");
        cmd.Parameters.AddWithValue(size);
        cmd.Parameters.AddWithValue((page - 1) * size);

        var bots = new List<object>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            bots.Add(new
            {
                userId = reader.GetGuid(0).ToString(),
                email = reader.GetString(1),
                botName = reader.GetString(2),
                status = reader.GetString(3),
                startedAt = reader.GetDateTime(4),
                expiresAt = reader.IsDBNull(5) ? (DateTime?)null : reader.GetDateTime(5),
            });
        }

        return Ok(bots);
    }

    /// <summary>List active subscriptions with user info.</summary>
    [HttpGet("subscriptions")]
    public async Task<IActionResult> GetSubscriptions(
        [FromQuery] string? plan,
        [FromQuery] string? provider,
        [FromQuery] int page = 1,
        [FromQuery] int size = 50,
        CancellationToken ct = default)
    {
        size = Math.Clamp(size, 1, 100);
        page = Math.Max(1, page);

        await using var conn = await _ds.OpenConnectionAsync(ct);

        var conditions = new List<string> { "s.status = 'active'" };
        var paramList = new List<object>();
        int idx = 1;

        if (!string.IsNullOrWhiteSpace(plan))
        {
            conditions.Add($"s.plan_code = ${idx}");
            paramList.Add(plan.ToLowerInvariant());
            idx++;
        }
        if (!string.IsNullOrWhiteSpace(provider))
        {
            conditions.Add($"s.provider = ${idx}");
            paramList.Add(provider.ToLowerInvariant());
            idx++;
        }

        var where = "WHERE " + string.Join(" AND ", conditions);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = $@"
            SELECT u.id, u.email, s.plan_code, s.status, s.provider,
                   s.current_period_start, s.current_period_end, s.created_at
            FROM user_subscription s
            JOIN app_user u ON u.id = s.user_id
            {where}
            ORDER BY s.created_at DESC
            LIMIT ${idx} OFFSET ${idx + 1}";
        for (int i = 0; i < paramList.Count; i++)
            cmd.Parameters.AddWithValue(paramList[i]);
        cmd.Parameters.AddWithValue(size);
        cmd.Parameters.AddWithValue((page - 1) * size);

        var subs = new List<object>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            subs.Add(new
            {
                userId = reader.GetGuid(0).ToString(),
                email = reader.GetString(1),
                planCode = reader.GetString(2),
                status = reader.GetString(3),
                provider = reader.IsDBNull(4) ? null : reader.GetString(4),
                periodStart = reader.IsDBNull(5) ? (DateTime?)null : reader.GetDateTime(5),
                periodEnd = reader.IsDBNull(6) ? (DateTime?)null : reader.GetDateTime(6),
                createdAt = reader.GetDateTime(7),
            });
        }

        return Ok(new { subscriptions = subs, page, size });
    }

    /// <summary>Business metrics dashboard — key platform KPIs.</summary>
    [HttpGet("metrics")]
    public async Task<IActionResult> GetMetrics(CancellationToken ct)
    {
        await using var conn = await _ds.OpenConnectionAsync(ct);

        async Task<long> Count(string sql)
        {
            try
            {
                await using var cmd = conn.CreateCommand();
                cmd.CommandText = sql;
                var result = await cmd.ExecuteScalarAsync(ct);
                return result is long l ? l : result is int i ? i : 0;
            }
            catch { return 0; } // Table may not exist yet
        }

        var usersTotal = await Count("SELECT COUNT(*) FROM app_user");
        var usersActive7d = await Count("SELECT COUNT(*) FROM app_user WHERE last_login_at > NOW() - INTERVAL '7 days'");
        var strategiesTotal = await Count("SELECT COUNT(*) FROM strategies");
        var backtestsTotal = await Count("SELECT COUNT(*) FROM backtest_results");
        var signalsToday = await Count("SELECT COUNT(*) FROM signals WHERE created_at > CURRENT_DATE");
        var botsActive = await Count("SELECT COUNT(*) FROM bot_state WHERE status = 'running'");
        var newsletterSubs = await Count("SELECT COUNT(*) FROM newsletter_subscribers WHERE unsubscribed_at IS NULL");

        return Ok(new
        {
            users_total = usersTotal,
            users_active_7d = usersActive7d,
            strategies_total = strategiesTotal,
            backtests_total = backtestsTotal,
            signals_today = signalsToday,
            bots_active = botsActive,
            newsletter_subscribers = newsletterSubs,
            timestamp = DateTime.UtcNow,
        });
    }
}

public sealed record GrantPremiumRequest(string Email);
public sealed record BanUserRequest(bool Ban, string? Reason);
public sealed record SetRoleRequest(string Role, bool Grant);
public sealed record KillSwitchRequest(bool Active, string? Reason, string? Level);
