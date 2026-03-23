using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace FinancePlatform.API.Services;

/// <summary>
/// Background service that runs email drip campaigns once per day.
/// Jobs: churn prevention (7d inactive) + trial reminder (3d before expiry).
/// Max 50 emails per run to stay within Resend free tier limits.
/// </summary>
public sealed class EmailDripService : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromHours(24);
    private static readonly TimeSpan InitialDelay = TimeSpan.FromMinutes(5);
    private const int MaxEmailsPerRun = 50;

    private readonly IServiceProvider _services;
    private readonly ILogger<EmailDripService> _logger;

    public EmailDripService(IServiceProvider services, ILogger<EmailDripService> logger)
    {
        _services = services;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Wait before first run to let the app fully start
        await Task.Delay(InitialDelay, stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await RunDripCampaignsAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogError(ex, "Email drip campaign run failed");
            }

            await Task.Delay(Interval, stoppingToken);
        }
    }

    private async Task RunDripCampaignsAsync(CancellationToken ct)
    {
        var ds = _services.GetService<NpgsqlDataSource>();
        if (ds is null) return;

        using var scope = _services.CreateScope();
        var emailService = scope.ServiceProvider.GetRequiredService<IEmailService>();

        await using var conn = await ds.OpenConnectionAsync(ct);
        var sent = 0;

        // --- Job 1: Churn prevention (last_login > 7 days, not already sent) ---
        sent += await SendChurnEmailsAsync(conn, emailService, MaxEmailsPerRun - sent, ct);

        // --- Job 2: Trial reminder (subscription ends in 3 days, not already sent) ---
        if (sent < MaxEmailsPerRun)
            sent += await SendTrialRemindersAsync(conn, emailService, MaxEmailsPerRun - sent, ct);

        if (sent > 0)
            _logger.LogInformation("Email drip: sent {Count} emails this run", sent);
    }

    private async Task<int> SendChurnEmailsAsync(NpgsqlConnection conn, IEmailService email, int limit, CancellationToken ct)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = @"
            SELECT u.id, u.email, u.display_name, u.last_login_at
            FROM app_user u
            LEFT JOIN sent_emails se ON se.user_id = u.id AND se.email_type = 'churn'
            WHERE u.last_login_at < NOW() - INTERVAL '7 days'
              AND u.last_login_at IS NOT NULL
              AND u.is_banned = false
              AND se.id IS NULL
            LIMIT @lim";
        cmd.Parameters.AddWithValue("lim", limit);

        var sent = 0;
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        var users = new List<(Guid Id, string Email, string Name, DateTime LastLogin)>();
        while (await reader.ReadAsync(ct))
        {
            users.Add((
                reader.GetGuid(0),
                reader.GetString(1),
                reader.IsDBNull(2) ? "" : reader.GetString(2),
                reader.GetDateTime(3)
            ));
        }
        await reader.CloseAsync();

        foreach (var u in users)
        {
            try
            {
                await email.SendChurnPreventionAsync(u.Email, u.Name, u.LastLogin, ct);
                await RecordSentAsync(conn, u.Id, "churn", ct);
                sent++;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Churn email failed for {Email}", u.Email);
            }
        }

        return sent;
    }

    private async Task<int> SendTrialRemindersAsync(NpgsqlConnection conn, IEmailService email, int limit, CancellationToken ct)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = @"
            SELECT u.id, u.email, u.display_name, s.current_period_end
            FROM app_user u
            INNER JOIN subscription s ON s.user_id = u.id
            LEFT JOIN sent_emails se ON se.user_id = u.id AND se.email_type = 'trial_reminder'
            WHERE s.status = 'active'
              AND s.current_period_end BETWEEN NOW() AND NOW() + INTERVAL '3 days'
              AND u.is_banned = false
              AND se.id IS NULL
            LIMIT @lim";
        cmd.Parameters.AddWithValue("lim", limit);

        var sent = 0;
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        var users = new List<(Guid Id, string Email, string Name, DateTime Expiry)>();
        while (await reader.ReadAsync(ct))
        {
            users.Add((
                reader.GetGuid(0),
                reader.GetString(1),
                reader.IsDBNull(2) ? "" : reader.GetString(2),
                reader.GetDateTime(3)
            ));
        }
        await reader.CloseAsync();

        foreach (var u in users)
        {
            try
            {
                var daysLeft = Math.Max(1, (int)(u.Expiry - DateTime.UtcNow).TotalDays);
                await email.SendTrialReminderAsync(u.Email, u.Name, daysLeft, ct);
                await RecordSentAsync(conn, u.Id, "trial_reminder", ct);
                sent++;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Trial reminder failed for {Email}", u.Email);
            }
        }

        return sent;
    }

    private static async Task RecordSentAsync(NpgsqlConnection conn, Guid userId, string emailType, CancellationToken ct)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "INSERT INTO sent_emails (user_id, email_type) VALUES (@uid::uuid, @type) ON CONFLICT DO NOTHING";
        cmd.Parameters.AddWithValue("uid", userId.ToString());
        cmd.Parameters.AddWithValue("type", emailType);
        await cmd.ExecuteNonQueryAsync(ct);
    }
}
