using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using FinancePlatform.Domain.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/settings/notifications")]
[Authorize]
public sealed class NotificationPreferenceController : ControllerBase
{
    private readonly NpgsqlDataSource _ds;

    public NotificationPreferenceController(NpgsqlDataSource ds)
    {
        _ds = ds;
    }

    /// <summary>Get current user's notification preferences.</summary>
    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);

        // Get base settings
        await using var settingsCmd = _ds.CreateCommand(@"
            SELECT telegram_chat_id, discord_webhook_url, email_notifications
            FROM notification_preferences
            WHERE user_id = $1");
        settingsCmd.Parameters.AddWithValue(userId);

        string? telegramChatId = null;
        string? discordWebhookUrl = null;
        bool emailNotifications = true;

        await using var settingsReader = await settingsCmd.ExecuteReaderAsync(ct);
        if (await settingsReader.ReadAsync(ct))
        {
            telegramChatId = settingsReader.IsDBNull(0) ? null : settingsReader.GetString(0);
            discordWebhookUrl = settingsReader.IsDBNull(1) ? null : settingsReader.GetString(1);
            emailNotifications = settingsReader.GetBoolean(2);
        }
        await settingsReader.CloseAsync();

        // Get per-channel/event preferences
        await using var prefCmd = _ds.CreateCommand(@"
            SELECT channel, event_type, enabled
            FROM notification_preference_details
            WHERE user_id = $1
            ORDER BY channel, event_type");
        prefCmd.Parameters.AddWithValue(userId);

        var preferences = new List<object>();
        await using var prefReader = await prefCmd.ExecuteReaderAsync(ct);
        while (await prefReader.ReadAsync(ct))
        {
            preferences.Add(new
            {
                channel = prefReader.GetString(0),
                eventType = prefReader.GetString(1),
                enabled = prefReader.GetBoolean(2)
            });
        }

        // If no preferences exist yet, return defaults
        if (preferences.Count == 0)
        {
            preferences = GetDefaultPreferences();
        }

        return Ok(new
        {
            userId,
            telegramChatId,
            discordWebhookUrl,
            emailNotifications,
            preferences
        });
    }

    /// <summary>Update notification preferences.</summary>
    [HttpPut]
    public async Task<IActionResult> Update([FromBody] UpdateNotificationRequest request, CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);

        // Upsert base settings
        await using var settingsCmd = _ds.CreateCommand(@"
            INSERT INTO notification_preferences (user_id, telegram_chat_id, discord_webhook_url, email_notifications)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (user_id) DO UPDATE SET
                telegram_chat_id = EXCLUDED.telegram_chat_id,
                discord_webhook_url = EXCLUDED.discord_webhook_url,
                email_notifications = EXCLUDED.email_notifications,
                updated_at = now()");
        settingsCmd.Parameters.AddWithValue(userId);
        settingsCmd.Parameters.AddWithValue((object?)request.TelegramChatId ?? DBNull.Value);
        settingsCmd.Parameters.AddWithValue((object?)request.DiscordWebhookUrl ?? DBNull.Value);
        settingsCmd.Parameters.AddWithValue(request.EmailNotifications);
        await settingsCmd.ExecuteNonQueryAsync(ct);

        // Upsert per-channel/event preferences
        if (request.Preferences is { Count: > 0 })
        {
            foreach (var pref in request.Preferences)
            {
                await using var prefCmd = _ds.CreateCommand(@"
                    INSERT INTO notification_preference_details (user_id, channel, event_type, enabled)
                    VALUES ($1, $2, $3, $4)
                    ON CONFLICT (user_id, channel, event_type) DO UPDATE SET
                        enabled = EXCLUDED.enabled,
                        updated_at = now()");
                prefCmd.Parameters.AddWithValue(userId);
                prefCmd.Parameters.AddWithValue(pref.Channel);
                prefCmd.Parameters.AddWithValue(pref.EventType);
                prefCmd.Parameters.AddWithValue(pref.Enabled);
                await prefCmd.ExecuteNonQueryAsync(ct);
            }
        }

        return Ok(new { ok = true });
    }

    private static List<object> GetDefaultPreferences()
    {
        var channels = new[] { "email", "telegram", "discord", "push" };
        var events = new[] { "trade_opened", "trade_closed", "signal_fired", "drawdown_warning", "bot_status", "daily_summary", "emergency_stop" };
        var defaults = new List<object>();

        foreach (var ch in channels)
        foreach (var ev in events)
        {
            // Emergency stop always enabled, daily_summary only email
            var enabled = ev == "emergency_stop" ||
                          (ev == "daily_summary" && ch == "email") ||
                          (ev is "trade_opened" or "trade_closed" or "signal_fired" or "drawdown_warning" && ch is "email" or "push");
            defaults.Add(new { channel = ch, eventType = ev, enabled });
        }

        return defaults;
    }
}

public record UpdateNotificationRequest(
    string? TelegramChatId,
    string? DiscordWebhookUrl,
    bool EmailNotifications = true,
    List<NotificationPrefItem>? Preferences = null);

public record NotificationPrefItem(string Channel, string EventType, bool Enabled);
