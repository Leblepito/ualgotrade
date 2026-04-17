using System.ComponentModel.DataAnnotations;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace FinancePlatform.API.Controllers;

/// <summary>
/// Internal email endpoint — used by AI Engine notification_service to send
/// transactional emails via the configured Resend API key.
/// Protected by X-Internal-Secret header (sidecar auth pattern).
/// </summary>
[ApiController]
[Route("api/email")]
public class EmailController : ControllerBase
{
    private readonly IConfiguration _config;
    private readonly ILogger<EmailController> _logger;

    public EmailController(IConfiguration config, ILogger<EmailController> logger)
    {
        _config = config;
        _logger = logger;
    }

    public sealed class SendEmailRequest
    {
        [Required] [EmailAddress] public string To { get; set; } = "";
        [Required] [MaxLength(200)] public string Subject { get; set; } = "";
        [Required] public string Body { get; set; } = "";
    }

    [HttpPost("send")]
    public async Task<IActionResult> Send([FromBody] SendEmailRequest request, CancellationToken ct)
    {
        // Sidecar auth: verify X-Internal-Secret header matches configured secret
        var expectedSecret = _config["AiEngine:Secret"]
            ?? Environment.GetEnvironmentVariable("AI_ENGINE_INTERNAL_SECRET")
            ?? "";
        var providedSecret = Request.Headers["X-Internal-Secret"].FirstOrDefault() ?? "";

        if (string.IsNullOrEmpty(expectedSecret) || !CryptographicOperations.FixedTimeEquals(
                System.Text.Encoding.UTF8.GetBytes(expectedSecret),
                System.Text.Encoding.UTF8.GetBytes(providedSecret)))
        {
            _logger.LogWarning("EmailController: X-Internal-Secret mismatch or not configured");
            return Unauthorized(new { error = "Invalid internal secret." });
        }

        var apiKey = _config["Resend:ApiKey"] ?? Environment.GetEnvironmentVariable("RESEND_API_KEY");
        if (string.IsNullOrEmpty(apiKey))
        {
            _logger.LogWarning("Resend API key not configured — email not sent");
            return Ok(new { sent = false, reason = "api_key_not_configured" });
        }

        var fromEmail = _config["Resend:FromEmail"] ?? "noreply@u2algo.com";
        var fromName = _config["Resend:FromName"] ?? "u2Algo";

        // Convert plain text body to simple HTML
        var htmlBody = $"""
            <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
              <h2 style="color:#00f0ff;">{System.Net.WebUtility.HtmlEncode(request.Subject)}</h2>
              <div style="white-space:pre-wrap;color:#333;line-height:1.6;">
                {System.Net.WebUtility.HtmlEncode(request.Body)}
              </div>
              <hr style="margin-top:24px;border:none;border-top:1px solid #eee;" />
              <p style="font-size:11px;color:#999;">u2Algo — AI-Powered Trading Platform</p>
            </div>
            """;

        var payload = new
        {
            from = $"{fromName} <{fromEmail}>",
            to = new[] { request.To },
            subject = request.Subject,
            html = htmlBody,
        };

        try
        {
            using var client = new HttpClient();
            client.BaseAddress = new Uri("https://api.resend.com");
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);

            var json = JsonSerializer.Serialize(payload);
            var content = new StringContent(json, Encoding.UTF8, "application/json");
            var response = await client.PostAsync("/emails", content, ct);

            if (response.IsSuccessStatusCode)
            {
                _logger.LogInformation("Email sent to {To}: {Subject}", request.To, request.Subject);
                return Ok(new { sent = true });
            }

            var body = await response.Content.ReadAsStringAsync(ct);
            _logger.LogError("Resend API error {Status}: {Body}", (int)response.StatusCode, body);
            return StatusCode(502, new { sent = false, reason = "resend_error" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send email to {To}", request.To);
            return StatusCode(500, new { sent = false, reason = "internal_error" });
        }
    }
}
