using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using FinancePlatform.API.Auth;
using Npgsql;

namespace FinancePlatform.API.Services;

/// <summary>
/// Seeds an admin user on startup when ADMIN_SEED_EMAIL is set.
/// Idempotent: skips if the user already exists.
/// Also ensures the "admin" role exists and the user has it, plus a premium subscription.
/// </summary>
public sealed class AdminSeedService : BackgroundService
{
    private readonly IConfiguration _configuration;
    private readonly IPasswordHasher<AuthService.PasswordHasherUser> _passwordHasher;
    private readonly ILogger<AdminSeedService> _logger;

    public AdminSeedService(
        IConfiguration configuration,
        IPasswordHasher<AuthService.PasswordHasherUser> passwordHasher,
        ILogger<AdminSeedService> logger)
    {
        _configuration = configuration;
        _passwordHasher = passwordHasher;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var email = _configuration["ADMIN_SEED_EMAIL"];
        if (string.IsNullOrWhiteSpace(email))
        {
            _logger.LogInformation("AdminSeed: ADMIN_SEED_EMAIL not set — skipping admin seed.");
            return;
        }

        var password = _configuration["ADMIN_SEED_PASSWORD"];
        if (string.IsNullOrWhiteSpace(password))
        {
            _logger.LogWarning("AdminSeed: ADMIN_SEED_PASSWORD not set — skipping.");
            return;
        }

        var displayName = _configuration["ADMIN_SEED_NAME"] ?? "Admin";
        email = email.Trim().ToLowerInvariant();

        var connStr = GetConnectionString();
        if (connStr is null)
        {
            _logger.LogWarning("AdminSeed: No database connection string available — skipping.");
            return;
        }

        // Wait a moment for the database to be ready
        await Task.Delay(TimeSpan.FromSeconds(3), stoppingToken);

        try
        {
            await using var conn = new NpgsqlConnection(connStr);
            await conn.OpenAsync(stoppingToken);

            // 1. Check if user exists
            var userId = await GetUserIdByEmail(conn, email, stoppingToken);

            if (userId is null)
            {
                // Create the user
                var hash = _passwordHasher.HashPassword(new AuthService.PasswordHasherUser(Guid.Empty), password);
                userId = await CreateUser(conn, email, hash, displayName, stoppingToken);
                _logger.LogInformation("AdminSeed: Created admin user {Email} (ID: {UserId})", email, userId);
            }
            else
            {
                _logger.LogInformation("AdminSeed: User {Email} already exists (ID: {UserId})", email, userId);
            }

            // 2. Ensure admin role exists
            var adminRoleId = await EnsureAdminRole(conn, stoppingToken);

            // 3. Assign admin role
            await AssignRole(conn, userId.Value, adminRoleId, stoppingToken);

            // 4. Ensure premium subscription
            await EnsurePremiumSubscription(conn, userId.Value, stoppingToken);

            // 5. Mark email as verified
            await MarkEmailVerified(conn, userId.Value, stoppingToken);

            _logger.LogInformation("AdminSeed: Admin user {Email} is ready with admin role + premium subscription.", email);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "AdminSeed: Failed to seed admin user.");
        }
    }

    private string? GetConnectionString()
    {
        var connStr = _configuration.GetConnectionString("Postgres")
            ?? _configuration.GetConnectionString("DefaultConnection")
            ?? _configuration["POSTGRES_CONNECTION_STRING"]
            ?? _configuration["DATABASE_PRIVATE_URL"]
            ?? _configuration["DATABASE_URL"];

        if (connStr is null) return null;

        // Convert Railway DATABASE_URL format if needed
        if (connStr.StartsWith("postgresql://") || connStr.StartsWith("postgres://"))
        {
            var uri = new Uri(connStr);
            var userInfo = uri.UserInfo.Split(':');
            connStr = $"Host={uri.Host};Port={uri.Port};Database={uri.AbsolutePath.TrimStart('/')};Username={userInfo[0]};Password={userInfo[1]}";
        }

        return connStr;
    }

    private static async Task<Guid?> GetUserIdByEmail(NpgsqlConnection conn, string email, CancellationToken ct)
    {
        const string sql = "SELECT id FROM app_user WHERE email = @email LIMIT 1;";
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("email", email);
        var result = await cmd.ExecuteScalarAsync(ct);
        return result is Guid id ? id : null;
    }

    private static async Task<Guid> CreateUser(NpgsqlConnection conn, string email, string passwordHash, string displayName, CancellationToken ct)
    {
        const string sql = """
            INSERT INTO app_user (email, password_hash, display_name, is_email_verified, status, preferred_language)
            VALUES (@email, @hash, @name, true, 'active', 'tr')
            RETURNING id;
            """;
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("email", email);
        cmd.Parameters.AddWithValue("hash", passwordHash);
        cmd.Parameters.AddWithValue("name", displayName);
        var result = await cmd.ExecuteScalarAsync(ct);
        return (Guid)result!;
    }

    private static async Task<Guid> EnsureAdminRole(NpgsqlConnection conn, CancellationToken ct)
    {
        // Try to find existing admin role
        const string findSql = "SELECT id FROM app_role WHERE code = 'admin' LIMIT 1;";
        await using (var findCmd = new NpgsqlCommand(findSql, conn))
        {
            var existing = await findCmd.ExecuteScalarAsync(ct);
            if (existing is Guid id) return id;
        }

        // Create admin role
        const string createSql = """
            INSERT INTO app_role (code, description)
            VALUES ('admin', 'Platform administrator — full access')
            ON CONFLICT (code) DO NOTHING
            RETURNING id;
            """;
        await using var createCmd = new NpgsqlCommand(createSql, conn);
        var result = await createCmd.ExecuteScalarAsync(ct);
        if (result is Guid newId) return newId;

        // If ON CONFLICT hit, re-fetch
        await using var refetch = new NpgsqlCommand(findSql, conn);
        return (Guid)(await refetch.ExecuteScalarAsync(ct))!;
    }

    private static async Task AssignRole(NpgsqlConnection conn, Guid userId, Guid roleId, CancellationToken ct)
    {
        const string sql = """
            INSERT INTO user_role (user_id, role_id)
            VALUES (@userId, @roleId)
            ON CONFLICT DO NOTHING;
            """;
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        cmd.Parameters.AddWithValue("roleId", roleId);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    private static async Task EnsurePremiumSubscription(NpgsqlConnection conn, Guid userId, CancellationToken ct)
    {
        const string sql = """
            INSERT INTO user_subscription
              (user_id, plan_code, status, provider, provider_customer_id, provider_subscription_id,
               current_period_start, current_period_end)
            VALUES
              (@userId, 'premium', 'active', 'admin_seed', 'admin', 'admin_seed',
               now(), now() + INTERVAL '100 years')
            ON CONFLICT (user_id) WHERE status IN ('active','trialing','past_due')
            DO UPDATE SET
              plan_code = 'premium',
              status = 'active',
              current_period_end = now() + INTERVAL '100 years',
              updated_at = now();
            """;
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    private static async Task MarkEmailVerified(NpgsqlConnection conn, Guid userId, CancellationToken ct)
    {
        const string sql = "UPDATE app_user SET is_email_verified = true WHERE id = @userId;";
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        await cmd.ExecuteNonQueryAsync(ct);
    }
}
