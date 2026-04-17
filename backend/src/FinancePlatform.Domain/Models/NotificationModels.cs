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
    public string? Email { get; set; }
    public List<NotificationPreference> Preferences { get; set; } = new();
}

/// <summary>A notification message ready to dispatch to one or more channels.</summary>
public class NotificationMessage
{
    public Guid UserId { get; set; }
    public NotificationEventType EventType { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public string? Symbol { get; set; }
    public Dictionary<string, string> Metadata { get; set; } = new();
}

/// <summary>Result of sending a notification to a single channel.</summary>
public class NotificationResult
{
    public NotificationChannel Channel { get; set; }
    public bool Success { get; set; }
    public string? Error { get; set; }
}

/// <summary>Admin analytics KPIs.</summary>
public class PlatformAnalytics
{
    public int DailyActiveUsers { get; set; }
    public int TotalUsers { get; set; }
    public int TodayTradeCount { get; set; }
    public int TodaySignalCount { get; set; }
    public decimal MonthlyRevenue { get; set; }
    public int ActiveSubscriptions { get; set; }
    public int ActiveBots { get; set; }
    public DateTime GeneratedAt { get; set; } = DateTime.UtcNow;
}
