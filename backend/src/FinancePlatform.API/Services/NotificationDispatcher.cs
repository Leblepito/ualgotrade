using FinancePlatform.Application.Interfaces;
using FinancePlatform.Domain.Models;
using Npgsql;

namespace FinancePlatform.API.Services;

/// <summary>
/// Reads user notification preferences from DB, then fans out to enabled channels.
/// </summary>
public sealed class NotificationDispatcher : INotificationDispatcher
{
    private readonly NpgsqlDataSource _ds;
    private readonly ITelegramNotifier _telegram;
    private readonly IDiscordNotifier _discord;
    private readonly IEmailNotifier _email;
    private readonly ILogger<NotificationDispatcher> _logger;

    public NotificationDispatcher(
        NpgsqlDataSource ds,
        ITelegramNotifier telegram,
        IDiscordNotifier discord,
        IEmailNotifier email,
        ILogger<NotificationDispatcher> logger)
    {
        _ds = ds;
        _telegram = telegram;
        _discord = discord;
        _email = email;
        _logger = logger;
    }

    public async Task<List<NotificationResult>> SendAsync(NotificationMessage message, CancellationToken ct = default)
    {
        var results = new List<NotificationResult>();
        var settings = await LoadSettingsAsync(message.UserId, ct);
        var eventKey = EventTypeToKey(message.EventType);

        // Telegram
        if (!string.IsNullOrWhiteSpace(settings.TelegramChatId) && IsEnabled(settings, "telegram", eventKey))
        {
            var ok = await _telegram.SendAsync(settings.TelegramChatId, FormatPlainText(message), ct);
            results.Add(new NotificationResult { Channel = NotificationChannel.Telegram, Success = ok });
        }

        // Discord
        if (!string.IsNullOrWhiteSpace(settings.DiscordWebhookUrl) && IsEnabled(settings, "discord", eventKey))
        {
            var ok = await _discord.SendAsync(settings.DiscordWebhookUrl, FormatPlainText(message), ct);
            results.Add(new NotificationResult { Channel = NotificationChannel.Discord, Success = ok });
        }

        // Email
        if (settings.EmailNotifications && !string.IsNullOrWhiteSpace(settings.Email) && IsEnabled(settings, "email", eventKey))
        {
            var ok = await _email.SendAsync(settings.Email, message.Title, FormatHtml(message), ct);
            results.Add(new NotificationResult { Channel = NotificationChannel.Email, Success = ok });
        }

        _logger.LogInformation("Notification dispatched for user={UserId} event={Event} channels={Count}",
            message.UserId, message.EventType, results.Count);

        return results;
    }

    public async Task<List<NotificationResult>> SendTestAsync(Guid userId, CancellationToken ct = default)
    {
        return await SendAsync(new NotificationMessage
        {
            UserId = userId,
            EventType = NotificationEventType.TradeOpened,
            Title = "u2Algo Test Notification",
            Body = "Bu bir test bildirimidir. Bildirim kanallariniz dogru calisiyor!",
            Symbol = "BTC/USDT",
            Metadata = new Dictionary<string, string> { ["test"] = "true" }
        }, ct);
    }

    private async Task<NotificationSettings> LoadSettingsAsync(Guid userId, CancellationToken ct)
    {
        var settings = new NotificationSettings { UserId = userId };

        try
        {
            await using var cmd = _ds.CreateCommand(@"
                SELECT np.telegram_chat_id, np.discord_webhook_url, np.email_notifications, u.email
                FROM notification_preferences np
                JOIN app_user u ON u.id = np.user_id
                WHERE np.user_id = $1");
            cmd.Parameters.AddWithValue(userId);
            await using var reader = await cmd.ExecuteReaderAsync(ct);

            if (await reader.ReadAsync(ct))
            {
                settings.TelegramChatId = reader.IsDBNull(0) ? null : reader.GetString(0);
                settings.DiscordWebhookUrl = reader.IsDBNull(1) ? null : reader.GetString(1);
                settings.EmailNotifications = reader.GetBoolean(2);
                settings.Email = reader.IsDBNull(3) ? null : reader.GetString(3);
            }
            await reader.CloseAsync();

            // Load per-channel/event preferences
            await using var prefCmd = _ds.CreateCommand(@"
                SELECT channel, event_type, enabled FROM notification_preference_details WHERE user_id = $1");
            prefCmd.Parameters.AddWithValue(userId);
            await using var prefReader = await prefCmd.ExecuteReaderAsync(ct);
            while (await prefReader.ReadAsync(ct))
            {
                settings.Preferences.Add(new NotificationPreference
                {
                    UserId = userId,
                    Channel = Enum.Parse<NotificationChannel>(prefReader.GetString(0), ignoreCase: true),
                    EventType = ParseEventType(prefReader.GetString(1)),
                    Enabled = prefReader.GetBoolean(2)
                });
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to load notification settings for user={UserId}", userId);
        }

        return settings;
    }

    private static bool IsEnabled(NotificationSettings settings, string channel, string eventKey)
    {
        var pref = settings.Preferences.Find(p =>
            p.Channel.ToString().Equals(channel, StringComparison.OrdinalIgnoreCase) &&
            EventTypeToKey(p.EventType) == eventKey);

        // Default: enabled if no explicit preference exists
        return pref?.Enabled ?? true;
    }

    private static string EventTypeToKey(NotificationEventType t) => t switch
    {
        NotificationEventType.TradeOpened => "trade_opened",
        NotificationEventType.TradeClosed => "trade_closed",
        NotificationEventType.SignalFired => "signal_fired",
        NotificationEventType.DrawdownWarning => "drawdown_warning",
        NotificationEventType.BotStatus => "bot_status",
        NotificationEventType.DailySummary => "daily_summary",
        NotificationEventType.EmergencyStop => "emergency_stop",
        _ => "unknown"
    };

    private static NotificationEventType ParseEventType(string key) => key switch
    {
        "trade_opened" => NotificationEventType.TradeOpened,
        "trade_closed" => NotificationEventType.TradeClosed,
        "signal_fired" => NotificationEventType.SignalFired,
        "drawdown_warning" => NotificationEventType.DrawdownWarning,
        "bot_status" => NotificationEventType.BotStatus,
        "daily_summary" => NotificationEventType.DailySummary,
        "emergency_stop" => NotificationEventType.EmergencyStop,
        _ => NotificationEventType.TradeOpened
    };

    private static string FormatPlainText(NotificationMessage m)
    {
        var symbol = string.IsNullOrEmpty(m.Symbol) ? "" : $" [{m.Symbol}]";
        return $"📢 {m.Title}{symbol}\n\n{m.Body}";
    }

    private static string FormatHtml(NotificationMessage m)
    {
        var symbol = string.IsNullOrEmpty(m.Symbol) ? "" : $" <strong>[{m.Symbol}]</strong>";
        return $"""
            <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#0f172a;color:#e2e8f0;border-radius:12px;">
              <h2 style="color:#00f0ff;margin:0 0 8px;">{m.Title}{symbol}</h2>
              <p style="font-size:15px;line-height:1.6;margin:16px 0;">{m.Body}</p>
              <hr style="border:none;border-top:1px solid #334155;margin:16px 0;" />
              <p style="font-size:12px;color:#64748b;">u2Algo Notification System</p>
            </div>
            """;
    }
}
