using System;
using System.Diagnostics;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace FinancePlatform.API.Controllers;

/// <summary>Detailed health status for admin dashboard — checks all dependent services.</summary>
[ApiController]
[Route("api/health")]
[Authorize(Roles = "admin")]
public sealed class HealthDashboardController : ControllerBase
{
    private readonly NpgsqlDataSource _ds;
    private readonly IConfiguration _config;
    private readonly ILogger<HealthDashboardController> _logger;

    public HealthDashboardController(NpgsqlDataSource ds, IConfiguration config, ILogger<HealthDashboardController> logger)
    {
        _ds = ds;
        _config = config;
        _logger = logger;
    }

    /// <summary>
    /// Comprehensive service health check — postgres, ai_engine, stripe webhook, system info.
    /// Designed for admin dashboard consumption.
    /// </summary>
    [HttpGet("detailed")]
    public async Task<IActionResult> GetDetailed(CancellationToken ct)
    {
        var postgres = await CheckPostgresAsync(ct);
        var aiEngine = await CheckAiEngineAsync(ct);
        var stripeWebhook = await GetStripeWebhookStatusAsync(ct);
        var system = GetSystemInfo();

        var allHealthy = postgres.Healthy && aiEngine.Healthy;

        return Ok(new
        {
            status = allHealthy ? "healthy" : "degraded",
            postgres,
            aiEngine,
            stripeWebhook,
            system,
            checkedAt = DateTime.UtcNow
        });
    }

    private async Task<ServiceHealth> CheckPostgresAsync(CancellationToken ct)
    {
        try
        {
            var sw = Stopwatch.StartNew();
            await using var cmd = _ds.CreateCommand("SELECT 1");
            await cmd.ExecuteScalarAsync(ct);
            sw.Stop();

            return new ServiceHealth { Healthy = true, LatencyMs = sw.ElapsedMilliseconds };
        }
        catch (Exception ex)
        {
            return new ServiceHealth { Healthy = false, LatencyMs = -1, Error = ex.Message };
        }
    }

    private async Task<ServiceHealth> CheckAiEngineAsync(CancellationToken ct)
    {
        var baseUrl = _config["AiEngine:BaseUrl"] ?? "http://localhost:8000";
        try
        {
            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(5) };
            var sw = Stopwatch.StartNew();
            var response = await http.GetAsync($"{baseUrl}/ping", ct);
            sw.Stop();

            return new ServiceHealth
            {
                Healthy = response.IsSuccessStatusCode,
                LatencyMs = sw.ElapsedMilliseconds,
                StatusCode = (int)response.StatusCode
            };
        }
        catch (Exception ex)
        {
            return new ServiceHealth { Healthy = false, LatencyMs = -1, Error = ex.Message };
        }
    }

    private async Task<object> GetStripeWebhookStatusAsync(CancellationToken ct)
    {
        try
        {
            await using var cmd = _ds.CreateCommand(@"
                SELECT event_type, processed_at
                FROM webhook_idempotency
                WHERE provider = 'stripe' AND status = 'completed'
                ORDER BY processed_at DESC LIMIT 1");
            await using var reader = await cmd.ExecuteReaderAsync(ct);

            if (await reader.ReadAsync(ct))
            {
                return new
                {
                    lastEventType = reader.GetString(0),
                    lastReceivedAt = reader.GetDateTime(1),
                    healthy = true
                };
            }

            return new { lastEventType = (string?)null, lastReceivedAt = (DateTime?)null, healthy = true, note = "No webhook events yet" };
        }
        catch (Exception)
        {
            return new { healthy = false, note = "Could not query webhook status" };
        }
    }

    private record ServiceHealth
    {
        public bool Healthy { get; init; }
        public long LatencyMs { get; init; }
        public string? Error { get; init; }
        public int? StatusCode { get; init; }
    }

    private static object GetSystemInfo()
    {
        var process = Process.GetCurrentProcess();
        return new
        {
            environment = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT") ?? "Production",
            runtime = System.Runtime.InteropServices.RuntimeInformation.FrameworkDescription,
            uptime = (DateTime.UtcNow - process.StartTime.ToUniversalTime()).ToString(@"d\.hh\:mm\:ss"),
            memoryMb = Math.Round(process.WorkingSet64 / 1024.0 / 1024.0, 1),
            cpuCount = Environment.ProcessorCount
        };
    }
}
