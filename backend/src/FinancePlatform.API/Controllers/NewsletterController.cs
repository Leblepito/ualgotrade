using System.ComponentModel.DataAnnotations;
using System.Net;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Npgsql;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/newsletter")]
public class NewsletterController : ControllerBase
{
    private readonly NpgsqlDataSource _db;
    private readonly ILogger<NewsletterController> _logger;

    public NewsletterController(NpgsqlDataSource db, ILogger<NewsletterController> logger)
    {
        _db = db;
        _logger = logger;
    }

    public sealed class SubscribeRequest
    {
        [Required]
        [EmailAddress]
        [MaxLength(254)]
        public string Email { get; set; } = "";

        [MaxLength(5)]
        public string Locale { get; set; } = "en";
    }

    [HttpPost("subscribe")]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> Subscribe([FromBody] SubscribeRequest request, CancellationToken ct)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var locale = request.Locale?.Trim().ToLowerInvariant() ?? "en";
        var ip = HttpContext.Connection.RemoteIpAddress ?? IPAddress.Loopback;

        try
        {
            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                INSERT INTO newsletter_subscribers (email, locale, ip_address)
                VALUES (@email, @locale, @ip)
                ON CONFLICT (email) DO NOTHING
                RETURNING id";
            cmd.Parameters.AddWithValue("email", email);
            cmd.Parameters.AddWithValue("locale", locale);
            cmd.Parameters.AddWithValue("ip", ip);

            var result = await cmd.ExecuteScalarAsync(ct);

            if (result is null)
            {
                // ON CONFLICT DO NOTHING — email already exists
                return Conflict(new { error = "Already subscribed" });
            }

            _logger.LogInformation("Newsletter subscriber added: {Email} ({Locale})", email, locale);
            return Ok(new { success = true });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Newsletter subscribe failed for {Email}", email);
            return StatusCode(500, new { error = "Server error" });
        }
    }
}
