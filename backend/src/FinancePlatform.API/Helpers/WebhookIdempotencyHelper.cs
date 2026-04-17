using Npgsql;
using NpgsqlTypes;

namespace FinancePlatform.API.Helpers;

/// <summary>
/// Shared INSERT-first idempotency pattern for all payment webhooks.
/// Uses PostgreSQL ON CONFLICT to atomically claim event ownership.
/// </summary>
public static class WebhookIdempotencyHelper
{
    /// <summary>
    /// Atomically claims a webhook event using INSERT-first pattern.
    /// Returns true if this request owns the event (first to claim).
    /// Returns false if already claimed by another request.
    /// </summary>
    public static async Task<bool> TryClaimAsync(
        NpgsqlConnection conn, string eventId, string provider, string eventType, CancellationToken ct = default)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO payment_webhook_events (event_id, provider, event_type, status)
            VALUES (@id, @provider, @type, 'processing')
            ON CONFLICT (event_id) DO NOTHING
            """;
        cmd.Parameters.AddWithValue("id", NpgsqlDbType.Text, eventId);
        cmd.Parameters.AddWithValue("provider", NpgsqlDbType.Text, provider);
        cmd.Parameters.AddWithValue("type", NpgsqlDbType.Text, eventType);

        var rowsAffected = await cmd.ExecuteNonQueryAsync(ct);
        return rowsAffected > 0;
    }

    /// <summary>Mark event as completed after successful processing.</summary>
    public static async Task MarkCompletedAsync(NpgsqlConnection conn, string eventId, CancellationToken ct = default)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE payment_webhook_events SET status = 'completed', completed_at = NOW() WHERE event_id = @id";
        cmd.Parameters.AddWithValue("id", NpgsqlDbType.Text, eventId);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    /// <summary>Mark event as failed so it can be retried by cleanup job.</summary>
    public static async Task MarkFailedAsync(NpgsqlConnection conn, string eventId, CancellationToken ct = default)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE payment_webhook_events SET status = 'failed' WHERE event_id = @id";
        cmd.Parameters.AddWithValue("id", NpgsqlDbType.Text, eventId);
        await cmd.ExecuteNonQueryAsync(ct);
    }
}
