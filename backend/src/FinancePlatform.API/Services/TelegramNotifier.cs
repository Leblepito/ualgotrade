using System.Text;
using System.Text.Json;
using FinancePlatform.Application.Interfaces;

namespace FinancePlatform.API.Services;

public sealed class TelegramNotifier : ITelegramNotifier
{
    private readonly HttpClient _http;
    private readonly string? _botToken;
    private readonly ILogger<TelegramNotifier> _logger;

    public TelegramNotifier(IConfiguration configuration, ILogger<TelegramNotifier> logger)
    {
        _http = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        _botToken = configuration["Telegram:BotToken"]
                    ?? Environment.GetEnvironmentVariable("TELEGRAM_BOT_TOKEN");
        _logger = logger;
    }

    public async Task<bool> SendAsync(string chatId, string text, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(_botToken))
        {
            _logger.LogDebug("Telegram notifier skipped: no bot token configured");
            return false;
        }

        try
        {
            var payload = JsonSerializer.Serialize(new { chat_id = chatId, text, parse_mode = "HTML" });
            var content = new StringContent(payload, Encoding.UTF8, "application/json");
            var response = await _http.PostAsync(
                $"https://api.telegram.org/bot{_botToken}/sendMessage", content, ct);

            if (!response.IsSuccessStatusCode)
            {
                var body = await response.Content.ReadAsStringAsync(ct);
                _logger.LogWarning("Telegram send failed {Status}: {Body}", response.StatusCode, body);
            }

            return response.IsSuccessStatusCode;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Telegram send error to chatId={ChatId}", chatId);
            return false;
        }
    }
}
