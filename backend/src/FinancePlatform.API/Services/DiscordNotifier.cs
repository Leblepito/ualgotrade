using System.Text;
using System.Text.Json;
using FinancePlatform.Application.Interfaces;

namespace FinancePlatform.API.Services;

public sealed class DiscordNotifier : IDiscordNotifier
{
    private readonly HttpClient _http;
    private readonly ILogger<DiscordNotifier> _logger;

    public DiscordNotifier(ILogger<DiscordNotifier> logger)
    {
        _http = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        _logger = logger;
    }

    public async Task<bool> SendAsync(string webhookUrl, string content, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(webhookUrl))
            return false;

        try
        {
            var payload = JsonSerializer.Serialize(new { content });
            var body = new StringContent(payload, Encoding.UTF8, "application/json");
            var response = await _http.PostAsync(webhookUrl, body, ct);

            if (!response.IsSuccessStatusCode)
            {
                var respBody = await response.Content.ReadAsStringAsync(ct);
                _logger.LogWarning("Discord webhook failed {Status}: {Body}", response.StatusCode, respBody);
            }

            return response.IsSuccessStatusCode;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Discord webhook error");
            return false;
        }
    }
}
