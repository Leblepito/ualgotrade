using System;

namespace FinancePlatform.Domain.Models;

/// <summary>
/// Per-user, per-channel, per-event notification preference.
/// </summary>
public class NotificationPreference
{
    public Guid UserId { get; set; }
    public NotificationChannel Channel { get; set; }
    public NotificationEventType EventType { get; set; }
    public bool Enabled { get; set; } = true;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public enum NotificationChannel
{
    Email,
    Telegram,
    Discord,
    Push
}

public enum NotificationEventType
{
    TradeOpened,
    TradeClosed,
    SignalFired,
    DrawdownWarning,
    BotStatus,
    DailySummary,
    EmergencyStop
}

/// <summary>Full notification settings for a user across all channels.</summary>
public class NotificationSettings
{
    public Guid UserId { get; set; }
    public string? TelegramChatId { get; set; }
    public string? DiscordWebhookUrl { get; set; }
    public bool EmailNotifications { get; set; } = true;
    public List<NotificationPreference> Preferences { get; set; } = new();
}
