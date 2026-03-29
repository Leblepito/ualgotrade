using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.Domain.Models;

namespace FinancePlatform.Application.Interfaces;

/// <summary>
/// Orchestrator that reads user preferences and fans out to enabled channels.
/// </summary>
public interface INotificationDispatcher
{
    Task<List<NotificationResult>> SendAsync(NotificationMessage message, CancellationToken ct = default);

    Task<List<NotificationResult>> SendTestAsync(Guid userId, CancellationToken ct = default);
}

/// <summary>Channel-specific sender — Telegram Bot API.</summary>
public interface ITelegramNotifier
{
    Task<bool> SendAsync(string chatId, string text, CancellationToken ct = default);
}

/// <summary>Channel-specific sender — Discord Webhook.</summary>
public interface IDiscordNotifier
{
    Task<bool> SendAsync(string webhookUrl, string content, CancellationToken ct = default);
}

/// <summary>Channel-specific sender — Email via Resend.</summary>
public interface IEmailNotifier
{
    Task<bool> SendAsync(string toEmail, string subject, string htmlBody, CancellationToken ct = default);
}
