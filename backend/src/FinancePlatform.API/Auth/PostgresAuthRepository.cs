using System;
using System.Collections.Generic;
using System.Net;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Npgsql;
using NpgsqlTypes;

namespace FinancePlatform.API.Auth;

public sealed class PostgresAuthRepository
{
    private readonly string _connectionString;

    public PostgresAuthRepository(IConfiguration configuration)
    {
        _connectionString =
            configuration.GetConnectionString("Postgres")
            ?? configuration["POSTGRES_CONNECTION_STRING"]
            ?? TryBuildPostgresConnectionStringFromDatabaseUrl(configuration["DATABASE_PRIVATE_URL"])
            ?? TryBuildPostgresConnectionStringFromDatabaseUrl(configuration["DATABASE_URL"])
            ?? TryBuildPostgresConnectionStringFromPgEnv(configuration)
            ?? throw new InvalidOperationException(
                "Postgres connection string not configured. Set ConnectionStrings:Postgres, POSTGRES_CONNECTION_STRING, or DATABASE_URL.");
    }

    private static string? TryBuildPostgresConnectionStringFromDatabaseUrl(string? databaseUrl)
    {
        if (string.IsNullOrWhiteSpace(databaseUrl)) return null;

        if (!Uri.TryCreate(databaseUrl, UriKind.Absolute, out var uri)) return null;

        if (!string.Equals(uri.Scheme, "postgres", StringComparison.OrdinalIgnoreCase)
            && !string.Equals(uri.Scheme, "postgresql", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        var database = uri.AbsolutePath.Trim('/');
        if (string.IsNullOrWhiteSpace(uri.Host) || string.IsNullOrWhiteSpace(database)) return null;

        var user = string.Empty;
        var password = string.Empty;
        if (!string.IsNullOrWhiteSpace(uri.UserInfo))
        {
            var parts = uri.UserInfo.Split(':', 2, StringSplitOptions.None);
            user = Uri.UnescapeDataString(parts[0]);
            if (parts.Length > 1) password = Uri.UnescapeDataString(parts[1]);
        }

        if (string.IsNullOrWhiteSpace(user)) return null;

        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.IsDefaultPort ? 5432 : uri.Port,
            Database = Uri.UnescapeDataString(database),
            Username = user,
            Password = password
        };

        foreach (var (key, value) in ParseQuery(uri.Query))
        {
            if (key.Equals("sslmode", StringComparison.OrdinalIgnoreCase))
            {
                if (Enum.TryParse<SslMode>(value, true, out var sslMode))
                {
                    builder.SslMode = sslMode;
                }
                else if (string.Equals(value, "require", StringComparison.OrdinalIgnoreCase))
                {
                    builder.SslMode = SslMode.Require;
                }
            }
            else if (key.Equals("ssl", StringComparison.OrdinalIgnoreCase))
            {
                if (string.Equals(value, "true", StringComparison.OrdinalIgnoreCase) || value == "1")
                {
                    builder.SslMode = SslMode.Require;
                }
            }
        }

        return builder.ConnectionString;
    }

    private static string? TryBuildPostgresConnectionStringFromPgEnv(IConfiguration configuration)
    {
        var host = configuration["PGHOST"];
        var database = configuration["PGDATABASE"];
        var user = configuration["PGUSER"];
        var password = configuration["PGPASSWORD"];

        if (string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(database) || string.IsNullOrWhiteSpace(user))
        {
            return null;
        }

        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = host,
            Database = database,
            Username = user,
            Password = password ?? string.Empty
        };

        var portEnv = configuration["PGPORT"];
        if (int.TryParse(portEnv, out var port) && port > 0)
        {
            builder.Port = port;
        }

        var sslModeEnv = configuration["PGSSLMODE"];
        if (!string.IsNullOrWhiteSpace(sslModeEnv) && Enum.TryParse<SslMode>(sslModeEnv, true, out var sslMode))
        {
            builder.SslMode = sslMode;
        }

        return builder.ConnectionString;
    }

    private static IEnumerable<(string key, string value)> ParseQuery(string? query)
    {
        var q = (query ?? string.Empty).TrimStart('?');
        if (string.IsNullOrWhiteSpace(q)) yield break;

        foreach (var pair in q.Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var idx = pair.IndexOf('=');
            if (idx <= 0 || idx >= pair.Length - 1) continue;

            var key = Uri.UnescapeDataString(pair[..idx]);
            var value = Uri.UnescapeDataString(pair[(idx + 1)..]);
            yield return (key, value);
        }
    }

    public async Task<DbUser?> FindUserByEmailAsync(string email, CancellationToken ct)
    {
        const string sql = """
                           SELECT id, email, password_hash, display_name, is_email_verified, status,
                                  failed_login_attempts, locked_until, password_changed_at
                           FROM app_user
                           WHERE email = @email
                           LIMIT 1;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("email", email);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) return null;

        return new DbUser(
            Id: reader.GetGuid(0),
            Email: reader.GetString(1),
            PasswordHash: reader.GetString(2),
            DisplayName: reader.IsDBNull(3) ? null : reader.GetString(3),
            IsEmailVerified: reader.GetBoolean(4),
            Status: reader.GetString(5),
            FailedLoginAttempts: reader.GetInt32(6),
            LockedUntil: reader.IsDBNull(7) ? null : reader.GetFieldValue<DateTimeOffset>(7),
            PasswordChangedAt: reader.IsDBNull(8) ? null : reader.GetFieldValue<DateTimeOffset>(8)
        );
    }

    public async Task<IReadOnlyList<string>> GetRoleCodesAsync(Guid userId, CancellationToken ct)
    {
        const string sql = """
                           SELECT r.code
                           FROM user_role ur
                           JOIN app_role r ON r.id = ur.role_id
                           WHERE ur.user_id = @userId
                           ORDER BY r.code;
                           """;

        var roles = new List<string>();
        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            roles.Add(reader.GetString(0));
        }

        return roles;
    }

    public async Task<(string planCode, int maxIndicators, int maxBacktestsPerDay)> GetEntitlementAsync(Guid userId, CancellationToken ct)
    {
        // Admin role → full premium access (no subscription required)
        var roles = await GetRoleCodesAsync(userId, ct);
        if (roles.Contains("admin"))
        {
            return ("premium", 9999, 9999);
        }

        const string sql = """
                           SELECT plan_code, max_indicators, max_backtests_per_day
                           FROM v_user_entitlement
                           WHERE user_id = @userId
                           LIMIT 1;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct))
        {
            return ("free", 1, 0);
        }

        var planCode = reader.GetString(0);
        var maxIndicators = reader.GetInt32(1);
        var maxBacktestsPerDay = reader.GetInt32(2);
        return (planCode, maxIndicators, maxBacktestsPerDay);
    }

    public async Task<Guid> CreateUserAsync(string email, string passwordHash, string? displayName, CancellationToken ct, string preferredLanguage = "en")
    {
        // Validate language code
        var validLangs = new[] { "en", "tr", "th", "ar", "ru", "zh" };
        var lang = validLangs.Contains(preferredLanguage) ? preferredLanguage : "en";

        const string sql = """
                           INSERT INTO app_user (email, password_hash, display_name, preferred_language)
                           VALUES (@email, @passwordHash, @displayName, @lang)
                           RETURNING id;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("email", email);
        cmd.Parameters.AddWithValue("passwordHash", passwordHash);
        cmd.Parameters.AddWithValue("displayName", (object?)displayName ?? DBNull.Value);
        cmd.Parameters.AddWithValue("lang", lang);
        var result = await cmd.ExecuteScalarAsync(ct);
        if (result is not Guid id) throw new InvalidOperationException("Failed to create user.");
        return id;
    }

    public async Task UpdatePreferredLanguageAsync(Guid userId, string language, CancellationToken ct)
    {
        var validLangs = new[] { "en", "tr", "th", "ar", "ru", "zh" };
        var lang = validLangs.Contains(language) ? language : "en";

        const string sql = """
                           UPDATE app_user
                           SET preferred_language = @lang
                           WHERE id = @userId;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        cmd.Parameters.AddWithValue("lang", lang);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task UpdateDisplayNameAsync(Guid userId, string displayName, CancellationToken ct)
    {
        const string sql = """
                           UPDATE app_user
                           SET display_name = @displayName
                           WHERE id = @userId;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        cmd.Parameters.AddWithValue("displayName", (object?)displayName ?? DBNull.Value);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<int> CountBacktestRunsSinceAsync(Guid userId, DateTime sinceUtc, CancellationToken ct)
    {
        const string sql = """
                           SELECT count(*)
                           FROM user_backtest_run
                           WHERE user_id = @userId
                             AND created_at >= @since;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        cmd.Parameters.AddWithValue("since", sinceUtc);
        var result = await cmd.ExecuteScalarAsync(ct);
        if (result is null) return 0;
        return Convert.ToInt32(result);
    }

    public async Task RecordBacktestRunAsync(Guid userId, CancellationToken ct)
    {
        const string sql = """
                           INSERT INTO user_backtest_run (user_id)
                           VALUES (@userId);
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task UpdateLoginSuccessAsync(Guid userId, CancellationToken ct)
    {
        const string sql = """
                           UPDATE app_user
                           SET failed_login_attempts = 0,
                               locked_until = NULL,
                               last_login_at = now()
                           WHERE id = @userId;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task UpdateLoginFailureAsync(Guid userId, int newFailedAttempts, DateTimeOffset? lockedUntil, CancellationToken ct)
    {
        const string sql = """
                           UPDATE app_user
                           SET failed_login_attempts = @failed,
                               locked_until = @lockedUntil
                           WHERE id = @userId;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        cmd.Parameters.AddWithValue("failed", newFailedAttempts);
        cmd.Parameters.AddWithValue("lockedUntil", (object?)lockedUntil?.UtcDateTime ?? DBNull.Value);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<(DbSession? session, DbUser? user)> FindSessionByRefreshHashAsync(string refreshTokenHash, CancellationToken ct)
    {
        const string sql = """
                           SELECT s.id, s.user_id, s.expires_at, s.revoked_at,
                                  u.id, u.email, u.password_hash, u.display_name, u.is_email_verified, u.status,
                                  u.failed_login_attempts, u.locked_until, u.password_changed_at
                           FROM user_session s
                           JOIN app_user u ON u.id = s.user_id
                           WHERE s.refresh_token_hash = @hash
                           LIMIT 1;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("hash", refreshTokenHash);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) return (null, null);

        var session = new DbSession(
            Id: reader.GetGuid(0),
            UserId: reader.GetGuid(1),
            ExpiresAt: reader.GetFieldValue<DateTimeOffset>(2),
            RevokedAt: reader.IsDBNull(3) ? null : reader.GetFieldValue<DateTimeOffset>(3));

        var user = new DbUser(
            Id: reader.GetGuid(4),
            Email: reader.GetString(5),
            PasswordHash: reader.GetString(6),
            DisplayName: reader.IsDBNull(7) ? null : reader.GetString(7),
            IsEmailVerified: reader.GetBoolean(8),
            Status: reader.GetString(9),
            FailedLoginAttempts: reader.GetInt32(10),
            LockedUntil: reader.IsDBNull(11) ? null : reader.GetFieldValue<DateTimeOffset>(11),
            PasswordChangedAt: reader.IsDBNull(12) ? null : reader.GetFieldValue<DateTimeOffset>(12));

        return (session, user);
    }

    public async Task<Guid> CreateSessionAsync(
        Guid userId,
        string refreshTokenHash,
        DateTimeOffset expiresAt,
        string? userAgent,
        IPAddress? ip,
        CancellationToken ct)
    {
        const string sql = """
                           INSERT INTO user_session (user_id, refresh_token_hash, user_agent, ip, expires_at, last_used_at)
                           VALUES (@userId, @hash, @ua, @ip, @expiresAt, now())
                           RETURNING id;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        cmd.Parameters.AddWithValue("hash", refreshTokenHash);
        cmd.Parameters.AddWithValue("ua", (object?)userAgent ?? DBNull.Value);
        var ipParam = new NpgsqlParameter("ip", NpgsqlDbType.Inet)
        {
            Value = (object?)ip ?? DBNull.Value
        };
        cmd.Parameters.Add(ipParam);
        cmd.Parameters.AddWithValue("expiresAt", expiresAt.UtcDateTime);
        var result = await cmd.ExecuteScalarAsync(ct);
        if (result is not Guid id) throw new InvalidOperationException("Failed to create session.");
        return id;
    }

    public async Task RevokeSessionAsync(Guid sessionId, CancellationToken ct)
    {
        const string sql = """
                           UPDATE user_session
                           SET revoked_at = now()
                           WHERE id = @id AND revoked_at IS NULL;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("id", sessionId);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<Guid> RotateSessionAsync(
        Guid oldSessionId,
        Guid userId,
        string newRefreshTokenHash,
        DateTimeOffset expiresAt,
        string? userAgent,
        IPAddress? ip,
        CancellationToken ct)
    {
        const string revokeSql = """
                                 UPDATE user_session
                                 SET revoked_at = now()
                                 WHERE id = @id AND revoked_at IS NULL;
                                 """;

        const string insertSql = """
                                 INSERT INTO user_session (user_id, refresh_token_hash, user_agent, ip, expires_at, last_used_at)
                                 VALUES (@userId, @hash, @ua, @ip, @expiresAt, now())
                                 RETURNING id;
                                 """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        await using (var revokeCmd = new NpgsqlCommand(revokeSql, conn, tx))
        {
            revokeCmd.Parameters.AddWithValue("id", oldSessionId);
            await revokeCmd.ExecuteNonQueryAsync(ct);
        }

        Guid newId;
        await using (var insertCmd = new NpgsqlCommand(insertSql, conn, tx))
        {
            insertCmd.Parameters.AddWithValue("userId", userId);
            insertCmd.Parameters.AddWithValue("hash", newRefreshTokenHash);
            insertCmd.Parameters.AddWithValue("ua", (object?)userAgent ?? DBNull.Value);
            var ipParam = new NpgsqlParameter("ip", NpgsqlDbType.Inet)
            {
                Value = (object?)ip ?? DBNull.Value
            };
            insertCmd.Parameters.Add(ipParam);
            insertCmd.Parameters.AddWithValue("expiresAt", expiresAt.UtcDateTime);
            var result = await insertCmd.ExecuteScalarAsync(ct);
            if (result is not Guid id) throw new InvalidOperationException("Failed to rotate session.");
            newId = id;
        }

        await tx.CommitAsync(ct);
        return newId;
    }

    public async Task RevokeAllSessionsForUserAsync(Guid userId, CancellationToken ct)
    {
        const string sql = """
                           UPDATE user_session
                           SET revoked_at = now()
                           WHERE user_id = @userId AND revoked_at IS NULL;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    // ─── Stripe subscription helpers ───────────────────────────────────

    public async Task<string?> GetStripeCustomerIdAsync(Guid userId, CancellationToken ct)
    {
        const string sql = """
                           SELECT provider_customer_id
                           FROM user_subscription
                           WHERE user_id = @userId AND provider = 'stripe'
                           ORDER BY created_at DESC
                           LIMIT 1;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        var result = await cmd.ExecuteScalarAsync(ct);
        return result as string;
    }

    public async Task SaveStripeCustomerIdAsync(Guid userId, string customerId, CancellationToken ct)
    {
        const string sql = """
                           INSERT INTO user_subscription
                             (user_id, plan_code, status, provider, provider_customer_id, provider_subscription_id)
                           VALUES
                             (@userId, 'free', 'pending', 'stripe', @custId, '')
                           ON CONFLICT (user_id) WHERE status IN ('active','trialing','past_due')
                           DO UPDATE SET
                             provider_customer_id = @custId,
                             updated_at = now();
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        cmd.Parameters.AddWithValue("custId", customerId);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<Guid> FindUserIdByStripeCustomerIdAsync(string stripeCustomerId, CancellationToken ct)
    {
        const string sql = """
                           SELECT user_id
                           FROM user_subscription
                           WHERE provider_customer_id = @cid AND provider = 'stripe'
                           ORDER BY created_at DESC
                           LIMIT 1;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("cid", stripeCustomerId);
        var result = await cmd.ExecuteScalarAsync(ct);
        return result is Guid id ? id : Guid.Empty;
    }

    public async Task UpsertSubscriptionAsync(
        Guid userId,
        string planCode,
        string status,
        string provider,
        string? providerCustomerId,
        string? providerSubscriptionId,
        CancellationToken ct,
        DateTime? periodStart = null,
        DateTime? periodEnd = null,
        DateTime? cancelAt = null)
    {
        const string sql = """
                           INSERT INTO user_subscription
                             (user_id, plan_code, status, provider, provider_customer_id, provider_subscription_id,
                              current_period_start, current_period_end, cancel_at)
                           VALUES
                             (@userId, @planCode, @status, @provider, @custId, @subId,
                              COALESCE(@periodStart, now()), @periodEnd, @cancelAt)
                           ON CONFLICT (user_id) WHERE status IN ('active','trialing','past_due')
                           DO UPDATE SET
                             plan_code = EXCLUDED.plan_code,
                             status = EXCLUDED.status,
                             provider = EXCLUDED.provider,
                             provider_customer_id = EXCLUDED.provider_customer_id,
                             provider_subscription_id = EXCLUDED.provider_subscription_id,
                             current_period_start = EXCLUDED.current_period_start,
                             current_period_end = EXCLUDED.current_period_end,
                             cancel_at = EXCLUDED.cancel_at,
                             updated_at = now();
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        cmd.Parameters.AddWithValue("planCode", planCode);
        cmd.Parameters.AddWithValue("status", status);
        cmd.Parameters.AddWithValue("provider", provider);
        cmd.Parameters.AddWithValue("custId", (object?)providerCustomerId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("subId", (object?)providerSubscriptionId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("periodStart", (object?)periodStart ?? DBNull.Value);
        cmd.Parameters.AddWithValue("periodEnd", (object?)periodEnd ?? DBNull.Value);
        cmd.Parameters.AddWithValue("cancelAt", (object?)cancelAt ?? DBNull.Value);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task CancelSubscriptionAsync(Guid userId, CancellationToken ct)
    {
        const string sql = """
                           UPDATE user_subscription
                           SET status = 'canceled', cancel_at = now(), updated_at = now()
                           WHERE user_id = @userId
                             AND status IN ('active', 'trialing', 'past_due');
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    // ── Top Backtest Setups ──────────────────────────────────────────────

    private static volatile bool _topBacktestTableEnsured;
    private static readonly SemaphoreSlim _tableEnsureLock = new(1, 1);

    private async Task EnsureTopBacktestTableAsync(NpgsqlConnection conn, CancellationToken ct)
    {
        if (_topBacktestTableEnsured) return;
        await _tableEnsureLock.WaitAsync(ct);
        try
        {
            if (_topBacktestTableEnsured) return;

            const string ddl = """
                CREATE TABLE IF NOT EXISTS top_backtest_setup (
                  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
                  user_id        uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
                  symbol         text NOT NULL,
                  timeframe      text NOT NULL,
                  start_date     timestamptz NOT NULL,
                  end_date       timestamptz NOT NULL,
                  request_config jsonb NOT NULL,
                  initial_balance   numeric(18,2) NOT NULL,
                  final_balance     numeric(18,2) NOT NULL,
                  total_pnl         numeric(18,2) NOT NULL,
                  total_pnl_percent numeric(10,4) NOT NULL,
                  monthly_return    numeric(10,4) NOT NULL,
                  win_rate          numeric(6,2)  NOT NULL,
                  total_trades      int           NOT NULL,
                  max_drawdown_pct  numeric(10,4) NOT NULL,
                  sharpe_ratio      numeric(10,4) NOT NULL DEFAULT 0,
                  profit_factor     numeric(10,4) NOT NULL DEFAULT 0,
                  strategy_used     text          NOT NULL,
                  created_at  timestamptz NOT NULL DEFAULT now()
                );
                CREATE INDEX IF NOT EXISTS ix_top_backtest_setup_monthly_return
                  ON top_backtest_setup(monthly_return DESC);
                CREATE INDEX IF NOT EXISTS ix_top_backtest_setup_user_id
                  ON top_backtest_setup(user_id, created_at DESC);
                """;

            await using var cmd = new NpgsqlCommand(ddl, conn);
            await cmd.ExecuteNonQueryAsync(ct);
            _topBacktestTableEnsured = true;
        }
        finally
        {
            _tableEnsureLock.Release();
        }
    }

    /// <summary>
    /// Saves a high-performing backtest setup (>10% monthly return) to the top_backtest_setup table.
    /// </summary>
    public async Task SaveTopBacktestSetupAsync(
        Guid userId,
        string symbol,
        string timeframe,
        DateTime startDate,
        DateTime endDate,
        string requestConfigJson,
        decimal initialBalance,
        decimal finalBalance,
        decimal totalPnl,
        decimal totalPnlPercent,
        decimal monthlyReturn,
        decimal winRate,
        int totalTrades,
        decimal maxDrawdownPct,
        decimal sharpeRatio,
        decimal profitFactor,
        string strategyUsed,
        CancellationToken ct)
    {
        const string sql = """
                           INSERT INTO top_backtest_setup
                             (user_id, symbol, timeframe, start_date, end_date,
                              request_config, initial_balance, final_balance,
                              total_pnl, total_pnl_percent, monthly_return,
                              win_rate, total_trades, max_drawdown_pct,
                              sharpe_ratio, profit_factor, strategy_used)
                           VALUES
                             (@userId, @symbol, @timeframe, @startDate, @endDate,
                              @requestConfig::jsonb, @initialBalance, @finalBalance,
                              @totalPnl, @totalPnlPercent, @monthlyReturn,
                              @winRate, @totalTrades, @maxDrawdownPct,
                              @sharpeRatio, @profitFactor, @strategyUsed);
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await EnsureTopBacktestTableAsync(conn, ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        cmd.Parameters.AddWithValue("symbol", symbol);
        cmd.Parameters.AddWithValue("timeframe", timeframe);
        cmd.Parameters.AddWithValue("startDate", startDate);
        cmd.Parameters.AddWithValue("endDate", endDate);
        cmd.Parameters.AddWithValue("requestConfig", requestConfigJson);
        cmd.Parameters.AddWithValue("initialBalance", initialBalance);
        cmd.Parameters.AddWithValue("finalBalance", finalBalance);
        cmd.Parameters.AddWithValue("totalPnl", totalPnl);
        cmd.Parameters.AddWithValue("totalPnlPercent", totalPnlPercent);
        cmd.Parameters.AddWithValue("monthlyReturn", monthlyReturn);
        cmd.Parameters.AddWithValue("winRate", winRate);
        cmd.Parameters.AddWithValue("totalTrades", totalTrades);
        cmd.Parameters.AddWithValue("maxDrawdownPct", maxDrawdownPct);
        cmd.Parameters.AddWithValue("sharpeRatio", sharpeRatio);
        cmd.Parameters.AddWithValue("profitFactor", profitFactor);
        cmd.Parameters.AddWithValue("strategyUsed", strategyUsed);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    /// <summary>
    /// Retrieves top-performing backtest setups ordered by monthly return.
    /// </summary>
    public async Task<List<TopBacktestSetupDto>> GetTopBacktestSetupsAsync(
        int limit,
        decimal minMonthlyReturn,
        CancellationToken ct)
    {
        const string sql = """
                           SELECT id, user_id, symbol, timeframe,
                                  start_date, end_date,
                                  request_config,
                                  initial_balance, final_balance,
                                  total_pnl, total_pnl_percent,
                                  monthly_return, win_rate, total_trades,
                                  max_drawdown_pct, sharpe_ratio, profit_factor,
                                  strategy_used, created_at
                           FROM top_backtest_setup
                           WHERE monthly_return >= @minReturn
                           ORDER BY monthly_return DESC
                           LIMIT @lim;
                           """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await EnsureTopBacktestTableAsync(conn, ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("minReturn", minMonthlyReturn);
        cmd.Parameters.AddWithValue("lim", limit);

        var results = new List<TopBacktestSetupDto>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            results.Add(new TopBacktestSetupDto
            {
                Id = reader.GetGuid(0),
                UserId = reader.GetGuid(1),
                Symbol = reader.GetString(2),
                Timeframe = reader.GetString(3),
                StartDate = reader.GetDateTime(4),
                EndDate = reader.GetDateTime(5),
                RequestConfig = reader.GetString(6),
                InitialBalance = reader.GetDecimal(7),
                FinalBalance = reader.GetDecimal(8),
                TotalPnl = reader.GetDecimal(9),
                TotalPnlPercent = reader.GetDecimal(10),
                MonthlyReturn = reader.GetDecimal(11),
                WinRate = reader.GetDecimal(12),
                TotalTrades = reader.GetInt32(13),
                MaxDrawdownPct = reader.GetDecimal(14),
                SharpeRatio = reader.GetDecimal(15),
                ProfitFactor = reader.GetDecimal(16),
                StrategyUsed = reader.GetString(17),
                CreatedAt = reader.GetDateTime(18),
            });
        }

        return results;
    }

    // ── Email verification token ──────────────────────────────────────

    public async Task CreateEmailVerificationTokenAsync(Guid userId, string tokenHash, DateTimeOffset expiresAt, CancellationToken ct)
    {
        const string sql = """
                           INSERT INTO user_email_verification_token (user_id, token_hash, expires_at)
                           VALUES (@userId, @tokenHash, @expiresAt);
                           """;
        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        cmd.Parameters.AddWithValue("tokenHash", tokenHash);
        cmd.Parameters.AddWithValue("expiresAt", expiresAt);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<(Guid userId, bool alreadyConsumed)?> ConsumeEmailVerificationTokenAsync(string tokenHash, CancellationToken ct)
    {
        const string selectSql = """
                                 SELECT user_id, consumed_at, expires_at
                                 FROM user_email_verification_token
                                 WHERE token_hash = @tokenHash
                                 LIMIT 1;
                                 """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var selectCmd = new NpgsqlCommand(selectSql, conn);
        selectCmd.Parameters.AddWithValue("tokenHash", tokenHash);

        await using var reader = await selectCmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) return null;

        var userId = reader.GetGuid(0);
        var consumedAt = reader.IsDBNull(1) ? (DateTimeOffset?)null : reader.GetFieldValue<DateTimeOffset>(1);
        var expiresAt = reader.GetFieldValue<DateTimeOffset>(2);
        await reader.CloseAsync();

        if (consumedAt.HasValue) return (userId, alreadyConsumed: true);
        if (expiresAt <= DateTimeOffset.UtcNow) return null; // expired

        const string consumeSql = """
                                  UPDATE user_email_verification_token SET consumed_at = now() WHERE token_hash = @tokenHash;
                                  UPDATE app_user SET is_email_verified = true WHERE id = @userId;
                                  """;
        await using var consumeCmd = new NpgsqlCommand(consumeSql, conn);
        consumeCmd.Parameters.AddWithValue("tokenHash", tokenHash);
        consumeCmd.Parameters.AddWithValue("userId", userId);
        await consumeCmd.ExecuteNonQueryAsync(ct);

        return (userId, alreadyConsumed: false);
    }

    // ── Password reset token ──────────────────────────────────────

    public async Task CreatePasswordResetTokenAsync(Guid userId, string tokenHash, DateTimeOffset expiresAt, CancellationToken ct)
    {
        const string sql = """
                           INSERT INTO user_password_reset_token (user_id, token_hash, expires_at)
                           VALUES (@userId, @tokenHash, @expiresAt);
                           """;
        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("userId", userId);
        cmd.Parameters.AddWithValue("tokenHash", tokenHash);
        cmd.Parameters.AddWithValue("expiresAt", expiresAt);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<(Guid userId, bool alreadyConsumed)?> ConsumePasswordResetTokenAsync(string tokenHash, CancellationToken ct)
    {
        const string selectSql = """
                                 SELECT user_id, consumed_at, expires_at
                                 FROM user_password_reset_token
                                 WHERE token_hash = @tokenHash
                                 LIMIT 1;
                                 """;

        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var selectCmd = new NpgsqlCommand(selectSql, conn);
        selectCmd.Parameters.AddWithValue("tokenHash", tokenHash);

        await using var reader = await selectCmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) return null;

        var userId = reader.GetGuid(0);
        var consumedAt = reader.IsDBNull(1) ? (DateTimeOffset?)null : reader.GetFieldValue<DateTimeOffset>(1);
        var expiresAt = reader.GetFieldValue<DateTimeOffset>(2);
        await reader.CloseAsync();

        if (consumedAt.HasValue) return (userId, alreadyConsumed: true);
        if (expiresAt <= DateTimeOffset.UtcNow) return null; // expired

        const string consumeSql = "UPDATE user_password_reset_token SET consumed_at = now() WHERE token_hash = @tokenHash;";
        await using var consumeCmd = new NpgsqlCommand(consumeSql, conn);
        consumeCmd.Parameters.AddWithValue("tokenHash", tokenHash);
        await consumeCmd.ExecuteNonQueryAsync(ct);

        return (userId, alreadyConsumed: false);
    }

    public async Task UpdatePasswordHashAsync(Guid userId, string passwordHash, CancellationToken ct)
    {
        const string sql = """
                           UPDATE app_user
                           SET password_hash = @hash,
                               password_changed_at = now()
                           WHERE id = @userId;
                           """;
        await using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("hash", passwordHash);
        cmd.Parameters.AddWithValue("userId", userId);
        await cmd.ExecuteNonQueryAsync(ct);
    }
}

public sealed class TopBacktestSetupDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Symbol { get; set; } = string.Empty;
    public string Timeframe { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string RequestConfig { get; set; } = string.Empty;
    public decimal InitialBalance { get; set; }
    public decimal FinalBalance { get; set; }
    public decimal TotalPnl { get; set; }
    public decimal TotalPnlPercent { get; set; }
    public decimal MonthlyReturn { get; set; }
    public decimal WinRate { get; set; }
    public int TotalTrades { get; set; }
    public decimal MaxDrawdownPct { get; set; }
    public decimal SharpeRatio { get; set; }
    public decimal ProfitFactor { get; set; }
    public string StrategyUsed { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
