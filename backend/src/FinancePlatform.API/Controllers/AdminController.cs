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
            periodStart: System.DateTime.UtcNow,
            periodEnd: System.DateTime.UtcNow.AddYears(100));

        return Ok(new { ok = true, email = request.Email, plan = "premium", userId = user.Id });
    }

    /// <summary>Query the audit log with optional filters.</summary>
    [HttpGet("audit-log")]
    public async Task<IActionResult> GetAuditLog(
        [FromQuery] Guid? userId, [FromQuery] string? action,
        [FromQuery] DateTime? from, [FromQuery] DateTime? to,
        [FromQuery] int page = 1, [FromQuery] int size = 50)
    {
        var conditions = new List<string>();
        var parameters = new Dictionary<string, object>();

        if (userId.HasValue) { conditions.Add("user_id = @uid"); parameters["uid"] = userId.Value; }
        if (action != null) { conditions.Add("action = @action"); parameters["action"] = action; }
        if (from.HasValue) { conditions.Add("created_at >= @from"); parameters["from"] = from.Value; }
        if (to.HasValue) { conditions.Add("created_at <= @to"); parameters["to"] = to.Value; }

        var where = conditions.Count > 0 ? "WHERE " + string.Join(" AND ", conditions) : "";
        var sql = $"SELECT id, user_id, action, resource_type, resource_id, ip_address, metadata, created_at FROM audit_log {where} ORDER BY created_at DESC LIMIT @size OFFSET @offset";

        await using var cmd = _ds.CreateCommand(sql);
        foreach (var p in parameters) cmd.Parameters.AddWithValue(p.Key, p.Value);
        cmd.Parameters.AddWithValue("size", size);
        cmd.Parameters.AddWithValue("offset", (page - 1) * size);

        var results = new List<object>();
        await using var reader = await cmd.ExecuteReaderAsync();
        while (await reader.ReadAsync())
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
}

public sealed record GrantPremiumRequest(string Email);
