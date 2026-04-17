using System;

namespace FinancePlatform.API.Helpers;

/// <summary>
/// Resolves PostgreSQL connection string from multiple sources (local config, Railway env vars).
/// Converts Railway postgresql:// URL format to Npgsql connection string format.
/// </summary>
public static class ConnectionStringHelper
{
    public static string Resolve(IConfiguration configuration)
    {
        var connStr =
            configuration.GetConnectionString("Postgres")
            ?? configuration.GetConnectionString("DefaultConnection")
            ?? configuration["POSTGRES_CONNECTION_STRING"]
            ?? Environment.GetEnvironmentVariable("DATABASE_PRIVATE_URL")
            ?? Environment.GetEnvironmentVariable("DATABASE_URL");

        if (string.IsNullOrEmpty(connStr))
            throw new InvalidOperationException(
                "Postgres connection string not configured. " +
                "Set ConnectionStrings:Postgres, POSTGRES_CONNECTION_STRING, DATABASE_PRIVATE_URL, or DATABASE_URL.");

        // Convert Railway postgresql:// URL format to Npgsql connection string
        if (connStr.StartsWith("postgresql://") || connStr.StartsWith("postgres://"))
        {
            var uri = new Uri(connStr);
            var userInfo = uri.UserInfo.Split(':');
            var username = Uri.UnescapeDataString(userInfo[0]);
            var password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : string.Empty;
            connStr = $"Host={uri.Host};Port={uri.Port};Database={uri.AbsolutePath.TrimStart('/')};Username={username};Password={password}";
        }

        return connStr;
    }
}
