using System;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.Domain.Models;

namespace FinancePlatform.Application.Interfaces;

public interface INotificationPreferenceService
{
    Task<NotificationSettings> GetSettingsAsync(Guid userId, CancellationToken ct = default);

    Task UpdateSettingsAsync(Guid userId, NotificationSettings settings, CancellationToken ct = default);
}
