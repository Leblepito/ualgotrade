using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using FinancePlatform.Application.Interfaces;

namespace FinancePlatform.API.Services;

public sealed class EmailNotifier : IEmailNotifier
{
    private readonly HttpClient _http;
    private readonly string _fromEmail;
    private readonly string _fromName;
    private readonly ILogger<EmailNotifier> _logger;

    public EmailNotifier(IConfiguration configuration, ILogger<EmailNotifier> logger)
    {
        _logger = logger;
        var apiKey = configuration["Resend:ApiKey"] ?? "";
        _fromEmail = configuration["Resend:FromEmail"] ?? "noreply@u2algo.com";
        _fromName = configuration["Resend:FromName"] ?? "u2Algo";

        _http = new HttpClient
        {
            BaseAddress = new Uri("https://api.resend.com"),
            Timeout = TimeSpan.FromSeconds(15)
        };

        if (!string.IsNullOrEmpty(apiKey))
            _http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
    }

    public async Task<bool> SendAsync(string toEmail, string subject, string htmlBody, CancellationToken ct = default)
    {
        try
        {
            var payload = JsonSerializer.Serialize(new
            {
                from = $"{_fromName} <{_fromEmail}>",
                to = new[] { toEmail },
                subject,
                html = htmlBody
            });

            var content = new StringContent(payload, Encoding.UTF8, "application/json");
            var response = await _http.PostAsync("/emails", content, ct);

            if (!response.IsSuccessStatusCode)
            {
                var body = await response.Content.ReadAsStringAsync(ct);
                _logger.LogWarning("Email send failed {Status}: {Body}", response.StatusCode, body);
            }

            return response.IsSuccessStatusCode;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Email send error to {Email}", toEmail);
            return false;
        }
    }
}
