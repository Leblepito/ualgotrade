using System.Text.Json;
using Npgsql;

namespace FinancePlatform.API.Services;

public class AuditService : IAuditService
{
    private readonly NpgsqlDataSource _ds;
    private readonly ILogger<AuditService> _logger;

    public AuditService(NpgsqlDataSource ds, ILogger<AuditService> logger)
    {
        _ds = ds;
        _logger = logger;
    }

    public async Task LogAsync(Guid? userId, string action, string? resourceType = null,
        string? resourceId = null, string? ipAddress = null,
        string? userAgent = null, object? metadata = null)
    {
        try
        {
            await using var cmd = _ds.CreateCommand(@"
                INSERT INTO audit_log (user_id, action, resource_type, resource_id, ip_address, user_agent, metadata)
                VALUES (@uid, @action, @rtype, @rid, @ip::inet, @ua, @meta::jsonb)");

            cmd.Parameters.AddWithValue("uid", userId.HasValue ? userId.Value : DBNull.Value);
            cmd.Parameters.AddWithValue("action", action);
            cmd.Parameters.AddWithValue("rtype", (object?)resourceType ?? DBNull.Value);
            cmd.Parameters.AddWithValue("rid", (object?)resourceId ?? DBNull.Value);
            cmd.Parameters.AddWithValue("ip", (object?)ipAddress ?? DBNull.Value);
            cmd.Parameters.AddWithValue("ua", (object?)userAgent ?? DBNull.Value);
            cmd.Parameters.AddWithValue("meta", metadata != null ? JsonSerializer.Serialize(metadata) : DBNull.Value);

            await cmd.ExecuteNonQueryAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to write audit log: {Action}", action);
        }
    }
}
