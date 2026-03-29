using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace FinancePlatform.Tests.E2E;

/// <summary>
/// WebApplicationFactory that boots the real ASP.NET pipeline
/// with test-safe overrides (no external DB, no Sentry, dev JWT key).
/// Uses "Testing" environment to skip DB migrations and wallet init.
/// </summary>
public class CustomWebApplicationFactory : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.UseSetting("Auth:SigningKey",
            new string('T', 64)); // 64-char dev key

        builder.UseSetting("Auth:UseRefreshCookie", "false");
        builder.UseSetting("Auth:RequireEmailVerification", "false");
        builder.UseSetting("Auth:RefreshTokenDays", "30");
        builder.UseSetting("Auth:AccessTokenMinutes", "15");

        // Disable Sentry in tests
        builder.UseSetting("Sentry:Dsn", "");

        // Fake connection string — NpgsqlDataSource is created but never actually connects
        builder.UseSetting("ConnectionStrings:DefaultConnection",
            "Host=localhost;Port=5432;Database=test_db;Username=test;Password=test");

        builder.ConfigureServices(services =>
        {
            // Remove hosted services that need external connectivity
            RemoveHostedService<FinancePlatform.API.Services.SwarmBroadcastService>(services);
            RemoveHostedService<FinancePlatform.API.Services.AdminSeedService>(services);
            RemoveHostedService<FinancePlatform.API.Services.PredictionSettlementService>(services);
            RemoveHostedService<FinancePlatform.API.Services.BotBetSettlementService>(services);
            RemoveHostedService<FinancePlatform.API.Services.EmailDripService>(services);

            // Remove AlertBackgroundService (registered via factory pattern)
            var alertBg = services.FirstOrDefault(d =>
                d.ServiceType == typeof(IHostedService) &&
                d.ImplementationFactory != null);
            if (alertBg != null)
                services.Remove(alertBg);
        });
    }

    private static void RemoveHostedService<T>(IServiceCollection services) where T : class
    {
        var descriptor = services.FirstOrDefault(d =>
            d.ServiceType == typeof(IHostedService) &&
            (d.ImplementationType == typeof(T) ||
             d.ImplementationFactory?.Method.ReturnType == typeof(T)));

        if (descriptor != null)
            services.Remove(descriptor);
    }
}
